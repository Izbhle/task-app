import ts from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";

export default ts.config(
  {
    ignores: [
      "dist/**",
      "bundle/**",
      "test-results/**",
      "playwright-report/**",
      "coverage/**",
    ],
  },
  ...ts.configs.recommended,
  {
    files: ["src/**/*.tsx", "src/ui/*.ts"],
    plugins: { "react-hooks": hooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
    },
  },
);
