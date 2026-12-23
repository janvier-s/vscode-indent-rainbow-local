import {
  fillEmptyLineDepth,
  FillEmptyLinesMode,
  isWhitespaceOnly,
  leadingIndentColumns,
} from './fill';
import { IndicatorStyle } from './gradient';

export interface LineReader {
  readonly lineCount: number;
  lineText(line: number): string;
  getFullText?: () => string;
}

export interface CharSpan {
  line: number;
  startChar: number;
  endChar: number;
}

export interface AnalyzeOptions {
  tabSize: number;
  colorCount: number;
  indicatorStyle: IndicatorStyle;
  colorOnWhiteSpaceOnly: boolean;
  skipAllErrors: boolean;
  hasErrorColor: boolean;
  hasTabmixColor: boolean;
  ignoreLinePatterns: readonly RegExp[];
  fillEmptyLines: boolean;
  fillEmptyLinesMode: FillEmptyLinesMode;
  /**
   * When true, valid indented code lines are emitted via `wholeLineDepths`
   * (so CSS linear-gradient overlays also cover soft-wrapped continuation lines).
   * When false (e.g. `editor.wrappingIndent === 'none'` or `fillWrappedLines === false`),
   * code lines are emitted via per-character `indentSpans`.
   */
  useWholeLineForCode: boolean;
}

export interface AnalysisResult {
  /** Map of indent depth (>= 1) to 0-based line numbers rendered with whole-line gradients. */
  wholeLineDepths: Map<number, number[]>;
  /**
   * Map of complete valid indent depth (>= 0) to 0-based line numbers rendered with a
   * whole-line gradient that ends with a light-mode error line at `depth * tabSize`.
   */
  wholeLineErrorDepths: Map<number, number[]>;
  /** Per-color-index character spans (used when range-based rendering is needed). */
  indentSpans: CharSpan[][];
  /** Error indicator character spans. */
  errorSpans: CharSpan[];
  /** Tab/space mix indicator character spans. */
  tabmixSpans: CharSpan[];
}

export const MAX_WHOLE_LINE_DEPTH = 64;

function isPotentiallyMultilinePattern(pattern: RegExp): boolean {
  const src = pattern.source;
  return (
    pattern.flags.includes('s') ||
    src.includes('\\n') ||
    src.includes('\\r') ||
    src.includes('[^') ||
    src.includes('[\\s\\S]')
  );
}

function collectIgnoredLines(
  reader: LineReader,
  patterns: readonly RegExp[]
): Set<number> {
  const ignored = new Set<number>();
  if (patterns.length === 0 || reader.lineCount === 0) {
    return ignored;
  }

  const singleLinePatterns: RegExp[] = [];
  const multiLinePatterns: RegExp[] = [];
  for (const pattern of patterns) {
    if (isPotentiallyMultilinePattern(pattern)) {
      multiLinePatterns.push(pattern);
    } else {
      singleLinePatterns.push(pattern);
    }
  }

  if (singleLinePatterns.length > 0) {
    for (let line = 0; line < reader.lineCount; line++) {
      const text = reader.lineText(line);
      if (text.length === 0) {
        continue;
      }
      for (const pattern of singleLinePatterns) {
        pattern.lastIndex = 0;
        if (pattern.test(text)) {
          ignored.add(line);
          break;
        }
      }
    }
  }

  if (multiLinePatterns.length > 0) {
    const fullText = reader.getFullText
      ? reader.getFullText()
      : Array.from({ length: reader.lineCount }, (_, i) => reader.lineText(i)).join('\n');

    // Build line-start offset table once for O(log N) offset -> line mapping.
    const lineStarts: number[] = [0];
    for (let i = 0; i < fullText.length; i++) {
      if (fullText.charCodeAt(i) === 10 /* '\n' */) {
        lineStarts.push(i + 1);
      }
    }

    const offsetToLine = (offset: number): number => {
      let lo = 0;
      let hi = lineStarts.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >>> 1;
        if (lineStarts[mid] <= offset) {
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      return Math.max(0, hi);
    };

    for (const pattern of multiLinePatterns) {
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(fullText)) !== null) {
        if (match[0].length === 0) {
          pattern.lastIndex++;
          if (pattern.lastIndex > fullText.length) {
            break;
          }
          continue;
        }
        const startLine = offsetToLine(match.index);
        const endLine = offsetToLine(match.index + match[0].length - 1);
        for (let line = startLine; line <= endLine; line++) {
          ignored.add(line);
        }
      }
    }
  }

  return ignored;
}

