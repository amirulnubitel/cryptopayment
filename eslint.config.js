import js from "@eslint/js";
import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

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
				tsconfigRootDir: __dirname,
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
				setTimeout: "readonly",
				clearTimeout: "readonly",
				setInterval: "readonly",
				clearInterval: "readonly",
				setImmediate: "readonly",
				clearImmediate: "readonly",
			},
		},
		plugins: {
			"@typescript-eslint": tsPlugin,
		},
		rules: {
			...tsPlugin.configs.recommended.rules,
			"@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
			"@typescript-eslint/no-explicit-any": "off",
			"no-redeclare": "off",
			"@typescript-eslint/no-redeclare": ["error", { ignoreDeclarationMerge: true }],
		},
	},
	{
		ignores: ["dist/", "node_modules/"],
	},
];
