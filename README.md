# oy

> Claude + Gemini + Claude Code — all in one VS Code panel.

No npm. No build step. Plain JavaScript.

---

## The Three-Brain Orchestra

```
You (one chat input)
         │
         ▼
  ┌─────────────┐
  │   Claude    │  ← always the conductor, always responds
  │ Orchestrator│
  └──────┬──────┘
         │
    What's needed?
         │
    ┌────┴─────────────────┐
    │                      │
    ▼                      ▼
Context too big?      Agentic task?
    │                      │
    ▼                      ▼
Gemini API          Claude Code CLI
(1M tokens)         (file edits, runs)
    │                      │
    └──────────┬───────────┘
               ▼
         Your chat panel
```

When Gemini is tagged in, the panel splits side by side:

```
┌─────────────────────────────────────────┐
│  You: explain the whole auth system     │
├───────────────┬─────────────────────────┤
│  🟠 Claude    │  🔵 Gemini              │
│               │                         │
│  Here's my    │  Having read all 47     │
│  take based   │  files, here's the      │
│  on what I    │  complete picture...    │
│  can see...   │                         │
├───────────────┴─────────────────────────┤
│  ⚡ Claude Code → editing auth.ts...   │
└─────────────────────────────────────────┘
```

---

## Setup

1. Clone the repo
2. Open the folder in VS Code
3. Press **F5** — the Extension Development Host launches
4. Run `oy: Set API Keys` from the command palette (`Ctrl+Shift+P`)
   - Anthropic API key (required)
   - Google Gemini API key (optional — enables compare mode)
5. Make sure Claude Code is installed if you want agent features:
   `npm i -g @anthropic-ai/claude-code`

## Install Permanently (no F5 required)

Copy the project folder to your VS Code extensions directory:

```
Windows:  C:\Users\<you>\.vscode\extensions\oy\
Mac/Linux: ~/.vscode/extensions/oy/
```

Restart VS Code. oy loads automatically from then on.

---

## Usage

- Open the **oy** panel from the activity bar
- Type anything — Claude always responds
- **⇄ button** — force side-by-side Claude + Gemini comparison
- **✕ button** — clear conversation history
- Context over ~150k tokens → Gemini is automatically tagged in
- Agentic requests (edit, refactor, run...) → routed to Claude Code
- Right-click selected code → **oy: Send Selection to Chat**
- Drop a `CONTEXT.md` in your workspace root → oy loads it automatically into the system prompt

---

## Project Structure

```
oy/
├── .vscode/
│   └── launch.json        ← F5 debug config
├── webview/
│   ├── chat.html          ← sidebar UI
│   ├── chat.css           ← styling
│   └── chat.js            ← WebView JS
├── extension.js           ← entry point
├── orchestrator.js        ← three-brain routing logic
├── anthropicClient.js     ← raw fetch to Anthropic API
├── geminiClient.js        ← raw fetch to Gemini API
├── agentRunner.js         ← Claude Code CLI runner
├── chatPanel.js           ← WebView provider
├── contextLoader.js       ← CONTEXT.md → system prompt
├── conversationStore.js   ← chat history per workspace
├── keyManager.js          ← API keys via VS Code secrets
└── package.json           ← extension manifest (no dependencies)
```

## No npm?

Correct. The extension uses:
- VS Code's built-in extension APIs
- Node's built-in `fetch` for API calls
- Node's built-in `child_process` for Claude Code

Zero runtime dependencies. Zero build step.

---

## Stack

- Plain JavaScript (no TypeScript, no compiler)
- VS Code Extension API
- Anthropic API (direct REST)
- Google Gemini API (direct REST)
- Claude Code CLI