function addWholeLineDepth(map: Map<number, number[]>, depth: number, line: number): void {
  const clamped = Math.min(depth, MAX_WHOLE_LINE_DEPTH);
  let lines = map.get(clamped);
  if (!lines) {
    lines = [];
    map.set(clamped, lines);
  }
  lines.push(line);
}

/**
 * Inspects leading whitespace on a single line.
 */
function scanLeadingWhitespace(lineText: string, tabSize: number): {
  length: number;
  columns: number;
  hasSpace: boolean;
  hasTab: boolean;
} {
  let length = 0;
  let columns = 0;
  let hasSpace = false;
  let hasTab = false;

  for (let i = 0; i < lineText.length; i++) {
    const ch = lineText.charCodeAt(i);
    if (ch === 32 /* ' ' */) {
      hasSpace = true;
      columns += 1;
      length += 1;
    } else if (ch === 9 /* '\t' */) {
      hasTab = true;
      const rem = columns % tabSize;
      columns += rem === 0 ? tabSize : tabSize - rem;
      length += 1;
    } else {
      break;
    }
  }

  return { length, columns, hasSpace, hasTab };
}

/**
 * Walks leading whitespace character chunks (one chunk per visual tab stop)
 * and appends range decorations for indent, tabmix, or light-mode error tail.
 */
function emitRangeDecorationsForLine(
  line: number,
  lineText: string,
  wsLen: number,
  tabSize: number,
  isError: boolean,
  isTabMix: boolean,
  options: AnalyzeOptions,
  indentSpans: CharSpan[][],
  errorSpans: CharSpan[],
  tabmixSpans: CharSpan[]
): void {
  const { indicatorStyle, colorOnWhiteSpaceOnly, colorCount, hasErrorColor } = options;

  let charIdx = 0;
  let stepIdx = 0;
  let col = 0;

  while (charIdx < wsLen) {
    const startChar = charIdx;
    const targetCol = (stepIdx + 1) * tabSize;

    while (charIdx < wsLen && col < targetCol) {
      const ch = lineText.charCodeAt(charIdx);
      if (ch === 9 /* '\t' */) {
        const rem = col % tabSize;
        col += rem === 0 ? tabSize : tabSize - rem;
      } else {
        col += 1;
      }
      charIdx++;
    }

    let endChar = charIdx;
    const isPartialTail = col < targetCol;

    // Preserve classic behavior: when error is ignored and colorOnWhiteSpaceOnly is false,
    // extend the partial final block to fill the tab stop width (up to line end).
    if (
      isPartialTail &&
      !isError &&
      !colorOnWhiteSpaceOnly &&
      indicatorStyle === 'classic'
    ) {
      const missingCols = targetCol - col;
      endChar = Math.min(lineText.length, charIdx + missingCols);
    }

    const span: CharSpan = { line, startChar, endChar };

    if (isError && indicatorStyle === 'light' && isPartialTail && hasErrorColor) {
      errorSpans.push(span);
    } else if (isTabMix) {
      tabmixSpans.push(span);
    } else if (colorCount > 0) {
      indentSpans[stepIdx % colorCount].push(span);
    }

    stepIdx++;
  }
}

