import pluginJs from "@eslint/js";

export const javascriptConfig = [
	pluginJs.configs.recommended,
	{
		rules: {},
	},
	{
		files: ["**/*.js"], // Usually config files
		rules: {
			"no-console": "off",
		},
	},
];
