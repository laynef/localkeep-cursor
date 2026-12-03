// Cursor extension — extends the VS Code extension with Cursor-specific commands
// Most functionality is shared with the VS Code extension (same lkClient, contextBuilder).
// Cursor-specific addition: sage.runInTerminal opens the integrated terminal with `sage run`
// so users can drop from Cursor's chat into the full sage agentic loop.

import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as os from 'os';
import { findSageBinary, readDefaultModel, runCommand, listModels } from './lkClient';
import { buildContext, buildPrompt } from './contextBuilder';
import { ChatPanel } from './chatPanel';
import { SageStatusBar } from './statusBar';
import { registerWorkflow } from './workflow';

let statusBar: SageStatusBar;

export function activate(ctx: vscode.ExtensionContext) {
  statusBar = new SageStatusBar(ctx);
  registerWorkflow(ctx);

  ctx.subscriptions.push(
    vscode.commands.registerTextEditorCommand('lk.explain', async (editor) => {
      const context = buildContext(editor);
      const prompt = buildPrompt(context, 'Explain this code clearly and concisely.');
      await runInPanel(ctx, 'Local Keep: Explain', prompt, context.workspaceRoot);
    }),

    vscode.commands.registerTextEditorCommand('lk.refactor', async (editor) => {
      const context = buildContext(editor);
      const prompt = buildPrompt(context, 'Refactor for clarity and best practices.');
      await runInPanel(ctx, 'Local Keep: Refactor', prompt, context.workspaceRoot, true);
    }),

    vscode.commands.registerTextEditorCommand('lk.generateTests', async (editor) => {
      const context = buildContext(editor);
      const prompt = buildPrompt(context, 'Generate comprehensive unit tests.');
      await runInPanel(ctx, 'Local Keep: Tests', prompt, context.workspaceRoot, true);
    }),

    vscode.commands.registerTextEditorCommand('lk.fixError', async (editor) => {
      const context = buildContext(editor);
      const diags = vscode.languages.getDiagnostics(editor.document.uri)
        .map(d => `Line ${d.range.start.line + 1}: ${d.message}`).join('\n');
      const prompt = buildPrompt(context, `Fix errors:\n${diags || 'Fix visible issues.'}`);
      await runInPanel(ctx, 'Local Keep: Fix', prompt, context.workspaceRoot, true);
    }),

    vscode.commands.registerCommand('lk.openChat', () => {
      ChatPanel.createOrShow(ctx.extensionUri);
    }),

    vscode.commands.registerCommand('lk.listModels', async () => {
      let models: string[];
      try { models = await listModels(); }
      catch { vscode.window.showErrorMessage('sage not found. Install: pip install local-keep-ai-cli'); return; }
      const current = readDefaultModel();
      const pick = await vscode.window.showQuickPick(
        models.map(id => ({ label: id, description: id === current ? '← current' : '' })),
        { placeHolder: 'Select Local Keep AI model' }
      );
      if (pick) {
        await vscode.workspace.getConfiguration('lk').update('model', pick.label, true);
        statusBar.update(pick.label);
      }
    }),

    // Cursor-specific: open integrated terminal running `sage run`
    vscode.commands.registerCommand('lk.runInTerminal', async () => {
      const model = readDefaultModel();
      const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? os.homedir();
      const term = vscode.window.createTerminal({
        name: 'Sage Agent',
        cwd: root,
        message: `Local Keep AI — agentic mode (${model})\nType your task and press Enter.\n`,
      });
      term.show();
      const bin = (() => { try { return findSageBinary(); } catch { return 'sage'; } })();
      term.sendText(`${bin} run --model ${model}`, false);
    }),

    vscode.commands.registerCommand('lk.commitMessage', async () => {
      const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? os.homedir();
      const diff = await new Promise<string>((res) => {
        cp.execFile('git', ['diff', '--staged'], { cwd: root }, (_, out) => res(out || ''));
      });
      if (!diff.trim()) { vscode.window.showWarningMessage('No staged changes.'); return; }
      await runInPanel(ctx, 'Local Keep: Commit', `Write a git commit message for:\n\n${diff}`, root);
    }),
  );
}

async function runInPanel(
  ctx: vscode.ExtensionContext,
  title: string,
  prompt: string,
  cwd: string,
  agentMode = false
) {
  const model = readDefaultModel();
  const panel = vscode.window.createWebviewPanel('sage-result', title, vscode.ViewColumn.Beside, {});
  let output = '';
  panel.webview.html = `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:16px">
    <h3>${title}</h3><p>⟡ Running with <code>${model}</code>...</p></body></html>`;

  const args = agentMode
    ? ['run', '--model', model, '--quiet', '--prompt', prompt]
    : ['ask', '--model', model, '--raw', prompt];

  try {
    await runCommand(args, cwd, (chunk) => {
      output += chunk;
      const escaped = output.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      panel.webview.html = `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:16px">
        <h3>${title} <small>· ${model}</small></h3>
        <pre style="white-space:pre-wrap">${escaped}</pre></body></html>`;
    });
  } catch (e: any) {
    // Every failure must reach the panel: swallowing one leaves the webview
    // on the loading screen forever, which reads as a hang, not an error.
    const notFound = e.code === 'ENOENT' || e.message?.includes('not found');
    const message = notFound
      ? 'sage not found. Install: pip install local-keep-ai-cli\nThen run: sage login'
      : `Error: ${e.message || e}`;
    const escaped = message.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    panel.webview.html = `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:16px">
      <h3>${title} <small>· ${model}</small></h3>
      <pre style="white-space:pre-wrap">${escaped}</pre></body></html>`;
    if (notFound) vscode.window.showErrorMessage('sage not found. Install: pip install local-keep-ai-cli');
  }
}

export function deactivate() { statusBar?.dispose(); }
