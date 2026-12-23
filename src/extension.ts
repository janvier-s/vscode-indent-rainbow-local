import * as vscode from 'vscode';
import { analyzeDocument, AnalysisResult, LineReader } from './analyzer';
import {
  DEFAULT_ERROR_COLOR,
  DEFAULT_TABMIX_COLOR,
  ExtensionConfig,
  parseIgnorePattern,
  parseIgnorePatterns,
  resolveColors,
  shouldDecorateLanguage,
  shouldSkipErrorsForLanguage,
  ThemeTone,
} from './config';
import { DecorationRegistry } from './decorations';
import { FillEmptyLinesMode } from './fill';
import { IndicatorStyle } from './gradient';

export { parseIgnorePattern };

export interface EditorDecorationSummary {
  wholeLineDepths: Record<number, number>;
  indentSpanCount: number;
  errorSpanCount: number;
  tabmixSpanCount: number;
  tabSize: number;
  usedWholeLineForCode: boolean;
  cleared: boolean;
}

export interface ExtensionApi {
  isEnabled(): boolean;
  getEffectiveColors(): readonly string[];
  refreshAll(): void;
  getEditorSummary(editor: vscode.TextEditor): EditorDecorationSummary | undefined;
}

function getThemeTone(theme: vscode.ColorTheme): ThemeTone {
  // ColorThemeKind: Light = 1, Dark = 2, HighContrast = 3, HighContrastLight = 4 (VS Code 1.67+)
  const kind = theme.kind as number;
  if (kind === 1) {
    return 'light';
  }
  if (kind === 3) {
    return 'hc-dark';
  }
  if (kind === 4) {
    return 'hc-light';
  }
  return 'dark';
}

function readConfig(): ExtensionConfig {
  const cfg = vscode.workspace.getConfiguration('indentRainbow');
  const rawIndicatorStyle = cfg.get<string>('indicatorStyle', 'light');
  const indicatorStyle: IndicatorStyle =
    rawIndicatorStyle === 'classic' ? 'classic' : 'light';

  const rawFillMode = cfg.get<string>('fillEmptyLinesMode', 'common');
  const fillEmptyLinesMode: FillEmptyLinesMode =
    rawFillMode === 'previous' || rawFillMode === 'next' ? rawFillMode : 'common';

  const rawLineWidth = cfg.get<number>('lightIndicatorStyleLineWidth', 1);
  const lightIndicatorStyleLineWidth =
    typeof rawLineWidth === 'number' && Number.isFinite(rawLineWidth) && rawLineWidth > 0
      ? rawLineWidth
      : 1;

  const rawDelay = cfg.get<number>('updateDelay', 100);
  const updateDelay =
    typeof rawDelay === 'number' && Number.isFinite(rawDelay) && rawDelay >= 0
      ? rawDelay
      : 100;

  const rawMaxLines = cfg.get<number | null>('maxLinesInFile', null);
  const maxLinesInFile =
    typeof rawMaxLines === 'number' && Number.isFinite(rawMaxLines) && rawMaxLines >= 0
      ? Math.floor(rawMaxLines)
      : null;

  const errorColorRaw = cfg.get<string>('errorColor');
  const errorColor = typeof errorColorRaw === 'string' ? errorColorRaw : DEFAULT_ERROR_COLOR;

  const tabmixColorRaw = cfg.get<string>('tabmixColor');
  const tabmixColor = typeof tabmixColorRaw === 'string' ? tabmixColorRaw : DEFAULT_TABMIX_COLOR;

  const themeTone = getThemeTone(vscode.window.activeColorTheme);
  const { colors, usesDefaultColors } = resolveColors(
    cfg.get<unknown[]>('colors'),
    indicatorStyle,
    themeTone
  );

  return {
    enabled: cfg.get<boolean>('enabled', true),
    includedLanguages: cfg.get<string[]>('includedLanguages', []),
    excludedLanguages: cfg.get<string[]>('excludedLanguages', ['plaintext']),
    ignoreErrorLanguages: cfg.get<string[]>('ignoreErrorLanguages', ['markdown']),
    updateDelay,
    maxLinesInFile,
    errorColor,
    tabmixColor,
    ignoreLinePatterns: parseIgnorePatterns(cfg.get<unknown[]>('ignoreLinePatterns', [])),
    colors,
    usesDefaultColors,
    colorOnWhiteSpaceOnly: cfg.get<boolean>('colorOnWhiteSpaceOnly', false),
    indicatorStyle,
    lightIndicatorStyleLineWidth,
    fillEmptyLines: cfg.get<boolean>('fillEmptyLines', true),
    fillEmptyLinesMode,
    fillWrappedLines: cfg.get<boolean>('fillWrappedLines', true),
  };
}

