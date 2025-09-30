import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "**/*"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      // Disable all ESLint rules
      ...Object.fromEntries(
        Object.keys(js.configs.recommended.rules || {}).map(rule => [rule, "off"])
      ),
      ...Object.fromEntries(
        Object.keys(tseslint.configs.recommended[0]?.rules || {}).map(rule => [rule, "off"])
      ),
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/ban-ts-comment": "off",
      "no-unused-vars": "off",
      "no-undef": "off",
      "no-console": "off",
      "no-debugger": "off",
      "prefer-const": "off",
      "no-var": "off",
      "no-constant-condition": "off",
      "no-empty": "off",
      "no-irregular-whitespace": "off",
      "no-unreachable": "off",
      "no-useless-escape": "off",
      "no-case-declarations": "off",
      "no-fallthrough": "off",
      "no-mixed-spaces-and-tabs": "off",
      "no-redeclare": "off",
      "no-self-assign": "off",
      "no-sparse-arrays": "off",
      "no-unexpected-multiline": "off",
      "use-isnan": "off",
      "valid-typeof": "off",
    },
  },
);
