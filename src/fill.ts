export type FillEmptyLinesMode = 'common' | 'previous' | 'next';

export function leadingIndentColumns(lineText: string, tabSize: number): number {
  let columns = 0;
  for (const character of lineText) {
    if (character === ' ') {
      columns += 1;
    } else if (character === '\t') {
      columns += tabSize;
    } else {
      break;
    }
  }
  return columns;
}

export function fillEmptyLineColumns(
  previousIndent: number | undefined,
  nextIndent: number | undefined,
  mode: FillEmptyLinesMode,
  tabSize: number
): number[] {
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

  if (target === undefined) {
    return [];
  }

  const columns: number[] = [];
  for (let column = 0; column + tabSize <= target; column += tabSize) {
    columns.push(column);
  }
  return columns;
}
