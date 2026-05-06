import "dotenv/config";
import { Agent } from "./src/Agent.js";
import { MissionBoard } from "./src/MissionBoard.js";
import { startUI } from "./src/ui/Dashboard.js";

const board = new MissionBoard();
const agent = new Agent(board);

const onInput = async (input) => {
    try {
        await agent.run(input);
    } catch (err) {
        board.log(`Fatal Error: ${err.message}`);
    }
};

// Start the Ink UI
startUI(board, onInput);
