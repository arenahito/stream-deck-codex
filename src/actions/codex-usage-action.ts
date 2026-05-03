import {
  action,
  type KeyDownEvent,
  SingletonAction,
  type WillAppearEvent,
  type WillDisappearEvent,
} from "@elgato/streamdeck";

import { loadCodexAuth } from "../usage/auth.ts";
import { UsageClient } from "../usage/client.ts";
import { UsageStore } from "../usage/store.ts";
import { renderUsageSvg, toSvgDataUrl } from "../render/svg.ts";

const ACTION_UUID = "com.github.arenahito.codex.meter";
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

@action({ UUID: ACTION_UUID })
export class CodexUsageAction extends SingletonAction {
  readonly #timers = new Map<string, NodeJS.Timeout>();
  readonly #store = new UsageStore(
    new UsageClient({
      auth: () => loadCodexAuth(),
    }),
  );

  override async onWillAppear(ev: WillAppearEvent): Promise<void> {
    await this.#refresh(ev.action);
    this.#startTimer(ev.action);
  }

  override onWillDisappear(ev: WillDisappearEvent): void {
    const id = ev.action.id;
    const timer = this.#timers.get(id);
    if (timer) {
      clearInterval(timer);
      this.#timers.delete(id);
    }
  }

  override async onKeyDown(ev: KeyDownEvent): Promise<void> {
    await this.#refresh(ev.action);
  }

  async #refresh(actionTarget: { setImage(image: string): Promise<void> | void }): Promise<void> {
    const state = await this.#store.refresh();
    await actionTarget.setImage(toSvgDataUrl(renderUsageSvg(state)));
  }

  #startTimer(actionTarget: { id: string; setImage(image: string): Promise<void> | void }): void {
    if (this.#timers.has(actionTarget.id)) {
      return;
    }

    const timer = setInterval(() => {
      void this.#refresh(actionTarget);
    }, REFRESH_INTERVAL_MS);
    this.#timers.set(actionTarget.id, timer);
  }
}
