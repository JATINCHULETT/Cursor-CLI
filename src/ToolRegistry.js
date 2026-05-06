import fs from "fs-extra";
import path from "path";
import { fetchWebpage, executeCommand } from "./utils.js";
import puppeteer from "puppeteer";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

export class ToolRegistry {
    constructor(rl, board) {
        this.board = board;
        this.outputDir = path.join(process.cwd(), "workspace");
        fs.ensureDirSync(this.outputDir);
        this.tools = {
            updateMission: { fn: async ({ title, summary }) => { this.board.update(title, summary); return "Mission board updated."; } },
            createOutputDir: {
                fn: async ({ url }) => {
                    if (!url) throw new Error("Argument 'url' is required.");
                    let hostname = url;
                    try { if (!url.startsWith("http")) url = "https://" + url; hostname = new URL(url).hostname; } 
                    catch (e) { hostname = url.replace(/[^a-z0-9]/gi, '-'); }
                    const cleanName = hostname.replace(/\./g, "-");
                    const baseOutputDir = path.join(process.cwd(), "output");
                    await fs.ensureDir(baseOutputDir);
                    this.outputDir = path.join(baseOutputDir, cleanName);
                    await fs.ensureDir(this.outputDir);
                    this.board.log(`Workspace set to: ${this.outputDir}`);
                    return `SUCCESS: Isolated workspace initialized at ${this.outputDir}. ALL subsequent files MUST be saved here.`;
                }
            },
            fetchWebpage: {
                fn: async ({ url }) => {
                    if (!url.startsWith("http")) url = "https://" + url;
                    return await fetchWebpage(url);
                }
            },
            inspectPage: {
                fn: async ({ url }) => {
                    const browser = await puppeteer.launch({ headless: "new" });
                    const page = await browser.newPage();
                    await page.goto(url, { waitUntil: "networkidle2" });
                    const data = await page.evaluate(() => ({
                        title: document.title,
                        body: document.body.innerText.substring(0, 15000),
                        links: [...new Set([...document.querySelectorAll("a")].map(a => a.href).slice(0, 30))]
                    }));
                    await browser.close();
                    return JSON.stringify(data);
                }
            },
            takeSnapshot: {
                fn: async ({ url, name = "shot" }) => {
                    const browser = await puppeteer.launch({ headless: "new" });
                    const page = await browser.newPage();
                    await page.setViewport({ width: 1440, height: 900 });
                    await page.goto(url, { waitUntil: "networkidle2" });
                    await page.evaluate(async () => {
                        await new Promise((resolve) => {
                            let totalHeight = 0; let distance = 100;
                            let timer = setInterval(() => {
                                let scrollHeight = document.body.scrollHeight;
                                window.scrollBy(0, distance); totalHeight += distance;
                                if (totalHeight >= scrollHeight) { clearInterval(timer); resolve(); }
                            }, 50);
                        });
                    });
                    const filePath = path.join(this.outputDir, "assets", `${name}.png`);
                    await fs.ensureDir(path.dirname(filePath));
                    await page.screenshot({ path: filePath, fullPage: true });
                    await browser.close();
                    return `Original snapshot saved to assets/${name}.png`;
                }
            },
            getVisualLayout: {
                fn: async ({ url }) => {
                    const browser = await puppeteer.launch({ headless: "new" });
                    const page = await browser.newPage();
                    await page.goto(url, { waitUntil: "networkidle2" });
                    const styles = await page.evaluate(() => ({
                        colors: [...new Set([...document.querySelectorAll("*")].map(el => getComputedStyle(el).color).slice(0, 30))],
                        fonts: getComputedStyle(document.body).fontFamily,
                        spacing: getComputedStyle(document.documentElement).getPropertyValue('--container-width') || '1200px'
                    }));
                    await browser.close();
                    return JSON.stringify(styles);
                }
            },
            writeFile: {
                fn: async ({ path: p, content }) => {
                    const fullPath = path.join(this.outputDir, path.basename(p));
                    await fs.ensureDir(path.dirname(fullPath));
                    await fs.writeFile(fullPath, content);
                    return `File written: ${path.basename(p)}`;
                }
            },
            readFile: {
                fn: async ({ path: p }) => {
                    const fullPath = path.join(this.outputDir, path.basename(p));
                    return await fs.readFile(fullPath, "utf-8");
                }
            },
            getFileTree: {
                fn: async ({ dir = "." }) => {
                    const getTree = async (d) => {
                        const items = await fs.readdir(path.join(this.outputDir, d), { withFileTypes: true });
                        let tree = "";
                        for (const item of items) {
                            if (item.name.includes("node_modules") || item.name.startsWith(".")) continue;
                            const relPath = path.join(d, item.name);
                            const stats = await fs.stat(path.join(this.outputDir, relPath));
                            if (item.isDirectory()) { tree += `\n📁 ${relPath}/` + await getTree(relPath); }
                            else { tree += `\n📄 ${relPath} (${(stats.size / 1024).toFixed(1)} KB)`; }
                        }
                        return tree;
                    };
                    return await getTree(dir);
                }
            },
            takeLocalSnapshot: {
                fn: async ({ name = "preview" }) => {
                    const indexPath = path.join(this.outputDir, "index.html");
                    if (!(await fs.pathExists(indexPath))) return "Error: index.html not found.";
                    const browser = await puppeteer.launch({ headless: "new" });
                    const page = await browser.newPage();
                    await page.setViewport({ width: 1440, height: 900 });
                    await page.goto(`file://${path.resolve(indexPath)}`, { waitUntil: "networkidle2" });
                    const filePath = path.join(this.outputDir, "assets", `${name}.png`);
                    await fs.ensureDir(path.dirname(filePath));
                    await page.screenshot({ path: filePath, fullPage: true });
                    await browser.close();
                    return `Local preview saved: assets/${name}.png`;
                }
            },
            compareSnapshots: {
                fn: async ({ original = "shot.png", current = "preview.png" }) => {
                    const origPath = path.join(this.outputDir, "assets", original);
                    const currPath = path.join(this.outputDir, "assets", current);
                    if (!(await fs.pathExists(origPath)) || !(await fs.pathExists(currPath))) {
                        return "Error: Snapshots missing for comparison.";
                    }
                    const img1 = PNG.sync.read(await fs.readFile(origPath));
                    const img2 = PNG.sync.read(await fs.readFile(currPath));
                    
                    // Handle dimension mismatch by using the smaller dimensions or padding
                    const width = Math.min(img1.width, img2.width);
                    const height = Math.min(img1.height, img2.height);
                    
                    const diff = new PNG({ width, height });
                    const numDiffPixels = pixelmatch(
                        img1.data, 
                        img2.data, 
                        diff.data, 
                        width, 
                        height, 
                        { threshold: 0.1 }
                    );
                    const fidelity = ((1 - numDiffPixels / (width * height)) * 100).toFixed(2);
                    
                    const diffPath = path.join(this.outputDir, "assets", "diff.png");
                    await fs.writeFile(diffPath, PNG.sync.write(diff));
                    
                    return `FIDELITY AUDIT COMPLETE: ${fidelity}% match. Diff map saved to assets/diff.png.`;
                }
            },
            executeCommand: { fn: async ({ command }) => await executeCommand(command, this.outputDir) },
            openInBrowser: {
                fn: async ({ path: p }) => {
                    const fullPath = path.join(this.outputDir, path.basename(p));
                    if (!(await fs.pathExists(fullPath))) return `Error: File ${p} not found.`;
                    const command = process.platform === "win32" ? "start" : process.platform === "darwin" ? "open" : "xdg-open";
                    await executeCommand(`${command} "${fullPath}"`);
                    return `Opened ${p} in browser.`;
                }
            },
            askUser: { fn: async ({ question }) => await this.board.ask(question) }
        };
    }
    async dispatch(name, args) {
        if (!this.tools[name]) throw new Error(`Tool ${name} not found.`);
        return await this.tools[name].fn(args);
    }
}
