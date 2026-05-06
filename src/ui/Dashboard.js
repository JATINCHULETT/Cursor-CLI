import React, { useState, useEffect } from 'react';
import { render, Box, Text, useApp } from 'ink';
import Spinner from 'ink-spinner';
import TextInput from 'ink-text-input';

const Header = () => React.createElement(
    Box,
    { borderStyle: "double", borderColor: "cyan", paddingX: 2, marginBottom: 1, flexDirection: "column", alignItems: "center" },
    React.createElement(Text, { bold: true, color: "green" }, "================================================"),
    React.createElement(Text, { bold: true, color: "green" }, "   CURSOR CLI AI AGENT (UAE ENGINE)   "),
    React.createElement(Text, { bold: true, color: "green" }, "================================================")
);

const MissionInfo = ({ state }) => {
    let statusColor = 'yellow';
    let statusBg = 'yellow';
    if (state.status === 'DONE') { statusColor = 'black'; statusBg = 'green'; }
    else if (state.status === 'VALIDATING') { statusColor = 'black'; statusBg = 'magenta'; }
    else if (state.status === 'ERROR') { statusColor = 'white'; statusBg = 'red'; }

    return React.createElement(
        Box,
        { flexDirection: "column", marginBottom: 1 },
        React.createElement(
            Box,
            null,
            React.createElement(Text, { bold: true, color: "white" }, " 🎯 MISSION  : "),
            React.createElement(Text, { color: "green" }, state.mission)
        ),
        React.createElement(
            Box,
            null,
            React.createElement(Text, { bold: true, color: "white" }, " 📝 SUMMARY  : "),
            React.createElement(Text, null, state.summary)
        ),
        React.createElement(
            Box,
            null,
            React.createElement(Text, { bold: true, color: "white" }, " 🚦 STATUS   : "),
            React.createElement(
                Box,
                { backgroundColor: statusBg, paddingX: 1 },
                React.createElement(Text, { color: statusColor, bold: true }, ` ${state.status} `)
            )
        )
    );
};

const Pipeline = ({ state }) => React.createElement(
    Box,
    { flexDirection: "column", borderStyle: "round", borderColor: "gray", padding: 1, marginBottom: 1 },
    React.createElement(Text, { bold: true, color: "white" }, " 📋 PIPELINE TODO:"),
    state.todo.length === 0 ? 
        React.createElement(Text, { color: "gray" }, "  No tasks in pipeline") : 
        state.todo.map((item, index) => {
            const isDone = state.done.includes(item) || state.done.some(d => d.includes(item));
            return React.createElement(
                Box,
                { key: index },
                React.createElement(Text, { color: isDone ? 'green' : 'gray' }, isDone ? "  ✔ " : "  ○ "),
                React.createElement(Text, { color: isDone ? 'green' : 'white' }, item)
            );
        })
);

const CurrentTask = ({ state }) => React.createElement(
    Box,
    { marginBottom: 1 },
    React.createElement(Text, { bold: true, color: "white" }, " 🛠️ CURRENT TASK: "),
    state.isSpinning && React.createElement(
        Text,
        { color: "cyan" },
        React.createElement(Spinner, { type: "dots" }),
        " "
    ),
    React.createElement(Text, { color: "yellow" }, state.currentTask)
);

const LogSection = ({ state }) => React.createElement(
    Box,
    { flexDirection: "column", height: 10, overflow: "hidden", borderStyle: "single", borderColor: "blue", paddingX: 1, marginBottom: 1 },
    React.createElement(Text, { bold: true, color: "blue" }, " 📜 ACTIVITY LOG:"),
    state.logs.slice(-8).map((log, i) => {
        const cleanMsg = log.message.replace(/\n/g, ' ').replace(/\r/g, '');
        const truncated = cleanMsg.length > 120 ? cleanMsg.substring(0, 117) + "..." : cleanMsg;
        return React.createElement(
            Text,
            { key: i, color: "gray", wrap: "truncate" },
            `[${log.timestamp}] ${truncated}`
        );
    })
);

const QuestionBox = ({ question }) => React.createElement(
    Box,
    { borderStyle: "bold", borderColor: "yellow", paddingX: 1, marginBottom: 1, flexDirection: "column" },
    React.createElement(Text, { bold: true, color: "yellow" }, " ❓ AGENT QUESTION:"),
    React.createElement(Text, { color: "white" }, question)
);

const Dashboard = ({ missionBoard, onInput }) => {
    const [state, setState] = useState(missionBoard.getState());
    const [input, setInput] = useState('');
    const { exit } = useApp();

    useEffect(() => {
        const handleUpdate = () => setState(missionBoard.getState());
        missionBoard.on('update', handleUpdate);
        return () => missionBoard.off('update', handleUpdate);
    }, [missionBoard]);

    const handleSubmit = (value) => {
        if (value.toLowerCase() === 'exit') {
            exit();
            process.exit(0);
        }
        
        if (state.pendingQuestion) {
            missionBoard.emit('answer', value);
        } else {
            onInput(value);
        }
        setInput('');
    };

    return React.createElement(
        Box,
        { flexDirection: 'column', padding: 1 },
        React.createElement(Header, null),
        React.createElement(MissionInfo, { state }),
        React.createElement(CurrentTask, { state }),
        React.createElement(Pipeline, { state }),
        React.createElement(LogSection, { state }),
        state.pendingQuestion && React.createElement(QuestionBox, { question: state.pendingQuestion }),
        React.createElement(
            Box,
            null,
            React.createElement(Text, { bold: true, color: state.pendingQuestion ? 'yellow' : 'white' }, 
                state.pendingQuestion ? " Answer > " : " User > "
            ),
            React.createElement(TextInput, {
                value: input,
                onChange: setInput,
                onSubmit: handleSubmit,
                placeholder: state.pendingQuestion ? "Provide an answer..." : "Type a command or 'exit'..."
            })
        )
    );
};

export const startUI = (missionBoard, onInput) => {
    return render(React.createElement(Dashboard, { missionBoard, onInput }));
};
