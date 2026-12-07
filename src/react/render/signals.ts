import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import type { Signal } from "@/engine/signal";

type AnySignal = Signal<any> | null | undefined;

export const useSignals = (...signals: AnySignal[]): number => {
  const subscribe = useCallback(
    (listener: () => void) => {
      const stops = signals.map((signal) => signal?.subscribe(listener));
      return () => stops.forEach((stop) => stop?.());
    },
    signals,
  );
  const version = (): number => signals.reduce((sum, signal) => sum + (signal?.version ?? 0), 0);
  return useSyncExternalStore(subscribe, version, version);
};

export const useDestroy = (destroy: () => void): void => {
  const alive = useRef(false);
  const latest = useRef(destroy);
  latest.current = destroy;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      queueMicrotask(() => {
        if (!alive.current) latest.current();
      });
    };
  }, []);
};
