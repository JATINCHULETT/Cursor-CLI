import EventEmitter from "events";

export class MissionBoard extends EventEmitter {
    constructor() {
        super();
        this.mission = "RECONSTRUCTION";
        this.summary = "Initializing UAE Engine...";
        this.status = "IDLE";
        this.todo = [];
        this.done = [];
        this.currentTask = "None";
        this.isSpinning = false;
        this.logs = [];
        this.pendingQuestion = null;
    }

    setTodo(list) {
        this.todo = list;
        this.emit("update");
    }

    update(mission, summary, status = "IN_PROGRESS") {
        this.mission = mission || this.mission;
        this.summary = summary || this.summary;
        this.status = status;
        this.emit("update");
    }

    log(message) {
        this.logs.push({ timestamp: new Date().toLocaleTimeString(), message });
        if (this.logs.length > 50) this.logs.shift();
        this.emit("update");
    }

    startSpinner(text) {
        this.currentTask = text;
        this.isSpinning = true;
        this.emit("update");
    }

    stopSpinner(success = true, text = "") {
        if (this.isSpinning) {
            if (success) {
                if (this.currentTask !== "None") this.done.push(this.currentTask);
            }
            this.isSpinning = false;
            this.currentTask = "None";
        }
        this.emit("update");
    }

    ask(question) {
        this.pendingQuestion = question;
        this.emit("update");
        return new Promise((resolve) => {
            this.once("answer", (ans) => {
                this.pendingQuestion = null;
                this.emit("update");
                resolve(ans);
            });
        });
    }

    getState() {
        return {
            mission: this.mission,
            summary: this.summary,
            status: this.status,
            todo: this.todo,
            done: this.done,
            currentTask: this.currentTask,
            isSpinning: this.isSpinning,
            logs: this.logs,
            pendingQuestion: this.pendingQuestion
        };
    }
}
