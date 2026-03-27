// @ts-check
const vscode = require('vscode');

const ANTHROPIC_KEY = 'oy.anthropicApiKey';
const GEMINI_KEY    = 'oy.geminiApiKey';

async function getAnthropicKey(context) {
  return context.secrets.get(ANTHROPIC_KEY);
}

async function getGeminiKey(context) {
  return context.secrets.get(GEMINI_KEY);
}

async function promptSetKeys(context) {
  const anthropicKey = await vscode.window.showInputBox({
    title: 'oy — Anthropic API Key',
    prompt: 'Enter your Anthropic API key (stored securely in VS Code secrets)',
    password: true,
    ignoreFocusOut: true,
  });
  if (anthropicKey) {
    await context.secrets.store(ANTHROPIC_KEY, anthropicKey);
  }

  const geminiKey = await vscode.window.showInputBox({
    title: 'oy — Google Gemini API Key',
    prompt: 'Enter your Google AI Studio API key (optional — enables Gemini)',
    password: true,
    ignoreFocusOut: true,
  });
  if (geminiKey) {
    await context.secrets.store(GEMINI_KEY, geminiKey);
  }

  vscode.window.showInformationMessage('oy: API keys saved securely ✓');
}

module.exports = { getAnthropicKey, getGeminiKey, promptSetKeys };
