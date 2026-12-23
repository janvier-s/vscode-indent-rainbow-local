export type IndicatorStyle = 'classic' | 'light';

export interface WholeLineGradientOptions {
  depth: number;
  tabSize: number;
  colors: readonly string[];
  indicatorStyle: IndicatorStyle;
  lineWidth: number;
  letterSpacing: number;
  /** Optional light-mode error line drawn at column `depth * tabSize`. */
  errorTailColor?: string;
}

function formatPx(px: number): string {
  // Avoid floating-point noise like 1.2000000000000002px
  const rounded = Math.round(px * 1000) / 1000;
  return `${rounded}px`;
}

function columnPosition(col: number, letterSpacing: number): string {
  if (col === 0) {
    return '0';
  }
  if (letterSpacing === 0) {
    return `${col}ch`;
  }
  const extraPx = col * letterSpacing;
  return extraPx >= 0
    ? `calc(${col}ch + ${formatPx(extraPx)})`
    : `calc(${col}ch - ${formatPx(Math.abs(extraPx))})`;
}

function columnPlusPx(col: number, widthPx: number, letterSpacing: number): string {
  if (col === 0) {
    return formatPx(widthPx);
  }
  const totalPx = col * letterSpacing + widthPx;
  if (Math.abs(totalPx) < 0.0005) {
    return `${col}ch`;
  }
  return totalPx > 0
    ? `calc(${col}ch + ${formatPx(totalPx)})`
    : `calc(${col}ch - ${formatPx(Math.abs(totalPx))})`;
}

/**
 * Builds the CSS linear-gradient value for a whole-line indentation overlay.
 * Because VS Code renders `isWholeLine: true` decorations in `.view-overlays`
 * (which inherits editor font metrics) on every visual line — including empty
 * lines and soft-wrapped continuation lines — this renders gap-free guides
 * without moving the cursor or relying on physical whitespace characters.
 */
export function buildWholeLineGradient(options: WholeLineGradientOptions): string {
  const { depth, tabSize, colors, indicatorStyle, lineWidth, letterSpacing, errorTailColor } = options;
  const hasErrorTail = indicatorStyle === 'light' && Boolean(errorTailColor);
  if ((depth <= 0 && !hasErrorTail) || tabSize <= 0 || (depth > 0 && colors.length === 0)) {
    return '';
  }

  const stops: string[] = [];

  if (indicatorStyle === 'light') {
    const safeWidth = Math.max(0.5, lineWidth);
    const totalStops = depth + (hasErrorTail ? 1 : 0);
    for (let i = 0; i < totalStops; i++) {
      const color = i === depth && errorTailColor ? errorTailColor : colors[i % colors.length];
      const col = i * tabSize;
      const start = columnPosition(col, letterSpacing);
      const end = columnPlusPx(col, safeWidth, letterSpacing);
      if (i === 0) {
        stops.push(`${color} ${start}`, `${color} ${end}`, `transparent ${end}`);
      } else {
        stops.push(`transparent ${start}`, `${color} ${start}`, `${color} ${end}`, `transparent ${end}`);
      }
    }
  } else {
    for (let i = 0; i < depth; i++) {
      const color = colors[i % colors.length];
      const start = columnPosition(i * tabSize, letterSpacing);
      const end = columnPosition((i + 1) * tabSize, letterSpacing);
      stops.push(`${color} ${start}`, `${color} ${end}`);
    }
    stops.push(`transparent ${columnPosition(depth * tabSize, letterSpacing)}`);
  }

  return `linear-gradient(to right, ${stops.join(', ')})`;
}

/**
 * Builds the `backgroundColor` property value passed to `createTextEditorDecorationType`
 * for a whole-line overlay. VS Code emits `background-color:{value};`.
 */
export function buildWholeLineBackgroundCss(options: WholeLineGradientOptions): string {
  const gradient = buildWholeLineGradient(options);
  if (!gradient) {
    return 'transparent';
  }
  return `transparent; background-image: ${gradient}; background-repeat: no-repeat`;
}
