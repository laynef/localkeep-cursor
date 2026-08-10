"use strict";
// Cursor extension — extends the VS Code extension with Cursor-specific commands
// Most functionality is shared with the VS Code extension (same lkClient, contextBuilder).
// Cursor-specific addition: sage.runInTerminal opens the integrated terminal with `sage run`
// so users can drop from Cursor's chat into the full sage agentic loop.
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const cp = __importStar(require("child_process"));
const os = __importStar(require("os"));
const lkClient_1 = require("./lkClient");
const contextBuilder_1 = require("./contextBuilder");
const chatPanel_1 = require("./chatPanel");
const statusBar_1 = require("./statusBar");
let statusBar;
function activate(ctx) {
    statusBar = new statusBar_1.SageStatusBar(ctx);
    ctx.subscriptions.push(vscode.commands.registerTextEditorCommand('lk.explain', async (editor) => {
        const context = (0, contextBuilder_1.buildContext)(editor);
        const prompt = (0, contextBuilder_1.buildPrompt)(context, 'Explain this code clearly and concisely.');
        await runInPanel(ctx, 'Sage: Explain', prompt, context.workspaceRoot);
    }), vscode.commands.registerTextEditorCommand('lk.refactor', async (editor) => {
        const context = (0, contextBuilder_1.buildContext)(editor);
        const prompt = (0, contextBuilder_1.buildPrompt)(context, 'Refactor for clarity and best practices.');
        await runInPanel(ctx, 'Sage: Refactor', prompt, context.workspaceRoot, true);
    }), vscode.commands.registerTextEditorCommand('lk.generateTests', async (editor) => {
        const context = (0, contextBuilder_1.buildContext)(editor);
        const prompt = (0, contextBuilder_1.buildPrompt)(context, 'Generate comprehensive unit tests.');
        await runInPanel(ctx, 'Sage: Tests', prompt, context.workspaceRoot, true);
    }), vscode.commands.registerTextEditorCommand('lk.fixError', async (editor) => {
        const context = (0, contextBuilder_1.buildContext)(editor);
        const diags = vscode.languages.getDiagnostics(editor.document.uri)
            .map(d => `Line ${d.range.start.line + 1}: ${d.message}`).join('\n');
        const prompt = (0, contextBuilder_1.buildPrompt)(context, `Fix errors:\n${diags || 'Fix visible issues.'}`);
        await runInPanel(ctx, 'Sage: Fix', prompt, context.workspaceRoot, true);
    }), vscode.commands.registerCommand('lk.openChat', () => {
        chatPanel_1.ChatPanel.createOrShow(ctx.extensionUri);
    }), vscode.commands.registerCommand('lk.listModels', async () => {
        let models;
        try {
            models = await (0, lkClient_1.listModels)();
        }
        catch {
            vscode.window.showErrorMessage('sage not found. Install: pip install local-keep-ai-cli');
            return;
        }
        const current = (0, lkClient_1.readDefaultModel)();
        const pick = await vscode.window.showQuickPick(models.map(id => ({ label: id, description: id === current ? '← current' : '' })), { placeHolder: 'Select Local Keep AI model' });
        if (pick) {
            await vscode.workspace.getConfiguration('lk').update('model', pick.label, true);
            statusBar.update(pick.label);
        }
    }), 
    // Cursor-specific: open integrated terminal running `sage run`
    vscode.commands.registerCommand('lk.runInTerminal', async () => {
        const model = (0, lkClient_1.readDefaultModel)();
        const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? os.homedir();
        const term = vscode.window.createTerminal({
            name: 'Sage Agent',
            cwd: root,
            message: `Local Keep AI — agentic mode (${model})\nType your task and press Enter.\n`,
        });
        term.show();
        const bin = (() => { try {
            return (0, lkClient_1.findSageBinary)();
        }
        catch {
            return 'sage';
        } })();
        term.sendText(`${bin} run --model ${model}`, false);
    }), vscode.commands.registerCommand('lk.commitMessage', async () => {
        const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? os.homedir();
        const diff = await new Promise((res) => {
            cp.execFile('git', ['diff', '--staged'], { cwd: root }, (_, out) => res(out || ''));
        });
        if (!diff.trim()) {
            vscode.window.showWarningMessage('No staged changes.');
            return;
        }
        await runInPanel(ctx, 'Sage: Commit', `Write a git commit message for:\n\n${diff}`, root);
    }));
}
async function runInPanel(ctx, title, prompt, cwd, agentMode = false) {
    const model = (0, lkClient_1.readDefaultModel)();
    const panel = vscode.window.createWebviewPanel('sage-result', title, vscode.ViewColumn.Beside, {});
    let output = '';
    panel.webview.html = `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:16px">
    <h3>${title}</h3><p>⟡ Running with <code>${model}</code>...</p></body></html>`;
    const args = agentMode
        ? ['run', '--model', model, '--quiet', '--prompt', prompt]
        : ['ask', '--model', model, '--raw', prompt];
    try {
        await (0, lkClient_1.runCommand)(args, cwd, (chunk) => {
            output += chunk;
            const escaped = output.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            panel.webview.html = `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:16px">
        <h3>${title} <small>· ${model}</small></h3>
        <pre style="white-space:pre-wrap">${escaped}</pre></body></html>`;
        });
    }
    catch (e) {
        if (e.code === 'ENOENT')
            vscode.window.showErrorMessage('sage not found. Install: pip install local-keep-ai-cli');
    }
}
function deactivate() { statusBar?.dispose(); }