function getEditorTabSize(editor: vscode.TextEditor): number {
  const raw = editor.options.tabSize;
  return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 4;
}

function createDocumentReader(document: vscode.TextDocument): LineReader {
  return {
    lineCount: document.lineCount,
    lineText: (line: number) => document.lineAt(line).text,
    getFullText: () => document.getText(),
  };
}

function summarizeResult(
  result: AnalysisResult,
  tabSize: number,
  usedWholeLineForCode: boolean
): EditorDecorationSummary {
  const wholeLineDepths: Record<number, number> = {};
  for (const [depth, lines] of result.wholeLineDepths) {
    wholeLineDepths[depth] = lines.length;
  }
  let wholeLineErrorCount = 0;
  for (const lines of result.wholeLineErrorDepths.values()) {
    wholeLineErrorCount += lines.length;
  }
  const indentSpanCount = result.indentSpans.reduce((sum, list) => sum + list.length, 0);
  return {
    wholeLineDepths,
    indentSpanCount,
    errorSpanCount: result.errorSpans.length + wholeLineErrorCount,
    tabmixSpanCount: result.tabmixSpans.length,
    tabSize,
    usedWholeLineForCode,
    cleared: false,
  };
}

export function activate(context: vscode.ExtensionContext): ExtensionApi {
  let config = readConfig();
  let runtimeEnabled = config.enabled;

  const registry = new DecorationRegistry(config);
  const timers = new Map<vscode.TextEditor, ReturnType<typeof setTimeout>>();
  const summaries = new WeakMap<vscode.TextEditor, EditorDecorationSummary>();

  function cancelTimer(editor: vscode.TextEditor): void {
    const existing = timers.get(editor);
    if (existing !== undefined) {
      clearTimeout(existing);
      timers.delete(editor);
    }
  }

  function clearAllTimers(): void {
    for (const timer of timers.values()) {
      clearTimeout(timer);
    }
    timers.clear();
  }

  function clearEditor(editor: vscode.TextEditor): void {
    cancelTimer(editor);
    registry.clear(editor);
    summaries.set(editor, {
      wholeLineDepths: {},
      indentSpanCount: 0,
      errorSpanCount: 0,
      tabmixSpanCount: 0,
      tabSize: getEditorTabSize(editor),
      usedWholeLineForCode: false,
      cleared: true,
    });
  }

  function updateEditorNow(editor: vscode.TextEditor): void {
    cancelTimer(editor);

    if (!runtimeEnabled) {
      clearEditor(editor);
      return;
    }

    const doc = editor.document;
    if (!shouldDecorateLanguage(doc.languageId, config.includedLanguages, config.excludedLanguages)) {
      clearEditor(editor);
      return;
    }

    if (config.maxLinesInFile !== null && doc.lineCount > config.maxLinesInFile) {
      clearEditor(editor);
      return;
    }

    const tabSize = getEditorTabSize(editor);
    const editorCfg = vscode.workspace.getConfiguration('editor', doc.uri);
    const wordWrap = editorCfg.get<string>('wordWrap', 'off');
    const wrappingIndent = editorCfg.get<string>('wrappingIndent', 'same');
    const rawLetterSpacing = editorCfg.get<number>('letterSpacing', 0);
    const letterSpacing =
      typeof rawLetterSpacing === 'number' && Number.isFinite(rawLetterSpacing)
        ? rawLetterSpacing
        : 0;

    const useWholeLineForCode =
      config.fillWrappedLines && !(wordWrap !== 'off' && wrappingIndent === 'none');

    const skipAllErrors = shouldSkipErrorsForLanguage(doc.languageId, config.ignoreErrorLanguages);

    const result = analyzeDocument(createDocumentReader(doc), {
      tabSize,
      colorCount: config.colors.length,
      indicatorStyle: config.indicatorStyle,
      colorOnWhiteSpaceOnly: config.colorOnWhiteSpaceOnly,
      skipAllErrors,
      hasErrorColor: config.errorColor.length > 0,
      hasTabmixColor: config.tabmixColor.length > 0,
      ignoreLinePatterns: config.ignoreLinePatterns,
      fillEmptyLines: config.fillEmptyLines,
      fillEmptyLinesMode: config.fillEmptyLinesMode,
      useWholeLineForCode,
    });

    registry.apply(editor, result, tabSize, letterSpacing);
    summaries.set(editor, summarizeResult(result, tabSize, useWholeLineForCode));
  }

  function scheduleEditorUpdate(editor: vscode.TextEditor): void {
    cancelTimer(editor);
    if (config.updateDelay === 0) {
      updateEditorNow(editor);
      return;
    }
    const timer = setTimeout(() => {
      timers.delete(editor);
      // Verify editor is still visible before applying decorations.
      if (vscode.window.visibleTextEditors.includes(editor)) {
        updateEditorNow(editor);
      }
    }, config.updateDelay);
    timers.set(editor, timer);
  }

  function refreshAllVisibleEditors(immediate = false): void {
    for (const editor of vscode.window.visibleTextEditors) {
      if (immediate) {
        updateEditorNow(editor);
      } else {
        scheduleEditorUpdate(editor);
      }
    }
  }

  function reloadConfigAndRefresh(syncEnabled: boolean): void {
    clearAllTimers();
    config = readConfig();
    if (syncEnabled) {
      runtimeEnabled = config.enabled;
    }
    registry.rebuild(config);
    refreshAllVisibleEditors(true);
  }

  // Initial pass for all already-open visible editors.
  refreshAllVisibleEditors(true);

  context.subscriptions.push(
    registry,
    { dispose: clearAllTimers },

    vscode.commands.registerCommand('indentRainbow.toggle', () => {
      runtimeEnabled = !runtimeEnabled;
      refreshAllVisibleEditors(true);
      vscode.window.setStatusBarMessage(
        `Indent Rainbow Plus: ${runtimeEnabled ? 'Enabled' : 'Disabled'}`,
        2500
      );
    }),

    vscode.window.onDidChangeVisibleTextEditors((editors) => {
      // Cancel pending timers for editors that are no longer visible.
      const visibleSet = new Set(editors);
      for (const editor of timers.keys()) {
        if (!visibleSet.has(editor)) {
          cancelTimer(editor);
        }
      }
      for (const editor of editors) {
        updateEditorNow(editor);
      }
    }),

    vscode.window.onDidChangeActiveTextEditor((editor) => {
      if (editor) {
        updateEditorNow(editor);
      }
    }),

    vscode.window.onDidChangeTextEditorOptions((event) => {
      updateEditorNow(event.textEditor);
    }),

    vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.contentChanges.length === 0) {
        return;
      }
      for (const editor of vscode.window.visibleTextEditors) {
        if (editor.document === event.document) {
          scheduleEditorUpdate(editor);
        }
      }
    }),

    vscode.window.onDidChangeActiveColorTheme(() => {
      if (config.usesDefaultColors) {
        reloadConfigAndRefresh(false);
      }
    }),

    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('indentRainbow')) {
        reloadConfigAndRefresh(event.affectsConfiguration('indentRainbow.enabled'));
      } else if (
        event.affectsConfiguration('editor.wordWrap') ||
        event.affectsConfiguration('editor.wrappingIndent') ||
        event.affectsConfiguration('editor.letterSpacing')
      ) {
        reloadConfigAndRefresh(false);
      }
    })
  );

  return {
    isEnabled: () => runtimeEnabled,
    getEffectiveColors: () => config.colors,
    refreshAll: () => refreshAllVisibleEditors(true),
    getEditorSummary: (editor: vscode.TextEditor) => summaries.get(editor),
  };
}
