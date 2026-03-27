// @ts-nocheck
const vscode = acquireVsCodeApi();

// ── State ──────────────────────────────────────────────
let forceGemini = false;
let currentClaudePanel = null;
let currentGeminiPanel = null;
let currentAgentPanel = null;

// ── Elements ──────────────────────────────────────────
const messages    = document.getElementById('messages');
const input       = document.getElementById('input');
const sendBtn     = document.getElementById('send-btn');
const agentBar    = document.getElementById('agent-bar');
const agentStatus = document.getElementById('agent-status');
const btnCompare  = document.getElementById('btn-compare');
const btnClear    = document.getElementById('btn-clear');
const badgeClaude = document.getElementById('badge-claude');

// ── Compare toggle ─────────────────────────────────────
btnCompare.addEventListener('click', () => {
  forceGemini = !forceGemini;
  btnCompare.style.color = forceGemini ? 'var(--gemini-accent)' : '';
  btnCompare.title = forceGemini ? 'Compare mode ON — click to disable' : 'Force compare mode (Claude + Gemini)';
});

// ── Clear ──────────────────────────────────────────────
btnClear.addEventListener('click', () => {
  messages.innerHTML = '';
  vscode.postMessage({ type: 'clearHistory' });
});

// ── Send ───────────────────────────────────────────────
function send() {
  const text = input.value.trim();
  if (!text) return;

  appendUserMessage(text);
  input.value = '';
  resizeInput();
  setSending(true);

  vscode.postMessage({ type: 'sendMessage', text, forceGemini });
}

sendBtn.addEventListener('click', send);
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    send();
  }
});

// Auto-resize textarea
input.addEventListener('input', resizeInput);
function resizeInput() {
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 160) + 'px';
}

// ── Inject text from extension (e.g. selected code) ────
function injectText(text) {
  input.value = text;
  resizeInput();
  input.focus();
}

// ── Message rendering ──────────────────────────────────
function appendUserMessage(text) {
  const group = document.createElement('div');
  group.className = 'message-group';
  const bubble = document.createElement('div');
  bubble.className = 'msg-user';
  bubble.textContent = text;
  group.appendChild(bubble);
  messages.appendChild(group);
  scrollBottom();
  return group;
}

function createResponseGroup() {
  const group = document.createElement('div');
  group.className = 'message-group';
  const area = document.createElement('div');
  area.className = 'response-area single';
  group.appendChild(area);
  messages.appendChild(group);
  return { group, area };
}

function createResponsePanel(area, type) {
  const panel = document.createElement('div');
  panel.className = 'response-panel';

  const header = document.createElement('div');
  const labels = {
    claude: { cls: 'claude-header', icon: '🟠', label: 'Claude' },
    gemini: { cls: 'gemini-header', icon: '🔵', label: 'Gemini' },
    agent:  { cls: 'agent-header',  icon: '⚡', label: 'Claude Code' },
  };
  const { cls, icon, label } = labels[type];
  header.className = `response-header ${cls}`;
  header.textContent = `${icon} ${label}`;
  panel.appendChild(header);

  const body = document.createElement('div');
  body.className = 'response-body';

  const cursor = document.createElement('span');
  cursor.className = 'cursor';
  body.appendChild(cursor);
  panel.appendChild(body);
  area.appendChild(panel);

  return { panel, body, cursor };
}

