import js from "@eslint/js";

export default [
	js.configs.recommended,
	{
		rules: {
			camelcase: "off",
			"no-underscore-dangle": "off",
			"no-console": "warn",
			"import/no-default-export": "off",
			"@typescript-eslint/no-shadow": "off", // Todo: shall be fixed
		},
	},
];
