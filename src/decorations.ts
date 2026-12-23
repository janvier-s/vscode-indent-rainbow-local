import * as vscode from 'vscode';
import { AnalysisResult } from './analyzer';
import { ExtensionConfig } from './config';
import { buildWholeLineBackgroundCss } from './gradient';

function createRangeDecorationType(
  color: string,
  config: ExtensionConfig
): vscode.TextEditorDecorationType {
  if (config.indicatorStyle === 'classic') {
    return vscode.window.createTextEditorDecorationType({
      backgroundColor: color,
    });
  }
  return vscode.window.createTextEditorDecorationType({
    borderStyle: 'solid',
    borderColor: color,
    borderWidth: `0 0 0 ${config.lightIndicatorStyleLineWidth}px`,
  });
}

export class DecorationRegistry implements vscode.Disposable {
  private config: ExtensionConfig;
  private rangeTypes: vscode.TextEditorDecorationType[] = [];
  private errorType: vscode.TextEditorDecorationType | null = null;
  private tabmixType: vscode.TextEditorDecorationType | null = null;
  private wholeLineTypes = new Map<string, vscode.TextEditorDecorationType>();
  private appliedWholeLineKeys = new WeakMap<vscode.TextEditor, Set<string>>();

  constructor(config: ExtensionConfig) {
    this.config = config;
    this.buildBaseTypes();
  }

  private buildBaseTypes(): void {
    this.rangeTypes = this.config.colors.map((color) =>
      createRangeDecorationType(color, this.config)
    );
    this.errorType = this.config.errorColor
      ? createRangeDecorationType(this.config.errorColor, this.config)
      : null;
    this.tabmixType = this.config.tabmixColor
      ? createRangeDecorationType(this.config.tabmixColor, this.config)
      : null;
  }

  private getOrCreateWholeLineType(
    tabSize: number,
    letterSpacing: number,
    depth: number,
    withErrorTail: boolean
  ): { key: string; type: vscode.TextEditorDecorationType } {
    const key = `${tabSize}:${letterSpacing}:${depth}:${withErrorTail ? 'e' : 'n'}`;
    let type = this.wholeLineTypes.get(key);
    if (!type) {
      const backgroundColor = buildWholeLineBackgroundCss({
        depth,
        tabSize,
        colors: this.config.colors,
        indicatorStyle: this.config.indicatorStyle,
        lineWidth: this.config.lightIndicatorStyleLineWidth,
        letterSpacing,
        errorTailColor: withErrorTail ? this.config.errorColor : undefined,
      });
      type = vscode.window.createTextEditorDecorationType({
        isWholeLine: true,
        backgroundColor,
      });
      this.wholeLineTypes.set(key, type);
    }
    return { key, type };
  }

  public rebuild(config: ExtensionConfig): void {
    this.disposeTypes();
    this.config = config;
    this.appliedWholeLineKeys = new WeakMap();
    this.buildBaseTypes();
  }

  public apply(
    editor: vscode.TextEditor,
    result: AnalysisResult,
    tabSize: number,
    letterSpacing: number
  ): void {
    const prevKeys = this.appliedWholeLineKeys.get(editor) ?? new Set<string>();
    const nextKeys = new Set<string>();

    for (const [depth, lines] of result.wholeLineDepths) {
      if (lines.length === 0) {
        continue;
      }
      const { key, type } = this.getOrCreateWholeLineType(tabSize, letterSpacing, depth, false);
      nextKeys.add(key);
      const ranges = lines.map((line) => new vscode.Range(line, 0, line, 0));
      editor.setDecorations(type, ranges);
    }

    for (const [depth, lines] of result.wholeLineErrorDepths) {
      if (lines.length === 0) {
        continue;
      }
      const { key, type } = this.getOrCreateWholeLineType(tabSize, letterSpacing, depth, true);
      nextKeys.add(key);
      const ranges = lines.map((line) => new vscode.Range(line, 0, line, 0));
      editor.setDecorations(type, ranges);
    }

    for (const staleKey of prevKeys) {
      if (!nextKeys.has(staleKey)) {
        const staleType = this.wholeLineTypes.get(staleKey);
        if (staleType) {
          editor.setDecorations(staleType, []);
        }
      }
    }
    this.appliedWholeLineKeys.set(editor, nextKeys);

    this.rangeTypes.forEach((type, index) => {
      const spans = result.indentSpans[index] ?? [];
      editor.setDecorations(
        type,
        spans.map((s) => new vscode.Range(s.line, s.startChar, s.line, s.endChar))
      );
    });

    if (this.errorType) {
      editor.setDecorations(
        this.errorType,
        result.errorSpans.map((s) => new vscode.Range(s.line, s.startChar, s.line, s.endChar))
      );
    }

    if (this.tabmixType) {
      editor.setDecorations(
        this.tabmixType,
        result.tabmixSpans.map((s) => new vscode.Range(s.line, s.startChar, s.line, s.endChar))
      );
    }
  }

  public clear(editor: vscode.TextEditor): void {
    const prevKeys = this.appliedWholeLineKeys.get(editor);
    if (prevKeys) {
      for (const key of prevKeys) {
        const type = this.wholeLineTypes.get(key);
        if (type) {
          editor.setDecorations(type, []);
        }
      }
      prevKeys.clear();
    }

    for (const type of this.rangeTypes) {
      editor.setDecorations(type, []);
    }
    if (this.errorType) {
      editor.setDecorations(this.errorType, []);
    }
    if (this.tabmixType) {
      editor.setDecorations(this.tabmixType, []);
    }
  }

  private disposeTypes(): void {
    for (const type of this.rangeTypes) {
      type.dispose();
    }
    this.rangeTypes = [];
    this.errorType?.dispose();
    this.errorType = null;
    this.tabmixType?.dispose();
    this.tabmixType = null;
    for (const type of this.wholeLineTypes.values()) {
      type.dispose();
    }
    this.wholeLineTypes.clear();
  }

  public dispose(): void {
    this.disposeTypes();
  }
}
