# Indent Rainbow Plus

Colorful indentation guides for Visual Studio Code (desktop and web) that stay continuous across **empty lines** and **soft-wrapped lines**, adapt automatically to **light and dark themes**, and update **live** without reloading your window.

Drop-in compatible with `indentRainbow.*` settings from the original [indent-rainbow](https://github.com/oderwat/vscode-indent-rainbow).

![Indent Rainbow Plus showing gap-free rainbow indentation guides across empty and word-wrapped lines](assets/example.png)

## Highlights

- **Gap-free empty lines**: continues vertical rainbow guides across blank and whitespace-only lines (`common`, `previous`, or `next` mode).
- **Gap-free word wrap**: keeps indentation guides aligned across soft-wrapped continuation lines (respecting `editor.wrappingIndent` and `editor.letterSpacing`).
- **Crisp light mode by default**: thin colored guide lines for normal indents, indentation errors, and tab/space mixes, or switch back to `classic` full-tab blocks at any time.
- **Theme-aware defaults**: ships readable built-in palettes for Dark, Light, High Contrast Dark, and High Contrast Light themes when `indentRainbow.colors` is empty.
- **Instant live updates**: change colors, style, line width, tab size, or theme and see updates immediately across all split editors, with no window reload required.
- **Quick toggle**: run **Indent Rainbow Plus: Toggle** from the Command Palette whenever you want to pause decorations.
- **Desktop & Web**: bundled cleanly with esbuild for both VS Code Desktop and VS Code Web (`vscode.dev` / `github.dev`).

## Recommended setup

In `light` mode, hiding VS Code's built-in indent guides avoids drawing two lines on top of each other:

```json
{
  "editor.guides.indentation": false
}
```

## Configuration

All settings keep the `indentRainbow.*` prefix so existing configurations migrate seamlessly.

| Setting | Default | Description |
|---|---|---|
| `indentRainbow.enabled` | `true` | Enable or disable decorations. |
| `indentRainbow.indicatorStyle` | `"light"` | `"light"` draws thin vertical lines; `"classic"` fills each tab stop. |
| `indentRainbow.lightIndicatorStyleLineWidth` | `1` | Line width in pixels for `"light"` mode. |
| `indentRainbow.fillEmptyLines` | `true` | Continue light-mode guides across empty and whitespace-only lines. |
| `indentRainbow.fillEmptyLinesMode` | `"common"` | Surrounding indent to follow: `"common"` (minimum), `"previous"` (above), or `"next"` (below). |
| `indentRainbow.fillWrappedLines` | `true` | Continue guides across soft-wrapped continuation lines (skipped when `editor.wrappingIndent` is `"none"`). |
| `indentRainbow.colors` | `[]` | Custom CSS colors cycled per level. Leave empty (`[]`) for built-in theme-aware defaults. |
| `indentRainbow.errorColor` | `"rgba(128,32,32,0.6)"` | Color for non-multiple indentation errors (empty string disables). |
| `indentRainbow.tabmixColor` | `"rgba(128,32,96,0.6)"` | Color for mixed tabs and spaces (empty string disables). |
| `indentRainbow.includedLanguages` | `[]` | Limit activation to specific language IDs (empty = all non-excluded). |
| `indentRainbow.excludedLanguages` | `["plaintext"]` | Deactivate for specific language IDs. |
| `indentRainbow.ignoreErrorLanguages` | `["markdown"]` | Skip indent error detection for specific languages (`"*"` skips all). |
| `indentRainbow.ignoreLinePatterns` | `["/[ \t]* [*]/g", "/[ \t]+[/]{2}/g"]` | Regex patterns whose matching lines skip error highlighting. |
| `indentRainbow.colorOnWhiteSpaceOnly` | `false` | In `"classic"` mode with errors skipped, color only leading whitespace. |
| `indentRainbow.updateDelay` | `100` | Debounce delay in milliseconds after edits (`0` for immediate). |
| `indentRainbow.maxLinesInFile` | `null` | Skip decorating files larger than this line count (`null` = no limit). |

### Custom colors example

```json
{
  "indentRainbow.colors": [
    "rgba(255, 255, 64, 0.35)",
    "rgba(127, 255, 127, 0.35)",
    "rgba(255, 127, 255, 0.35)",
    "rgba(79, 236, 236, 0.35)"
  ]
}
```

## Commands

- **Indent Rainbow Plus: Toggle** (`indentRainbow.toggle`): temporarily toggle decorations on or off for the current window.

## Credits

Forked from [vscode-indent-rainbow](https://github.com/oderwat/vscode-indent-rainbow) by Hans Raaf (`oderwat`), with light-mode inspiration from Christian Hoock (`wk1`). Licensed under MIT.

## Development

```bash
npm ci
npm run check       # type-check + lint
npm run build       # bundle desktop + web into dist/
npm run test:unit   # fast pure-Node unit tests
npm test            # unit + VS Code integration tests
npm run package     # build .vsix with vsce
```
