# Changelog

## [0.1.1] - 2026-11-30

### Fixed

- Matched OpenCode Go's current `opencode.ai/inference/go/*` base URLs (pi 1.7.0) alongside legacy `opencode.ai/zen/go/*`.
- Set `capturesViewportInput: true` and bound `tui.select.pageUp`/`pageDown` so fullscreen paging scrolls the `/quota` panel instead of the background transcript, and derived the close key hint from `tui.select.cancel`.
- Surfaced providers whose stored `auth.json` `!command` credential failed to resolve (pi 1.6.1) instead of silently hiding them or reporting them as unconfigured.
- Fixed `displayPath()` matching sibling directories that share a home-path prefix, ensured `writeConfigText()` creates missing parent directories for fresh `--agent-dir` profiles, and stripped leading UTF-8 BOMs from JSONC files.

### Changed

- Updated GitHub Copilot request headers to match pi 1.7.0 (`vscode/1.107.0`, `copilot-chat/0.35.0`, `x-github-api-version: 2026-06-01`).
- Passed `blockedKind: "auth"` when prompting for a NewAPI access token (pi 1.6.1 OSC 7501).

## [0.1.0] - 2026-11-16

- First release on npm, as `@blueocean223/pi-quota`.
