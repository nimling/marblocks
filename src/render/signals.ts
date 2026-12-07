import { shallowRef, type ShallowRef } from "vue";
import { addSignalTracker } from "../engine/signal";

const versions = new WeakMap<object, ShallowRef<number>>();

addSignalTracker({
  track: (signal) => {
    let version = versions.get(signal);
    if (!version) {
      version = shallowRef(0);
      versions.set(signal, version);
    }
    void version.value;
  },
  trigger: (signal) => {
    const version = versions.get(signal);
    if (version) version.value += 1;
  },
});
