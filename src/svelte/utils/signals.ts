import { createSubscriber } from "svelte/reactivity";
import { addSignalTracker, type Signal } from "@/engine/signal";

const subscribers = new WeakMap<object, () => void>();

addSignalTracker({
  track: (signal) => {
    let subscribe = subscribers.get(signal);
    if (!subscribe) {
      subscribe = createSubscriber((update) => (signal as Signal<unknown>).subscribe(update));
      subscribers.set(signal, subscribe);
    }
    subscribe();
  },
  trigger: () => {},
});
