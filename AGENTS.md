# AGENTS.md

## Guidance

- Keep this file small. Do not repeat facts that are obvious from `package.json`, `README.md`, or the Stream Deck manifest.
- Preserve the default key design unless the user explicitly asks to change it; single-window display variants may have their own layout.
- Stream Deck may cache or disable unstable plugins. After runtime changes, rebuild and restart the linked plugin, then check the Stream Deck log for `Plugin connected`.
- Keep the bundled plugin entry CommonJS-compatible. The `.sdPlugin/package.json` file exists so the Stream Deck runtime treats the built file correctly.
- Do not commit generated runtime logs or built `bin/` output.

## Verification

- For implementation changes, run format, lint fix, type check, tests with coverage, build, manifest validation, and dry-run packaging.
- To test in Stream Deck, enable developer mode if needed, link the `.sdPlugin`, restart the plugin, and confirm `Plugin connected` in the Stream Deck log.
- When a change affects the key image, settings UI, or key press behavior, verify it through the linked plugin rather than relying only on static checks.
