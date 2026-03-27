// @ts-check
const vscode   = require('vscode');
const path     = require('path');
const fs       = require('fs');
const { Orchestrator }      = require('./orchestrator');
const { ConversationStore } = require('./conversationStore');
const { buildSystemPrompt } = require('./contextLoader');

class OyChatViewProvider {
  constructor(context) {
    this.context      = context;
    this.view         = null;
    this.history      = [];
    this.orchestrator = new Orchestrator(context);
    this.store        = new ConversationStore(context);
  }

  async resolveWebviewView(webviewView) {
    this.view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(this.context.extensionUri, 'webview'),
      ],
    };

    webviewView.webview.html = this._getHtml(webviewView.webview);

    // Restore persisted conversation
    this.history = await this.store.load();
    if (this.history.length > 0) {
      webviewView.webview.postMessage({ type: 'loadHistory', history: this.history });
    }

    // Handle messages from the WebView
    webviewView.webview.onDidReceiveMessage(async (msg) => {
      switch (msg.type) {
        case 'sendMessage':
          await this._handleMessage(msg.text, msg.forceGemini ?? false);
          break;
        case 'clearHistory':
          this.history = [];
          await this.store.clear();
          break;
      }
    });
  }

  // Called by the sendSelection command
  sendToChat(text) {
    this.view?.webview.postMessage({ type: 'injectText', text });
  }

  async _handleMessage(userText, forceGemini) {
    const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const systemPrompt  = await buildSystemPrompt(workspaceRoot);

    this.history.push({ role: 'user', content: userText });
    await this.store.save(this.history);

    const post = (payload) => this.view?.webview.postMessage(payload);
    let claudeBuffer = '';

    const route = await this.orchestrator.route({
      message:       userText,
      history:       this.history.slice(0, -1),
      systemPrompt,
      workspaceRoot,
      forceGemini,

      onClaudeChunk: (text) => { claudeBuffer += text; post({ type: 'claudeChunk', text }); },
      onClaudeDone:  ()     => {
        post({ type: 'claudeDone' });
        if (claudeBuffer) {
          this.history.push({ role: 'assistant', content: claudeBuffer });
          this.store.save(this.history);
        }
      },

      onGeminiChunk: (text) => post({ type: 'geminiChunk', text }),
      onGeminiDone:  ()     => post({ type: 'geminiDone' }),

      onAgentChunk:  (text) => post({ type: 'agentChunk', text }),
      onAgentDone:   ()     => post({ type: 'agentDone' }),

      onError: (source, err) => post({ type: 'error', source, message: err }),
    });

    post({ type: 'routeInfo', ...route });
  }

  _getHtml(webview) {
    const webviewDir = path.join(this.context.extensionPath, 'webview');
    let html = fs.readFileSync(path.join(webviewDir, 'chat.html'), 'utf-8');

    const cssUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'webview', 'chat.css')
    );
    const jsUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'webview', 'chat.js')
    );

    return html
      .replace('{{CSS_URI}}', cssUri.toString())
      .replace('{{JS_URI}}',  jsUri.toString());
  }
}

module.exports = { OyChatViewProvider };
