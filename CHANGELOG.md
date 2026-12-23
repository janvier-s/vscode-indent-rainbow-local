# Changelog

All notable changes to **Indent Rainbow Plus** are documented in this file.

## [1.0.0] - 2026-12-23

Initial public release of **Indent Rainbow Plus**, a modernized fork of [oderwat/vscode-indent-rainbow](https://github.com/oderwat/vscode-indent-rainbow).

### Added
- **Seamless empty-line continuation**: draws full multi-level vertical indent guides across empty and whitespace-only lines using `indentRainbow.fillEmptyLines` (default `true`) and `indentRainbow.fillEmptyLinesMode` (`common`, `previous`, or `next`).
- **Word-wrap continuation**: continues indentation guides seamlessly across soft-wrapped continuation lines (`indentRainbow.fillWrappedLines`, default `true`), automatically respecting `editor.wrappingIndent` and `editor.letterSpacing`.
- **Light-mode error and tab-mix lines**: draws misaligned indentation and mixed tab/space indicators as crisp colored lines instead of filled blocks in `light` mode.
- **Theme-aware default colors**: automatically adapts built-in palettes to Dark, Light, High Contrast Dark, and High Contrast Light themes when `indentRainbow.colors` is left empty.
- **Live configuration reload**: changing any `indentRainbow.*` setting, theme, tab size, or word-wrap option updates all visible editors immediately without reloading the VS Code window.
- **Split-editor support**: decorates all visible text editors independently, including editors with different tab sizes.
- **Toggle command**: `Indent Rainbow Plus: Toggle` (`indentRainbow.toggle`) and `indentRainbow.enabled` setting.

### Fixed
- Fixed empty-line guides collapsing to column 0 on truly empty lines.
- Fixed tab-stop column math when spaces precede a tab (`"  \t"` advances to the next tab stop rather than adding `tabSize`).
- Fixed whitespace-only lines breaking surrounding empty-line runs or triggering spurious error indicators when `fillEmptyLines` is enabled.
- Fixed error and tab-mix decorations remaining visible when switching to an excluded language.
- Fixed disposable leaks on decoration types and configuration listeners.
- Switched to line-by-line document scanning to avoid full-document regex scans and `positionAt()` lookups on every edit.
