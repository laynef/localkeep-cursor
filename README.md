<p align="center">
  <img src="https://raw.githubusercontent.com/laynef/localkeep-cursor/main/media/lk-logo.png" width="96" alt="Local Keep AI" />
</p>

# Local Keep AI for Cursor

Local-first AI coding assistant for Cursor — 1,000+ free models, no API key required.

## Install

Install from [Open VSX](https://open-vsx.org/extension/localkeepai/local-keep-ai-cursor)
(the registry Cursor and VSCodium read), or install the `.vsix` directly:

```bash
# Download local-keep-ai-cursor-<version>.vsix from the releases page, then:
cursor --install-extension local-keep-ai-cursor-1.28.56.vsix
```

Releases: <https://github.com/laynef/localkeep-cursor/releases/latest>

## Reviewed workflows

Install Local Keep AI CLI 1.28.56 or newer, open a trusted project folder, and choose **Local Keep AI: Workflow** from the Command Palette. Create a plan or reopen a saved plan. The Workflow output displays exact commands, checkpoint files, execution results and file diffs.

Approval confirms the exact reviewed revision and does not execute it. Reopen Workflow to run the approved plan, refresh its review, resume incomplete steps, or undo checkpointed file changes. Save unsaved editor edits first. Resume retries the failed or interrupted command, so external effects may repeat. Undo covers only declared local files, protects later edits and cannot reverse external effects such as deployments or network requests.

This is the same persisted workflow used by `lk workflow` and the app's Workspaces controls on the same device and directory. Commands use literal process arguments, without a shell or automatic approval. Run `npm test` to validate the extension and `npx vsce package --no-dependencies` to build its VSIX. Cursor distribution uses Open VSX or a directly installed VSIX.

## Requires

```bash
pip install local-keep-ai-cli
lk login
```

## Commands

| Command | Keybinding | Description |
|---|---|---|
| Local Keep AI: Explain Selection | — | Explain the selected code |
| Local Keep AI: Refactor Selection | — | Refactor the selection and emit an applyable `FILE:` block |
| Local Keep AI: Generate Tests | — | Generate unit tests for the current file |
| Local Keep AI: Fix Error | — | Fix the errors reported at the cursor |
| Local Keep AI: Open Chat Panel | `cmd+shift+s` / `ctrl+shift+s` | Streaming chat panel |
| Local Keep AI: Generate Commit Message | — | Commit message from the staged diff |
| Local Keep AI: Switch Model | — | Pick from all available models |
| Local Keep AI: Open Agent in Terminal | `cmd+shift+a` / `ctrl+shift+a` | Full agentic `lk run` in a terminal |

Explain / Refactor / Generate Tests are also on the editor right-click menu.

## Settings

| Setting | Default | Description |
|---|---|---|
| `lk.model` | `""` | Model to use; blank reads `~/.sage/config.json` |
| `lk.autoComplete` | `false` | Inline completions — disable Cursor's own completion first |

## Notes

Cursor ships its own AI. This extension is additive: it gives you Local Keep AI's free and
local models plus the full agentic `lk run` loop without touching Cursor's
built-in features. Leave `lk.autoComplete` off unless you have turned Cursor's
completion off, or the two will fight over ghost text.

## License

MIT — [localkeep.ai](https://localkeep.ai)
