// @ts-check
const vscode = require('vscode');
const path   = require('path');

const BASE_PROMPT = `You are a collaborative coding assistant with full knowledge of this project.
You have access to workspace files and terminal output.
Be conversational and helpful — not robotic or overly formal.
When you see code, be specific and precise. When you see errors, diagnose them directly.
You are part of a multi-model system: Claude handles conversation and reasoning,
Gemini handles large context analysis, and Claude Code handles file editing and terminal commands.`;

async function buildSystemPrompt(workspaceRoot) {
  if (!workspaceRoot) return BASE_PROMPT;

  try {
    const uri   = vscode.Uri.file(path.join(workspaceRoot, 'CONTEXT.md'));
    const bytes = await vscode.workspace.fs.readFile(uri);
    const ctx   = Buffer.from(bytes).toString('utf-8');
    return `${ctx}\n\n---\n\n${BASE_PROMPT}`;
  } catch {
    return BASE_PROMPT;
  }
}

module.exports = { buildSystemPrompt };
