import type { MarBlockPlugin } from "./types";
import containersPlugin from "./containers";
import dataPlugin from "./data";
import documentPlugin from "./document";
import inputsPlugin from "./inputs";
import layoutPlugin from "./layout";
import mediaPlugin from "./media";

/** Every block plugin the package ships besides the standard blocks. A host that wants them all registers this list. */
export const allBlockPlugins: MarBlockPlugin[] = [
  containersPlugin,
  mediaPlugin,
  dataPlugin,
  inputsPlugin,
  documentPlugin,
  layoutPlugin,
];

export default allBlockPlugins;