export function analyzeDocument(reader: LineReader, options: AnalyzeOptions): AnalysisResult {
  const safeTabSize = Math.max(1, Math.floor(options.tabSize));
  const wholeLineDepths = new Map<number, number[]>();
  const wholeLineErrorDepths = new Map<number, number[]>();
  const indentSpans: CharSpan[][] = Array.from({ length: options.colorCount }, () => []);
  const errorSpans: CharSpan[] = [];
  const tabmixSpans: CharSpan[] = [];

  const lineCount = reader.lineCount;
  if (lineCount === 0 || options.colorCount === 0) {
    return { wholeLineDepths, wholeLineErrorDepths, indentSpans, errorSpans, tabmixSpans };
  }

  const ignoredLines = options.skipAllErrors
    ? new Set<number>()
    : collectIgnoredLines(reader, options.ignoreLinePatterns);

  const shouldFillEmpty = options.fillEmptyLines && options.indicatorStyle === 'light';
  // Track non-empty line visual indents for empty-line continuation.
  const nonEmptyIndents: (number | undefined)[] | undefined = shouldFillEmpty
    ? new Array(lineCount)
    : undefined;

  for (let line = 0; line < lineCount; line++) {
    const lineText = reader.lineText(line);
    const wsOnly = isWhitespaceOnly(lineText);

    if (shouldFillEmpty && wsOnly) {
      // Deferred to empty-line fill pass below so whitespace-only lines seamlessly
      // continue surrounding blocks without causing spurious error markers.
      continue;
    }

    const ws = scanLeadingWhitespace(lineText, safeTabSize);
    if (nonEmptyIndents) {
      nonEmptyIndents[line] = ws.columns;
    }

    if (ws.length === 0) {
      continue;
    }

    const skip = options.skipAllErrors || ignoredLines.has(line);
    const isTabMix = !skip && options.hasTabmixColor && ws.hasSpace && ws.hasTab;
    const isError = !skip && options.hasErrorColor && ws.columns % safeTabSize !== 0;

    // Classic mode error: highlight the entire leading whitespace in errorColor.
    if (isError && options.indicatorStyle === 'classic') {
      errorSpans.push({ line, startChar: 0, endChar: ws.length });
      continue;
    }

    // Tabmix lines always use range decorations so every mixed chunk is highlighted.
    if (isTabMix) {
      emitRangeDecorationsForLine(
        line,
        lineText,
        ws.length,
        safeTabSize,
        isError,
        true,
        options,
        indentSpans,
        errorSpans,
        tabmixSpans
      );
      continue;
    }

    // Light-mode error line: render valid full stops + error line together in one
    // whole-line gradient when enabled so wrapped lines keep both valid and error guides.
    if (isError && options.indicatorStyle === 'light') {
      const completeStops = Math.floor(ws.columns / safeTabSize);
      if (options.useWholeLineForCode && completeStops <= MAX_WHOLE_LINE_DEPTH) {
        addWholeLineDepth(wholeLineErrorDepths, completeStops, line);
      } else {
        emitRangeDecorationsForLine(
          line,
          lineText,
          ws.length,
          safeTabSize,
          true,
          false,
          options,
          indentSpans,
          errorSpans,
          tabmixSpans
        );
      }
      continue;
    }

    // Valid (or error-ignored) non-tabmix line.
    const isMultiple = ws.columns % safeTabSize === 0;
    const depth = isMultiple
      ? ws.columns / safeTabSize
      : Math.ceil(ws.columns / safeTabSize);

    // Use whole-line gradient when enabled, within max depth, AND either:
    // - exact multiple of tabSize (works for both light and classic modes), OR
    // - light mode with ignored error (vertical line position is exact at each stop).
    // In classic mode with non-multiple ignored indent, fall back to range decorations
    // so `colorOnWhiteSpaceOnly` works accurately on partial trailing chunks.
    const canUseWholeLine =
      options.useWholeLineForCode &&
      depth <= MAX_WHOLE_LINE_DEPTH &&
      (isMultiple || options.indicatorStyle === 'light');

    if (canUseWholeLine) {
      addWholeLineDepth(wholeLineDepths, depth, line);
    } else {
      emitRangeDecorationsForLine(
        line,
        lineText,
        ws.length,
        safeTabSize,
        false,
        false,
        options,
        indentSpans,
        errorSpans,
        tabmixSpans
      );
    }
  }

  // Empty-line continuation pass (light mode).
  if (nonEmptyIndents) {
    let line = 0;
    while (line < lineCount) {
      if (nonEmptyIndents[line] !== undefined) {
        line++;
        continue;
      }

      const firstEmpty = line;
      while (line < lineCount && nonEmptyIndents[line] === undefined) {
        line++;
      }

      const previousIndent = firstEmpty > 0 ? nonEmptyIndents[firstEmpty - 1] : undefined;
      const nextIndent = line < lineCount ? nonEmptyIndents[line] : undefined;
      const depth = fillEmptyLineDepth(
        previousIndent,
        nextIndent,
        options.fillEmptyLinesMode,
        safeTabSize
      );

      if (depth > 0) {
        for (let emptyLine = firstEmpty; emptyLine < line; emptyLine++) {
          addWholeLineDepth(wholeLineDepths, depth, emptyLine);
        }
      } else if (previousIndent === undefined && nextIndent === undefined) {
        // File has only whitespace-only lines (e.g. user pressed Tab in a blank file):
        // fall back to each line's own whitespace columns.
        for (let emptyLine = firstEmpty; emptyLine < line; emptyLine++) {
          const ownCols = leadingIndentColumns(reader.lineText(emptyLine), safeTabSize);
          const ownDepth = Math.floor(ownCols / safeTabSize);
          if (ownDepth > 0) {
            addWholeLineDepth(wholeLineDepths, ownDepth, emptyLine);
          }
        }
      }
    }
  }

  return { wholeLineDepths, wholeLineErrorDepths, indentSpans, errorSpans, tabmixSpans };
}
