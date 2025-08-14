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
				ecmaVersion: 2022,
				sourceType: "module",
				project: ["./tsconfig.json", "./tsconfig.lib.json"],
				tsconfigRootDir: ".",
			},
			globals: {
				Buffer: "readonly",
				process: "readonly",
				console: "readonly",
				fetch: "readonly",
				require: "readonly",
				global: "readonly",
				__dirname: "readonly",
				__filename: "readonly",
				module: "readonly",
				exports: "readonly",
			},
		},
		plugins: {
			"@typescript-eslint": tsPlugin,
		},
		rules: {
			...tsPlugin.configs.recommended.rules,
			"@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
			"@typescript-eslint/explicit-function-return-type": "off", // Too many to fix, turn off for now
			"@typescript-eslint/no-explicit-any": "off",
			"no-console": "off", // Allow console in this codebase
			"prefer-const": "error",
			"no-undef": "off", // TypeScript handles this better
			"no-redeclare": "off", // TypeScript handles this better
			"no-empty": "off", // Allow empty catch blocks
		},
	},
	{
		ignores: ["dist/", "node_modules/"],
	},
];
