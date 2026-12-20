import type { EmailKit, EmailWriter } from "../../formats/emailHooks";

/** The email of the inputs kinds. */
export const emailInputs = (kit: EmailKit): Record<string, EmailWriter> => {
  const { option, numberOption, listOption, textPanel, bulletPanel } = kit;


  return {
    textInput: ({ block }) => textPanel("Question", [option(block, "label")]),
    choiceInput: ({ block }) => bulletPanel("Question", option(block, "label"), listOption(block, "options").map(String)),
    ratingInput: ({ block }) => textPanel("Rating", [option(block, "label"), `1 to ${numberOption(block, "max") || 5}`]),
  };
};
