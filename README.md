# Codex Usage for Stream Deck

Stream Deck plugin that shows the remaining Codex usage for the five-hour and weekly quota windows.

The key renders a compact dark meter with Codex-style purple accents. It shows:

- `5H`: remaining percentage and reset time for the five-hour window
- `WK`: remaining percentage and reset time for the weekly window

The action can be configured in Stream Deck to show both windows, only `5H`, or only `WK`. Single-window modes use a circular meter with the same Codex purple usage color as the default view. The refresh interval can be set from `1` to `15` minutes; the default is `5`.

## Package

- Plugin UUID: `com.github.arenahito.codex`
- Action UUID: `com.github.arenahito.codex.meter`
- Stream Deck SDK: v3
- Node.js runtime: 24

## How It Works

The plugin reads the local Codex auth file:

```text
~/.codex/auth.json
```

It uses `tokens.access_token` and `tokens.account_id` to request Codex usage from:

```text
https://chatgpt.com/backend-api/wham/usage
```

This endpoint is an internal ChatGPT/Codex endpoint, not a documented public API. It may change without notice. The parser accepts several known response shapes so the plugin can tolerate small field-name changes.

The plugin only reads `auth.json`. It does not modify Codex auth files.

## Development

Install the project toolchain with mise:

```sh
mise install
```

Install dependencies:

```sh
pnpm install
```

Build the plugin bundle:

```sh
pnpm build
```

The built plugin lives in:

```text
com.github.arenahito.codex.sdPlugin
```

Enable Stream Deck developer mode before using the CLI restart/development commands:

```sh
pnpm streamdeck:dev
```

Link and restart the local plugin:

```sh
pnpm streamdeck:link
pnpm streamdeck:restart
```

## Verification

Run the required checks:

```sh
pnpm format
pnpm lint:fix
pnpm typecheck
pnpm test:coverage
```

Validate the Stream Deck plugin structure:

```sh
pnpm streamdeck:validate
pnpm streamdeck:pack:dry
```

Coverage is configured to target the testable core logic: auth loading, usage response parsing, usage client behavior, state fallback, time formatting, color selection, and SVG rendering. Stream Deck runtime wiring is intentionally thin and excluded from the coverage target.

## Packaging

Dry-run packaging:

```sh
pnpm streamdeck:pack:dry
```

To create an installable `.streamDeckPlugin` file, run the Stream Deck CLI pack command without `--dry-run`:

```sh
pnpm exec streamdeck pack com.github.arenahito.codex.sdPlugin
```

## Notes

- The key refreshes when it appears, when settings change, and then at the configured interval.
- Pressing the key opens the Codex analytics page in the default browser.
- If usage fetching fails, the key shows an error state. If a previous successful value exists, it keeps that value visible in muted colors.
- Remaining percentages are displayed, not consumed percentages. Lower values mean less quota remains.

## Troubleshooting

If Stream Deck says the plugin was linked but it does not appear or does not restart, enable developer mode and restart the plugin:

```sh
pnpm streamdeck:dev
pnpm streamdeck:restart
```

The Stream Deck log may show `Feature only enabled in developer mode` when developer mode is disabled. If the plugin crashed repeatedly before being fixed, the log can also show `Plugin is unstable ... disabled`; enabling developer mode and restarting the plugin reloads it after the crash is fixed.
