import type { Signal } from "./signal";

interface HostHolder {
  redraw: Signal<number>;
}
import type { BlockId } from "../model/types";

interface HostStore {
  values: Map<string, unknown>;
  sources: Map<BlockId, { text: string; turn: number }>;
  timer: ReturnType<typeof setInterval> | undefined;
  counting: boolean;
}

const stores = new WeakMap<HostHolder, HostStore>();

const storeOf = (engine: HostHolder): HostStore => {
  let store = stores.get(engine);
  if (!store) {
    store = { values: new Map(), sources: new Map(), timer: undefined, counting: false };
    stores.set(engine, store);
  }
  return store;
};

export const hostData = <T>(
  engine: HostHolder,
  blockId: BlockId,
  input: string,
  resolve?: () => Promise<T>,
): T | undefined => {
  void engine.redraw.value;
  const store = storeOf(engine);
  const key = `${blockId}|${input}`;
  if (resolve && !store.values.has(key)) {
    store.values.set(key, undefined);
    void Promise.resolve()
      .then(resolve)
      .then(
        (value) => {
          if (store.values.get(key) !== undefined) return;
          store.values.set(key, value);
          engine.redraw.trigger();
        },
        () => {},
      );
  }
  return store.values.get(key) as T | undefined;
};

export const putHostData = (engine: HostHolder, blockId: BlockId, input: string, value: unknown): void => {
  storeOf(engine).values.set(`${blockId}|${input}`, value);
  engine.redraw.trigger();
};

export const countdownDrawn = (engine: HostHolder): void => {
  void engine.redraw.value;
  const store = storeOf(engine);
  store.counting = true;
  if (store.timer !== undefined || typeof window === "undefined") return;
  store.timer = setInterval(() => {
    if (!store.counting) {
      clearInterval(store.timer);
      store.timer = undefined;
      return;
    }
    store.counting = false;
    engine.redraw.trigger();
  }, 1000);
};

export const sourceTurn = (engine: HostHolder, blockId: BlockId, text: string): { text: string; turn: number } => {
  const { sources } = storeOf(engine);
  let held = sources.get(blockId);
  if (!held) {
    held = { text, turn: 0 };
    sources.set(blockId, held);
  } else if (held.text !== text) {
    held.text = text;
    held.turn += 1;
  }
  return held;
};

export const stopHostData = (engine: HostHolder): void => {
  const store = stores.get(engine);
  if (!store || store.timer === undefined) return;
  clearInterval(store.timer);
  store.timer = undefined;
  engine.redraw.trigger();
};
