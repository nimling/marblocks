export interface Signal<T> {
  value: T;
  readonly version: number;
  subscribe: (listener: () => void) => () => void;
  trigger: () => void;
}

export interface SignalTracker {
  track: (signal: object) => void;
  trigger: (signal: object) => void;
}

const trackers: SignalTracker[] = [];
const pending = new Set<() => void>();
let depth = 0;

export const addSignalTracker = (tracker: SignalTracker): void => {
  if (!trackers.includes(tracker)) trackers.push(tracker);
};

export const batch = (run: () => void): void => {
  depth += 1;
  try {
    run();
  } finally {
    depth -= 1;
    if (depth === 0) {
      const notify = [...pending];
      pending.clear();
      for (const fn of notify) fn();
    }
  }
};

export const signal = <T>(initial: T): Signal<T> => {
  let current = initial;
  let version = 0;
  const listeners = new Set<() => void>();
  const notify = (): void => {
    for (const tracker of trackers) tracker.trigger(self);
    for (const listener of [...listeners]) listener();
  };
  const self: Signal<T> = {
    get value(): T {
      for (const tracker of trackers) tracker.track(self);
      return current;
    },
    set value(next: T) {
      if (Object.is(next, current)) return;
      current = next;
      self.trigger();
    },
    get version(): number {
      return version;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    trigger: () => {
      version += 1;
      if (depth > 0) pending.add(notify);
      else notify();
    },
  };
  return self;
};

export const afterRender = (run: () => void): void => {
  queueMicrotask(() => queueMicrotask(run));
};
