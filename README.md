# Cursor-CLI

A high-performance, autonomous website reconstruction agent designed for your terminal environment. **Cursor-CLI** uses vision-guided reasoning to clone any website with pixel-perfect accuracy.

![TUI Dashboard](assets/dashboard.png) *(Live Agent Dashboard)*

## ✨ Key Features

-   **Autonomous Reasoning Loop**: Implements a strict `THINK → TOOL → OBSERVE` loop powered by advanced LLMs (Gemini/GPT).
-   **Vision-Guided Reconstruction**: Captures screenshots of target sites and performs deep visual analysis (hex colors, typography, spacing).
-   **Pixel-Perfect Fidelity**: Self-correcting loop that compares its own output against the original using pixel-match algorithms, iterating until ≥95% fidelity is achieved.
-   **Premium TUI Dashboard**: Real-time mission monitoring with a reactive terminal UI built with **Ink** and **React**.
-   **Surgical File Management**: Handles complex multi-file projects (HTML, CSS, JS) with automatic directory isolation in the `workspace` directory.
-   **Automated Validation**: Includes built-in tools for fidelity audits and visual diff maps.

## 🛠️ Tech Stack

-   **Runtime**: Node.js
-   **Interface**: Ink (React for CLI)
-   **Browser Engine**: Puppeteer
-   **Vision/Reasoning**: OpenRouter (Gemini / GPT-4o)
-   **Visual Comparison**: Pixelmatch & PNGjs

## 🚀 Getting Started

### Prerequisites

-   Node.js 18+
-   An [OpenRouter](https://openrouter.ai/) API Key

### Installation

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/JATINCHULETT/Cursor-CLI.git
    cd Cursor-CLI
    ```

2.  **Install Dependencies**:
    ```bash
    npm install
    ```

3.  **Configure Environment**:
    Create a `.env` file in the root directory:
    ```env
    OPENROUTER_API_KEY=your_openrouter_key_here
    ```

### Usage

Start the agent engine:
```bash
node index.js
```

Once the TUI starts, you can give instructions like:
> "Clone scaler.com with pixel-perfect accuracy including header, hero, and footer."

## 🔄 The Reconstruction Workflow

The agent follows a 5-phase systematic approach:

1.  **PHASE 1: Blueprint** – Screenshot the target and extract visual design tokens.
2.  **PHASE 2: Foundation** – Build a comprehensive `style.css` with resets and variables.
3.  **PHASE 3: Structure** – Generate semantic `index.html` and interactive `script.js`.
4.  **PHASE 4: Refinement** – Compare output screenshot vs original and perform surgical CSS fixes.
5.  **PHASE 5: Delivery** – Final fidelity audit and automated browser preview.

## 🧰 Available Tools

| Tool | Description |
| :--- | :--- |
| `createOutputDir` | Initializes an isolated workspace folder |
| `takeSnapshot` | Captures full-page screenshot of a URL |
| `getVisualLayout` | Extracts colors, fonts, and CSS tokens |
| `compareSnapshots` | Performs pixel-by-pixel fidelity audit |
| `inspectPage` | Scrapes DOM and text content |
| `writeFile` | Saves code to the isolated workspace |
| `openInBrowser` | Opens the generated project in the system browser |
| `executeCommand` | Runs shell commands within the workspace |

## 👨‍💻 Author

**Jatin Chulet**

## 📜 License

ISC License - Feel free to use and modify for your own projects!
