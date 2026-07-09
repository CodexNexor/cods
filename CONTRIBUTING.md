# Contributing to Cods

Thanks for helping make humanized coding better for demos, tutorials, and creators.

## Quick start

```bash
git clone https://github.com/CodexNexor/cods.git
cd cods
npm install
npm run compile
```

Press **F5** in VS Code to launch an Extension Development Host.

## Scripts

| Command | What it does |
|---------|----------------|
| `npm run compile` | Build TypeScript → `out/` |
| `npm run watch` | Rebuild on change |
| `npm run package` | Create `.vsix` |

## Project map

```
src/
  extension.ts      # Commands, webview host, panel lifecycle
  fileTree.ts       # Workspace listing / open file
  typingEngine.ts   # Humanized insert / typo / pause engine
  webview.ts        # Black & white control panel HTML
```

## Pull requests

1. Fork → feature branch → PR against `main`
2. Keep UI black & white unless design is intentional
3. Typing must target the **real editor**, not the webview
4. Do not reintroduce system-conflicting shortcuts (`Ctrl+Alt+P` on Linux, etc.)
5. Update `CHANGELOG.md` for user-facing changes

## Ideas we love

- Language-aware typing cadence
- Multi-cursor / selection-aware start position
- Optional subtle status bar (off by default)
- Marketplace screenshots & demo GIFs
- VS Code settings for default humanize rates

## Code of conduct

Be respectful. No harassment. Good faith feedback only.
