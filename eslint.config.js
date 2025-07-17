import js from "@eslint/js";
import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";

export default [
	js.configs.recommended,
	{
		files: ["packages/**/*.ts"],
		languageOptions: {
			parser: tsParser,
			parserOptions: {
				ecmaVersion: 2020,
				sourceType: "module",
				project: ["./tsconfig.json", "./tsconfig.esm.json", "./tsconfig.cjs.json"],
				tsconfigRootDir: ".",
			},
		},
		plugins: {
			"@typescript-eslint": tsPlugin,
		},
		rules: {
			...tsPlugin.configs.recommended.rules,
			"@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
			"@typescript-eslint/explicit-function-return-type": "warn",
			"@typescript-eslint/no-explicit-any": "warn",
			"@typescript-eslint/prefer-const": "error",
			"no-console": "warn",
			"prefer-const": "error",
		},
	},
	// Configuration for CommonJS files
	{
		files: ["**/*.cjs", "**/*.js"],
		languageOptions: {
			sourceType: "script",
			ecmaVersion: 2020,
		},
		rules: {
			"no-console": "warn",
			"prefer-const": "error",
		},
	},
	// Configuration for ES Module files
	{
		files: ["**/*.mjs", "**/*.esm.js"],
		languageOptions: {
			sourceType: "module",
			ecmaVersion: 2020,
		},
		rules: {
			"no-console": "warn",
			"prefer-const": "error",
		},
	},
	{
		ignores: ["dist/", "node_modules/"],
	},
];