// ── Minimal markdown renderer ─────────────────────────
function renderMarkdown(text) {
  return text
    // Code blocks
    .replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) =>
      `<pre><code class="lang-${lang}">${escHtml(code.trim())}</code></pre>`)
    // Inline code
    .replace(/`([^`]+)`/g, (_, c) => `<code>${escHtml(c)}</code>`)
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    // Italic
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Links
    .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>')
    // Newlines
    .replace(/\n/g, '<br>');
}

function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function scrollBottom() {
  messages.scrollTop = messages.scrollHeight;
}

// ── State machine for streaming ────────────────────────
let responseGroup = null;
let responseArea = null;

function ensureResponseGroup() {
  if (!responseGroup) {
    const r = createResponseGroup();
    responseGroup = r.group;
    responseArea = r.area;
  }
}

// ── Extension → WebView messages ──────────────────────
window.addEventListener('message', (event) => {
  const msg = event.data;

  switch (msg.type) {

    case 'loadHistory':
      // Replay history on load
      for (const m of msg.history) {
        if (m.role === 'user') {
          appendUserMessage(m.content);
        } else {
          ensureResponseGroup();
          if (!currentClaudePanel) {
            currentClaudePanel = createResponsePanel(responseArea, 'claude');
          }
          currentClaudePanel.body.innerHTML = renderMarkdown(m.content);
          currentClaudePanel.cursor.remove();
          responseGroup = null;
          currentClaudePanel = null;
        }
      }
      break;

    case 'injectText':
      injectText(msg.text);
      break;

    case 'routeInfo':
      // Show Gemini badge if used
      const existing = document.getElementById('badge-gemini');
      if (msg.usedGemini && !existing) {
        const b = document.createElement('span');
        b.className = 'badge badge-gemini';
        b.id = 'badge-gemini';
        b.textContent = 'gemini';
        document.getElementById('model-badges').appendChild(b);
      }
      if (msg.usedGemini && responseArea) {
        responseArea.className = 'response-area dual';
      }
      break;

    // ── Claude streaming ──
    case 'claudeChunk':
      ensureResponseGroup();
      if (!currentClaudePanel) {
        currentClaudePanel = createResponsePanel(responseArea, 'claude');
      }
      // Append raw text, re-render
      currentClaudePanel._raw = (currentClaudePanel._raw || '') + msg.text;
      currentClaudePanel.body.innerHTML = renderMarkdown(currentClaudePanel._raw);
      currentClaudePanel.body.appendChild(currentClaudePanel.cursor);
      scrollBottom();
      break;

    case 'claudeDone':
      if (currentClaudePanel) {
        currentClaudePanel.cursor.remove();
        currentClaudePanel = null;
      }
      // Only close group if Gemini is also done (or not used)
      maybeCloseGroup();
      setSending(false);
      break;

    // ── Gemini streaming ──
    case 'geminiChunk':
      ensureResponseGroup();
      if (!currentGeminiPanel) {
        currentGeminiPanel = createResponsePanel(responseArea, 'gemini');
        responseArea.className = 'response-area dual';
      }
      currentGeminiPanel._raw = (currentGeminiPanel._raw || '') + msg.text;
      currentGeminiPanel.body.innerHTML = renderMarkdown(currentGeminiPanel._raw);
      currentGeminiPanel.body.appendChild(currentGeminiPanel.cursor);
      scrollBottom();
      break;

    case 'geminiDone':
      if (currentGeminiPanel) {
        currentGeminiPanel.cursor.remove();
        currentGeminiPanel = null;
      }
      maybeCloseGroup();
      break;

    // ── Claude Code streaming ──
    case 'agentChunk':
      agentBar.classList.remove('hidden');
      agentStatus.textContent = msg.text.trim().slice(0, 80);
      ensureResponseGroup();
      if (!currentAgentPanel) {
        currentAgentPanel = createResponsePanel(responseArea, 'agent');
      }
      currentAgentPanel._raw = (currentAgentPanel._raw || '') + msg.text;
      currentAgentPanel.body.innerHTML = renderMarkdown(currentAgentPanel._raw);
      currentAgentPanel.body.appendChild(currentAgentPanel.cursor);
      scrollBottom();
      break;

    case 'agentDone':
      agentBar.classList.add('hidden');
      if (currentAgentPanel) {
        currentAgentPanel.cursor.remove();
        currentAgentPanel = null;
      }
      maybeCloseGroup();
      break;

    // ── Errors ──
    case 'error':
      ensureResponseGroup();
      const errDiv = document.createElement('div');
      errDiv.className = 'error-panel';
      errDiv.textContent = `${msg.source}: ${msg.message}`;
      responseArea.appendChild(errDiv);
      setSending(false);
      scrollBottom();
      break;
  }
});

function maybeCloseGroup() {
  if (!currentClaudePanel && !currentGeminiPanel && !currentAgentPanel) {
    responseGroup = null;
    responseArea = null;
  }
}

function setSending(sending) {
  sendBtn.disabled = sending;
  input.disabled = sending;
}
