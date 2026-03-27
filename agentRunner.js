// @ts-check
const { exec, execFile } = require('child_process');
const vscode = require('vscode');

function checkClaudeCode() {
  exec('claude --version', (err) => {
    if (err) {
      vscode.window.showWarningMessage(
        'oy: Claude Code not found — agent features disabled. Install with: npm i -g @anthropic-ai/claude-code',
        'Dismiss'
      );
    }
  });
}

function runClaudeCode(prompt, workspaceRoot, onChunk, onDone, onError) {
  const child = execFile('claude', ['--print', prompt], {
    cwd: workspaceRoot,
    maxBuffer: 1024 * 1024 * 10, // 10MB
  });

  child.stdout?.on('data', (data) => onChunk(data.toString()));

  // Claude Code writes progress to stderr — surface it in chat
  child.stderr?.on('data', (data) => onChunk(data.toString()));

  child.on('close', (code) => {
    if (code === 0) onDone();
    else onError(`Claude Code exited with code ${code}`);
  });

  child.on('error', (err) => onError(err.message));
}

// Detect if a message is asking for an agentic action
function isAgenticRequest(message) {
  const keywords = [
    'edit', 'create file', 'write to', 'refactor', 'rename',
    'delete', 'move', 'run', 'execute', 'install', 'fix the bug',
    'apply', 'implement', 'add a', 'update the', 'change the',
  ];
  const lower = message.toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

module.exports = { checkClaudeCode, runClaudeCode, isAgenticRequest };
