import type { MarBlockPlugin } from "../types";

export const inputsSlash: NonNullable<MarBlockPlugin["slash"]> = [
  { title: "Text input", kind: "textInput", icon: "file-text", description: "Free text survey question", keywords: ["input", "question", "survey", "text", "answer"] },
  { title: "Choice input", kind: "choiceInput", icon: "list-check", description: "Option survey question", keywords: ["input", "question", "survey", "choice", "select", "option"] },
  { title: "Rating input", kind: "ratingInput", icon: "star", description: "Star scale survey question", keywords: ["input", "question", "survey", "rating", "scale", "stars"] },
];
