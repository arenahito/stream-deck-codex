import {
  action,
  type DidReceiveSettingsEvent,
  type KeyDownEvent,
  SingletonAction,
  default as streamDeck,
  type WillAppearEvent,
  type WillDisappearEvent,
} from "@elgato/streamdeck";

import { loadCodexAuth } from "../usage/auth.ts";
import { UsageClient } from "../usage/client.ts";
import { UsageStore } from "../usage/store.ts";
import { renderUsageSvg, toSvgDataUrl, type UsageDisplayMode } from "../render/svg.ts";

const ACTION_UUID = "com.github.arenahito.codex.meter";
const ANALYTICS_URL = "https://chatgpt.com/codex/cloud/settings/analytics";
const DEFAULT_REFRESH_INTERVAL_MINUTES = 5;

@action({ UUID: ACTION_UUID })
export class CodexUsageAction extends SingletonAction<CodexUsageSettings> {
  readonly #timers = new Map<string, NodeJS.Timeout>();
  readonly #store = new UsageStore(
    new UsageClient({
      auth: () => loadCodexAuth(),
    }),
  );

  override async onWillAppear(ev: WillAppearEvent<CodexUsageSettings>): Promise<void> {
    await this.#refresh(ev.action, ev.payload.settings);
    this.#startTimer(ev.action, ev.payload.settings);
  }

  override onWillDisappear(ev: WillDisappearEvent): void {
    const id = ev.action.id;
    const timer = this.#timers.get(id);
    if (timer) {
      clearInterval(timer);
      this.#timers.delete(id);
    }
  }

  override onKeyDown(_ev: KeyDownEvent<CodexUsageSettings>): void {
    void streamDeck.system.openUrl(ANALYTICS_URL);
  }

  override async onDidReceiveSettings(
    ev: DidReceiveSettingsEvent<CodexUsageSettings>,
  ): Promise<void> {
    await this.#refresh(ev.action, ev.payload.settings);
    this.#restartTimer(ev.action, ev.payload.settings);
  }

  async #refresh(
    actionTarget: {
      getSettings?(): Promise<CodexUsageSettings>;
      setImage(image: string): Promise<void> | void;
    },
    settings?: CodexUsageSettings,
  ): Promise<void> {
    const state = await this.#store.refresh();
    const resolvedSettings = settings ?? (await actionTarget.getSettings?.()) ?? {};
    await actionTarget.setImage(
      toSvgDataUrl(renderUsageSvg(state, new Date(), displayMode(resolvedSettings))),
    );
  }

  #startTimer(
    actionTarget: {
      id: string;
      getSettings?(): Promise<CodexUsageSettings>;
      setImage(image: string): Promise<void> | void;
    },
    settings?: CodexUsageSettings,
  ): void {
    if (this.#timers.has(actionTarget.id)) {
      return;
    }

    const timer = setInterval(() => {
      void this.#refresh(actionTarget);
    }, refreshIntervalMs(settings));
    this.#timers.set(actionTarget.id, timer);
  }

  #restartTimer(
    actionTarget: {
      id: string;
      getSettings?(): Promise<CodexUsageSettings>;
      setImage(image: string): Promise<void> | void;
    },
    settings: CodexUsageSettings,
  ): void {
    const timer = this.#timers.get(actionTarget.id);
    if (timer) {
      clearInterval(timer);
      this.#timers.delete(actionTarget.id);
    }
    this.#startTimer(actionTarget, settings);
  }
}

type CodexUsageSettings = {
  mode?: UsageDisplayMode;
  refreshIntervalMinutes?: number | string;
};

const displayMode = (settings: CodexUsageSettings): UsageDisplayMode => {
  if (
    settings.mode === "fiveHour" ||
    settings.mode === "sparkBoth" ||
    settings.mode === "sparkFiveHour" ||
    settings.mode === "sparkWeekly" ||
    settings.mode === "weekly"
  ) {
    return settings.mode;
  }

  return "both";
};

const refreshIntervalMs = (settings: CodexUsageSettings = {}): number => {
  const interval = Math.trunc(Number(settings.refreshIntervalMinutes));
  const minutes = Number.isFinite(interval)
    ? Math.min(15, Math.max(1, interval))
    : DEFAULT_REFRESH_INTERVAL_MINUTES;

  return minutes * 60 * 1000;
};
