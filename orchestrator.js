// @ts-check
// The conductor. Claude always responds. Gemini is tagged in when context
// is too big or the user forces compare mode. Claude Code handles agentic tasks.

const vscode      = require('vscode');
const { streamClaude, estimateTokens } = require('./anthropicClient');
const { streamGemini }                 = require('./geminiClient');
const { runClaudeCode, isAgenticRequest } = require('./agentRunner');
const { getAnthropicKey, getGeminiKey }   = require('./keyManager');

class Orchestrator {
  constructor(context) {
    this.context = context;
  }

  async route(opts) {
    const {
      message, history, systemPrompt, workspaceRoot,
      forceGemini,
      onClaudeChunk, onClaudeDone,
      onGeminiChunk, onGeminiDone,
      onAgentChunk,  onAgentDone,
      onError,
    } = opts;

    const result = { usedClaude: false, usedGemini: false, usedClaudeCode: false };

    const anthropicKey = await getAnthropicKey(this.context);
    const geminiKey    = await getGeminiKey(this.context);
    const config       = vscode.workspace.getConfiguration('oy');
    const threshold    = config.get('tokenThreshold') ?? 150000;

    // Estimate total context to decide if Gemini is needed
    const totalText  = history.map((m) => m.content).join('') + systemPrompt + message;
    const tokenCount = estimateTokens(totalText);
    const tooBig     = tokenCount > threshold;

    const needsGemini = forceGemini || tooBig;
    const needsAgent  = isAgenticRequest(message) && !!workspaceRoot;

    // ── Claude (always the conductor) ────────────────────────────────────
    if (anthropicKey) {
      result.usedClaude = true;
      const claudeMessages = [
        ...history.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: message },
      ];
      // Fire and don't await — streams in parallel with Gemini/Agent
      streamClaude(
        anthropicKey, claudeMessages, systemPrompt,
        onClaudeChunk, onClaudeDone,
        (err) => onError('Claude', err)
      );
    } else {
      onError('Claude', 'No Anthropic API key. Run: oy: Set API Keys');
    }

    // ── Gemini (big context or compare mode) ─────────────────────────────
    if (needsGemini && geminiKey) {
      result.usedGemini = true;
      const geminiMessages = [
        ...history.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: message },
      ];
      streamGemini(
        geminiKey, geminiMessages, systemPrompt,
        onGeminiChunk, onGeminiDone,
        (err) => onError('Gemini', err)
      );
    } else if (needsGemini && !geminiKey) {
      onError('Gemini', 'No Gemini API key. Run: oy: Set API Keys');
    }

    // ── Claude Code (agentic tasks) ───────────────────────────────────────
    if (needsAgent) {
      result.usedClaudeCode = true;
      runClaudeCode(
        message, workspaceRoot,
        onAgentChunk, onAgentDone,
        (err) => onError('Claude Code', err)
      );
    }

    return result;
  }
}

module.exports = { Orchestrator };
