import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import type { ExtensionApi } from '../extension';

const EXTENSION_ID = 'Janvier.indent-rainbow-plus';

async function wait(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

suite('indent-rainbow-plus', () => {
  let api: ExtensionApi;
  let workspaceSettingsPath: string | undefined;
  let originalWorkspaceSettings: string | undefined;

  suiteSetup(async () => {
    const ext = vscode.extensions.getExtension<ExtensionApi>(EXTENSION_ID);
    assert.ok(ext, `${EXTENSION_ID} should be installed in the test instance`);
    api = await ext.activate();
    assert.strictEqual(ext.isActive, true);

    const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (root) {
      workspaceSettingsPath = path.join(root, '.vscode', 'settings.json');
      if (fs.existsSync(workspaceSettingsPath)) {
        originalWorkspaceSettings = fs.readFileSync(workspaceSettingsPath, 'utf8');
      }
    }
  });

  teardown(async () => {
    if (workspaceSettingsPath && originalWorkspaceSettings !== undefined) {
      fs.writeFileSync(workspaceSettingsPath, originalWorkspaceSettings, 'utf8');
    }
    const cfg = vscode.workspace.getConfiguration('indentRainbow');
    await cfg.update('enabled', undefined, vscode.ConfigurationTarget.Global);
    await cfg.update('colors', undefined, vscode.ConfigurationTarget.Global);
    await cfg.update('fillWrappedLines', undefined, vscode.ConfigurationTarget.Global);
    await cfg.update('maxLinesInFile', undefined, vscode.ConfigurationTarget.Global);
    const editorCfg = vscode.workspace.getConfiguration('editor');
    await editorCfg.update('wordWrap', undefined, vscode.ConfigurationTarget.Global);
    await editorCfg.update('wrappingIndent', undefined, vscode.ConfigurationTarget.Global);
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await wait(100);
  });

  test('decorates JS file with empty-line fills and JSDoc error ignoring', async () => {
    const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    assert.ok(root, 'tests/ should be opened as workspace folder');
    const doc = await vscode.workspace.openTextDocument(path.join(root, '5_jsdoc_indent.js'));
    const editor = await vscode.window.showTextDocument(doc);
    editor.options = { tabSize: 4, insertSpaces: true };
    await wait(200);

    const summary = api.getEditorSummary(editor);
    assert.ok(summary, 'expected decoration summary');
    assert.strictEqual(summary.cleared, false);
    assert.strictEqual(summary.tabSize, 4);
    // Line 19 ("     error() {") and line 22 ("     }") have 5 spaces and are not ignored comments.
    assert.strictEqual(summary.errorSpanCount, 2);
    // Empty line inside constructor + valid 4-space lines are filled at depth 1.
    assert.ok((summary.wholeLineDepths[1] ?? 0) >= 4);
  });

  test('refreshes live when tabSize changes on an editor', async () => {
    const doc = await vscode.workspace.openTextDocument({
      language: 'javascript',
      content: 'function a() {\n  const x = 1;\n}\n',
    });
    const editor = await vscode.window.showTextDocument(doc);
    editor.options = { tabSize: 4, insertSpaces: true };
    await wait(150);

    let summary = api.getEditorSummary(editor);
    assert.strictEqual(summary?.errorSpanCount, 1);

    editor.options = { tabSize: 2, insertSpaces: true };
    await wait(150);

    summary = api.getEditorSummary(editor);
    assert.strictEqual(summary?.tabSize, 2);
    assert.strictEqual(summary?.errorSpanCount, 0);
    assert.strictEqual(summary?.wholeLineDepths[1], 1);
  });

  test('decorates split editors independently with different tab sizes', async () => {
    const docA = await vscode.workspace.openTextDocument({
      language: 'javascript',
      content: 'function a() {\n    return 1;\n}\n',
    });
    const docB = await vscode.workspace.openTextDocument({
      language: 'javascript',
      content: 'function b() {\n  return 2;\n}\n',
    });

    const editorA = await vscode.window.showTextDocument(docA, vscode.ViewColumn.One);
    editorA.options = { tabSize: 4, insertSpaces: true };
    const editorB = await vscode.window.showTextDocument(docB, vscode.ViewColumn.Two);
    editorB.options = { tabSize: 2, insertSpaces: true };
    await wait(200);

    const summaryA = api.getEditorSummary(editorA);
    const summaryB = api.getEditorSummary(editorB);
    assert.strictEqual(summaryA?.tabSize, 4);
    assert.strictEqual(summaryA?.errorSpanCount, 0);
    assert.strictEqual(summaryB?.tabSize, 2);
    assert.strictEqual(summaryB?.errorSpanCount, 0);
  });

  test('applies configuration changes live and supports toggle command', async () => {
    const doc = await vscode.workspace.openTextDocument({
      language: 'javascript',
      content: 'if (true) {\n    run();\n}\n',
    });
    const editor = await vscode.window.showTextDocument(doc);
    editor.options = { tabSize: 4, insertSpaces: true };
    await wait(150);

    // Live custom colors update (override tests/.vscode/settings.json at Workspace scope)
    await vscode.workspace
      .getConfiguration('indentRainbow')
      .update('colors', ['#112233', '#445566'], vscode.ConfigurationTarget.Workspace);
    await wait(150);
    assert.deepStrictEqual(api.getEffectiveColors(), ['#112233', '#445566']);

    // Toggle off
    await vscode.commands.executeCommand('indentRainbow.toggle');
    assert.strictEqual(api.isEnabled(), false);
    assert.strictEqual(api.getEditorSummary(editor)?.cleared, true);

    // Toggle back on
    await vscode.commands.executeCommand('indentRainbow.toggle');
    assert.strictEqual(api.isEnabled(), true);
    assert.strictEqual(api.getEditorSummary(editor)?.cleared, false);
  });

  test('clears decorations for excluded languages', async () => {
    await vscode.workspace
      .getConfiguration('indentRainbow')
      .update('excludedLanguages', ['plaintext'], vscode.ConfigurationTarget.Workspace);
    await wait(100);

    const doc = await vscode.workspace.openTextDocument({
      language: 'plaintext',
      content: '    indented plain text\n',
    });
    const editor = await vscode.window.showTextDocument(doc);
    await wait(150);
    assert.strictEqual(api.getEditorSummary(editor)?.cleared, true);
  });

  test('switches code lines off whole-line mode when wrappingIndent is none', async () => {
    const doc = await vscode.workspace.openTextDocument({
      language: 'javascript',
      content: 'function wrap() {\n    const longText = "hello world";\n\n    return longText;\n}\n',
    });
    const editor = await vscode.window.showTextDocument(doc);
    editor.options = { tabSize: 4, insertSpaces: true };

    const editorCfg = vscode.workspace.getConfiguration('editor');
    await editorCfg.update('wordWrap', 'on', vscode.ConfigurationTarget.Global);
    await editorCfg.update('wrappingIndent', 'same', vscode.ConfigurationTarget.Global);
    await wait(150);
    assert.strictEqual(api.getEditorSummary(editor)?.usedWholeLineForCode, true);

    await editorCfg.update('wrappingIndent', 'none', vscode.ConfigurationTarget.Global);
    await wait(150);
    const summary = api.getEditorSummary(editor);
    assert.strictEqual(summary?.usedWholeLineForCode, false);
    assert.ok((summary?.indentSpanCount ?? 0) >= 2);
    // Empty line still filled via wholeLineDepths
    assert.strictEqual(summary?.wholeLineDepths[1], 1);
  });
});
