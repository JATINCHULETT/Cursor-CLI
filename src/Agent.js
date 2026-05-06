import { OpenAI } from "openai";
import fs from "fs-extra";
import path from "path";
import { ToolRegistry } from "./ToolRegistry.js";
import { parseAgentJsonSteps, writeToLog } from "./utils.js";

export class Agent {
    constructor(board) {
        this.client = new OpenAI({ 
            baseURL: "https://openrouter.ai/api/v1", 
            apiKey: process.env.OPENROUTER_API_KEY 
        });
        this.model = "openai/gpt-oss-120b:free"; 
        this.board = board;
        this.registry = new ToolRegistry(null, this.board);
        
        try {
            this.systemPrompt = fs.readFileSync(path.join(process.cwd(), "skill.md"), "utf-8");
        } catch (err) {
            this.board.log("⚠️ skill.md not found. Using fallback prompt.");
            this.systemPrompt = "You are an AI Agent. Respond in JSON.";
        }
        
        this.history = [{ role: "system", content: this.systemPrompt }];
    }

    async run(userInput) {
        if (this.history.length > 100) {
            // Keep system prompt and last 60 messages
            this.history = [this.history[0], ...this.history.slice(-60)];
        }
        this.history.push({ role: "user", content: userInput });

        let finished = false;
        let retryCount = 0;
        while (!finished) {
            this.board.startSpinner("UAE Reasoning...");
            let completion;
            try {
                completion = await this.client.chat.completions.create({ model: this.model, messages: this.history });
                this.board.stopSpinner(true, "Reasoning complete");
            } catch (e) {
                this.board.stopSpinner(false, "API Error");
                this.board.log(`❌ API ERROR: ${e.message}`);
                
                if (retryCount < 2) {
                    this.board.log(`🔄 Retry attempt ${retryCount + 1}...`);
                    retryCount++;
                    await new Promise(r => setTimeout(r, 2000)); // Wait before retry
                    continue;
                }
                this.board.update("API ERROR", e.message, "ERROR");
                break;
            }

            const rawContent = completion.choices?.[0]?.message?.content;
            const finishReason = completion.choices?.[0]?.finish_reason;

            if (!rawContent) {
                this.board.log("⚠️ Empty response from AI. Retrying...");
                if (retryCount < 2) {
                    retryCount++; 
                    await new Promise(r => setTimeout(r, 2000));
                    continue;
                }
                this.board.update("ERROR", "No response from AI after retries", "ERROR");
                break;
            }

            if (finishReason === "length") {
                this.board.log("⚠️ Response truncated. Requesting continuation...");
                this.history.push({ role: "assistant", content: rawContent });
                this.history.push({ role: "user", content: "Your previous response was truncated. Please continue exactly from where you left off." });
                continue;
            }

            const steps = parseAgentJsonSteps(rawContent);
            if (steps.length === 0) {
                this.board.log(`💭 Non-JSON thought detected. Re-prompting...`);
                this.history.push({ role: "assistant", content: rawContent });
                this.history.push({ role: "user", content: "Please provide your next step in the required JSON format." });
                if (retryCount < 2) {
                    retryCount++; 
                    await new Promise(r => setTimeout(r, 2000));
                    continue;
                }
                break;
            }

            for (const response of steps) {
                this.history.push({ role: "assistant", content: JSON.stringify(response) });
                if (response.todo) this.board.setTodo(response.todo);

                if (this.registry.outputDir) {
                    await writeToLog(this.registry.outputDir, `STEP: ${response.step} | CONTENT: ${response.content || ""}`);
                }

                if (response.step === "START") {
                    this.board.update(response.content, "Mission Initialized");
                } else if (response.step === "THINK") {
                    this.board.update(null, response.content);
                    this.board.log(`💭 Thought: ${response.content}`);
                } else if (response.step === "VALIDATE") {
                    this.board.update(null, `🔍 Validating: ${response.content}`, "VALIDATING");
                    this.board.log(`🔍 Validation: ${response.content}`);
                } else if (response.step === "TOOL") {
                    this.board.startSpinner(`Executing ${response.tool_name}...`);
                    try {
                        const observation = await this.registry.dispatch(response.tool_name, response.tool_args);
                        this.board.stopSpinner(true, `${response.tool_name} success`);
                        
                        let feedback = `OBSERVE: ${observation}`;
                        if (response.tool_name === "takeSnapshot") {
                            feedback += `\n\nCRITICAL ANALYSIS REQUIRED:\n- Extract EXACT hex color codes (#RRGGBB) for: header bg, header text, hero bg, hero text, buttons, footer bg, footer text\n- Measure spacing: header padding, hero padding, section margins\n- Identify fonts: what typeface for headings vs body?\n- Layout: is header fixed/sticky? hero full-width? footer multi-column?\n- Colors: any gradients? shadows? borders?\nProvide detailed observations before building CSS.`;
                        } else if (response.tool_name === "takeLocalSnapshot") {
                            feedback += `\n\nCOMPARISON CHECK:\nCompare this output screenshot pixel-by-pixel with the original:\n✓ Do header colors match exactly?\n✓ Do text colors match?\n✓ Is spacing/padding identical?\n✓ Are button styles the same?\n✓ Does footer layout match?\n✓ Any colors off? Any spacing wrong?\n\nIf ANY differences found, list them specifically and fix the CSS. Do up to 2 more iterations if needed.`;
                        } else if (response.tool_name === "compareSnapshots") {
                            feedback += `\n\nFIDELITY AUDIT RESULTS:\nIf Fidelity Score is below 95%, you MUST analyze the diff.png (implied from observation) and perform a surgical fix on the CSS. List the specific discrepancies found.`;
                        }
                        
                        this.history.push({ role: "user", content: feedback });
                    } catch (toolErr) {
                        this.board.stopSpinner(false, `Tool Error: ${toolErr.message}`);
                        this.history.push({ role: "user", content: `OBSERVE: Error: ${toolErr.message}` });
                    }
                } else if (response.step === "OUTPUT") {
                    this.board.update("Mission Complete", response.content, "DONE");
                    finished = true;
                    break;
                }
            }
        }
    }
}
