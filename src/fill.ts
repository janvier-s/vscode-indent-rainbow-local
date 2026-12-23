export type FillEmptyLinesMode = 'common' | 'previous' | 'next';

/**
 * Computes the visual column width of leading spaces and tabs on a line,
 * advancing tabs to the next tab stop (matching VS Code / Monaco rendering).
 */
export function leadingIndentColumns(lineText: string, tabSize: number): number {
  const safeTabSize = Math.max(1, Math.floor(tabSize));
  let columns = 0;
  for (let i = 0; i < lineText.length; i++) {
    const ch = lineText.charCodeAt(i);
    if (ch === 32 /* ' ' */) {
      columns += 1;
    } else if (ch === 9 /* '\t' */) {
      const remainder = columns % safeTabSize;
      columns += remainder === 0 ? safeTabSize : safeTabSize - remainder;
    } else {
      break;
    }
  }
  return columns;
}

/**
 * Returns true if the line contains only spaces and tabs (or is completely empty).
 */
export function isWhitespaceOnly(lineText: string): boolean {
  for (let i = 0; i < lineText.length; i++) {
    const ch = lineText.charCodeAt(i);
    if (ch !== 32 /* ' ' */ && ch !== 9 /* '\t' */) {
      return false;
    }
  }
  return true;
}

/**
 * Returns the number of complete tab-stop guides to draw on an empty line
 * given the surrounding non-empty lines' visual indent columns.
 */
export function fillEmptyLineDepth(
  previousIndent: number | undefined,
  nextIndent: number | undefined,
  mode: FillEmptyLinesMode,
  tabSize: number
): number {
  const safeTabSize = Math.max(1, Math.floor(tabSize));
  let target: number | undefined;
  if (mode === 'previous') {
    target = previousIndent ?? nextIndent;
  } else if (mode === 'next') {
    target = nextIndent ?? previousIndent;
  } else if (previousIndent === undefined) {
    target = nextIndent;
  } else if (nextIndent === undefined) {
    target = previousIndent;
  } else {
    target = Math.min(previousIndent, nextIndent);
  }

  if (target === undefined || target < safeTabSize) {
    return 0;
  }

  return Math.floor(target / safeTabSize);
}

/**
 * Returns the visual column offsets for empty-line indent guides.
 */
export function fillEmptyLineColumns(
  previousIndent: number | undefined,
  nextIndent: number | undefined,
  mode: FillEmptyLinesMode,
  tabSize: number
): number[] {
  const safeTabSize = Math.max(1, Math.floor(tabSize));
  const depth = fillEmptyLineDepth(previousIndent, nextIndent, mode, safeTabSize);
  const columns: number[] = [];
  for (let i = 0; i < depth; i++) {
    columns.push(i * safeTabSize);
  }
  return columns;
}
