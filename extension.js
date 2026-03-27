// @ts-check
const vscode = require('vscode');
const { OyChatViewProvider } = require('./chatPanel');
const { checkClaudeCode }    = require('./agentRunner');
const { promptSetKeys }      = require('./keyManager');

function activate(context) {
  console.log('oy is alive');

  checkClaudeCode();

  const provider = new OyChatViewProvider(context);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('oy.chatView', provider)
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('oy.openChat', () => {
      vscode.commands.executeCommand('workbench.view.extension.oy-sidebar');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('oy.sendSelection', () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) return;
      const selection = editor.document.getText(editor.selection);
      const fileName  = editor.document.fileName.split(/[/\\]/).pop();
      if (selection) {
        provider.sendToChat(`\`\`\`${fileName}\n${selection}\n\`\`\``);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('oy.setApiKeys', () => promptSetKeys(context))
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
