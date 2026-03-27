// @ts-check
const vscode = require('vscode');

class ConversationStore {
  constructor(context) {
    this.context = context;
    const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? 'default';
    // Stable key per workspace, avoid filesystem characters
    this.key = `oy.history.${Buffer.from(root).toString('base64').slice(0, 20)}`;
  }

  async load() {
    return this.context.workspaceState.get(this.key) ?? [];
  }

  async save(history) {
    // Keep last 100 messages to avoid VS Code state bloat
    await this.context.workspaceState.update(this.key, history.slice(-100));
  }

  async clear() {
    await this.context.workspaceState.update(this.key, []);
  }
}

module.exports = { ConversationStore };
