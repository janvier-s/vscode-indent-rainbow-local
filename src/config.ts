import { FillEmptyLinesMode } from './fill';
import { IndicatorStyle } from './gradient';

export type ThemeTone = 'dark' | 'light' | 'hc-dark' | 'hc-light';

export interface ExtensionConfig {
  enabled: boolean;
  includedLanguages: readonly string[];
  excludedLanguages: readonly string[];
  ignoreErrorLanguages: readonly string[];
  updateDelay: number;
  maxLinesInFile: number | null;
  errorColor: string;
  tabmixColor: string;
  ignoreLinePatterns: readonly RegExp[];
  colors: readonly string[];
  usesDefaultColors: boolean;
  colorOnWhiteSpaceOnly: boolean;
  indicatorStyle: IndicatorStyle;
  lightIndicatorStyleLineWidth: number;
  fillEmptyLines: boolean;
  fillEmptyLinesMode: FillEmptyLinesMode;
  fillWrappedLines: boolean;
}

export const DEFAULT_COLORS: Record<IndicatorStyle, Record<ThemeTone, readonly string[]>> = {
  light: {
    dark: [
      'rgba(255,255,64,0.35)',
      'rgba(127,255,127,0.35)',
      'rgba(255,127,255,0.35)',
      'rgba(79,236,236,0.35)',
    ],
    light: [
      'rgba(196,146,0,0.45)',
      'rgba(38,166,91,0.45)',
      'rgba(186,85,211,0.45)',
      'rgba(0,151,178,0.45)',
    ],
    'hc-dark': [
      'rgba(255,255,64,0.6)',
      'rgba(127,255,127,0.6)',
      'rgba(255,127,255,0.6)',
      'rgba(79,236,236,0.6)',
    ],
    'hc-light': [
      'rgba(168,120,0,0.7)',
      'rgba(20,130,68,0.7)',
      'rgba(150,45,180,0.7)',
      'rgba(0,120,148,0.7)',
    ],
  },
  classic: {
    dark: [
      'rgba(255,255,64,0.07)',
      'rgba(127,255,127,0.07)',
      'rgba(255,127,255,0.07)',
      'rgba(79,236,236,0.07)',
    ],
    light: [
      'rgba(235,195,0,0.14)',
      'rgba(46,184,92,0.12)',
      'rgba(196,77,214,0.11)',
      'rgba(20,168,196,0.12)',
    ],
    'hc-dark': [
      'rgba(255,255,64,0.15)',
      'rgba(127,255,127,0.15)',
      'rgba(255,127,255,0.15)',
      'rgba(79,236,236,0.15)',
    ],
    'hc-light': [
      'rgba(215,170,0,0.22)',
      'rgba(36,158,76,0.18)',
      'rgba(175,60,195,0.17)',
      'rgba(10,140,170,0.18)',
    ],
  },
};

export const DEFAULT_ERROR_COLOR = 'rgba(128,32,32,0.6)';
export const DEFAULT_TABMIX_COLOR = 'rgba(128,32,96,0.6)';

/**
 * Always adds the `g` flag so `exec()` loops terminate (#210).
 */
export function parseIgnorePattern(ignorePattern: string): RegExp {
  const regParts = ignorePattern.match(/^\/(.*?)\/([gimsuy]*)$/);
  if (regParts) {
    const flags = regParts[2].includes('g') ? regParts[2] : regParts[2] + 'g';
    return new RegExp(regParts[1], flags);
  }
  return new RegExp(ignorePattern, 'g');
}

export function parseIgnorePatterns(rawPatterns: readonly unknown[]): RegExp[] {
  const result: RegExp[] = [];
  for (const item of rawPatterns) {
    if (typeof item !== 'string' || item.length === 0) {
      continue;
    }
    try {
      result.push(parseIgnorePattern(item));
    } catch {
      // Ignore invalid user-supplied regex rather than breaking decoration updates.
    }
  }
  return result;
}

/**
 * Resolves the effective palette: user-configured colors if non-empty,
 * otherwise built-in theme-aware defaults matching the indicator style and theme tone.
 */
export function resolveColors(
  configuredColors: readonly unknown[] | undefined,
  indicatorStyle: IndicatorStyle,
  themeTone: ThemeTone
): { colors: readonly string[]; usesDefaultColors: boolean } {
  if (Array.isArray(configuredColors)) {
    const valid = configuredColors.filter((c): c is string => typeof c === 'string' && c.trim().length > 0);
    if (valid.length > 0) {
      return { colors: valid, usesDefaultColors: false };
    }
  }
  return {
    colors: DEFAULT_COLORS[indicatorStyle][themeTone],
    usesDefaultColors: true,
  };
}

export function shouldDecorateLanguage(
  languageId: string,
  includedLanguages: readonly string[],
  excludedLanguages: readonly string[]
): boolean {
  if (includedLanguages.length > 0 && !includedLanguages.includes(languageId)) {
    return false;
  }
  if (excludedLanguages.length > 0 && excludedLanguages.includes(languageId)) {
    return false;
  }
  return true;
}

export function shouldSkipErrorsForLanguage(
  languageId: string,
  ignoreErrorLanguages: readonly string[]
): boolean {
  if (ignoreErrorLanguages.length === 0) {
    return false;
  }
  return ignoreErrorLanguages.includes('*') || ignoreErrorLanguages.includes(languageId);
}
