import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export async function fetchWebpage(url) {
    try {
        const { stdout } = await execAsync(`curl -L --url ${JSON.stringify(url)}`);
        return stdout.substring(0, 100000); // 100k limit
    } catch (e) {
        return `Error: ${e.message}`;
    }
}

export async function executeCommand(command, cwd) {
    try {
        const { stdout, stderr } = await execAsync(command, { cwd });
        return stdout || stderr;
    } catch (e) {
        return e.message;
    }
}

import fs from "fs-extra";
import path from "path";

export async function writeToLog(dir, message) {
    try {
        const logPath = path.join(dir, "mission.log");
        const timestamp = new Date().toISOString();
        await fs.appendFile(logPath, `[${timestamp}] ${message}\n`);
    } catch (e) { }
}

/**
 * Robust parser that handles multiple formats the model might produce:
 * 1. Clean JSON
 * 2. JSON wrapped in markdown code fences
 * 3. JSON with extra text before/after
 * 4. JSON with file content as a code block after it
 * 5. Broken JSON with file content embedded — fallback to code block extraction
 */
export function parseAgentJsonSteps(rawContent) {
    if (!rawContent || rawContent.trim() === "") return [];

    const steps = [];
    const text = rawContent.trim();

    // Strategy 1: Check for a "split format" where JSON is followed by a code block
    const splitPattern = /(\{[\s\S]*?\})\s*```[\w]*\s*([\s\S]*?)```/;
    const splitMatch = text.match(splitPattern);
    if (splitMatch) {
        try {
            const jsonPart = JSON.parse(splitMatch[1]);
            const codeContent = splitMatch[2].trim();
            if (jsonPart.tool_name === "writeFile" && codeContent) {
                if (!jsonPart.tool_args) jsonPart.tool_args = {};
                jsonPart.tool_args.content = codeContent;
            }
            steps.push(jsonPart);
            return steps;
        } catch (e) { }
    }

    // Strategy 2: Remove markdown code fences wrapping JSON
    const jsonCodeBlock = text.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
    if (jsonCodeBlock) {
        try {
            const parsed = JSON.parse(jsonCodeBlock[1]);
            steps.push(ensureFileContent(parsed, rawContent));
            return steps;
        } catch (e) { }
    }

    // Strategy 3: Direct JSON parse
    try {
        const parsed = JSON.parse(text);
        steps.push(ensureFileContent(parsed, rawContent));
        return steps;
    } catch (e) { }

    // Strategy 4: Extract all complete JSON objects using brace matching
    let depth = 0;
    let start = -1;
    let inString = false;
    let escape = false;

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (escape) { escape = false; continue; }
        if (ch === "\\") { escape = true; continue; }
        if (ch === '"') { inString = !inString; continue; }
        if (inString) continue;

        if (ch === "{") {
            if (depth === 0) start = i;
            depth++;
        } else if (ch === "}") {
            depth--;
            if (depth === 0 && start !== -1) {
                const candidate = text.substring(start, i + 1);
                try {
                    const parsed = JSON.parse(candidate);
                    steps.push(ensureFileContent(parsed, rawContent));
                } catch (e) { }
                start = -1;
            }
        }
    }

    return steps;
}

/**
 * Ensures a parsed writeFile TOOL call has content if it was provided in a code block.
 */
function ensureFileContent(parsed, rawText) {
    if (
        parsed &&
        parsed.tool_name === "writeFile" &&
        parsed.tool_args &&
        (!parsed.tool_args.content || parsed.tool_args.content.trim() === "")
    ) {
        const extracted = extractCodeBlock(rawText);
        if (extracted) {
            parsed.tool_args.content = extracted;
        }
    }
    return parsed;
}

/**
 * Extracts the largest code block content from raw text.
 */
function extractCodeBlock(rawText) {
    const codeBlocks = [];
    const regex = /```[\w]*\s*([\s\S]*?)```/g;
    let match;
    while ((match = regex.exec(rawText)) !== null) {
        const content = match[1].trim();
        if (content.length > 0) codeBlocks.push(content);
    }
    if (codeBlocks.length === 0) return null;
    return codeBlocks.reduce((a, b) => (a.length >= b.length ? a : b));
}
