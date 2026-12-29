/** Shared lint bans for every package. Imported by ESLint flat configs. */
export const guardrailRules = {
  "no-console": ["error", { allow: ["warn", "error"] }],
  "no-restricted-syntax": [
    "error",
    {
      selector: "TSAsExpression[typeAnnotation.type='TSNeverKeyword']",
      message: "Do not use `as never` assertions.",
    },
    {
      selector: "TSTypeAssertion[typeAnnotation.type='TSNeverKeyword']",
      message: "Do not use `as never` assertions.",
    },
    {
      selector:
        "TSAsExpression[typeAnnotation.type='TSUnknownKeyword'][parent.type='TSAsExpression']",
      message: "Do not use `as unknown as` assertions.",
    },
    {
      selector:
        "TSTypeAssertion[typeAnnotation.type='TSUnknownKeyword'][parent.type='TSTypeAssertion']",
      message: "Do not use `as unknown as` assertions.",
    },
  ],
};
