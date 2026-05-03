import streamDeck from "@elgato/streamdeck";

import { CodexUsageAction } from "./actions/codex-usage-action.ts";

streamDeck.actions.registerAction(new CodexUsageAction());
streamDeck.connect();
