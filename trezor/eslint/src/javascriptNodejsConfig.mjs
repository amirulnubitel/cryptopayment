export const javascriptNodejsConfig = [
	{
		// These rules are specific to JavaScript running on Node.js.
		rules: {
			// Additional
			"handle-callback-err": "error", // enforces error handling in callbacks (off by default) (on by default in the node environment)
			"no-mixed-requires": "error", // disallow mixing regular variable and require declarations (off by default) (on by default in the node environment)
			"no-new-require": "error", // disallow use of new operator with the require function (off by default) (on by default in the node environment)
			"no-path-concat": "error", // disallow string concatenation with __dirname and __filename (off by default) (on by default in the node environment)
			"no-restricted-modules": "error", // restrict usage of specified node modules (off by default)
			"eol-last": "error",
			// Additional rules
			"no-console": ["error", { allow: ["warn", "error"] }],
			"arrow-body-style": ["error", "as-needed"],
			"require-await": ["error"],
			"no-nested-ternary": "error",
			"prefer-destructuring": [
				"error",
				{
					VariableDeclarator: {
						array: false,
						object: true,
					},
					AssignmentExpression: {
						array: false,
						object: false,
					},
				},
				{
					enforceForRenamedProperties: false,
				},
			],
			"no-label-var": "error", // Disallow labels that share a name with a variable
			"no-undef-init": "error", // Disallow initializing variables to undefined
			"no-restricted-syntax": [
				"error",
				{
					message: "Please don't use createAsyncThunk. Use createThunk from @suite-common/redux-utils instead.",
					selector: "CallExpression[callee.name='createAsyncThunk']",
				},
				{
					message: "Please don't use getState directly. Always use strongly typed selector, because geState is typed as \"any\" and it's dangerous to use it directly.",
					selector: 'MemberExpression[property.type="Identifier"]:matches([object.callee.name="getState"])',
				},
				{
					message: 'Do not assign "getState" directly. Always use strongly typed selector, because geState is typed as "any" and it\'s dangerous to use it directly.',
					selector: "VariableDeclarator[init.type='CallExpression']:matches([init.callee.name='getState'])",
				},
				{
					message: 'Please don\'t use "state" directly because it\'s typed as "any". Always use it only as parameter for strongly typed selector function.',
					selector: "CallExpression[callee.name='useSelector'] MemberExpression[object.name='state']:matches([property.type='Identifier'])",
				},
			],
			"object-shorthand": [
				"error",
				"always",
				{
					ignoreConstructors: false,
					avoidQuotes: true,
				},
			],
			"no-useless-rename": [
				"error",
				{
					ignoreDestructuring: false,
					ignoreImport: false,
					ignoreExport: false,
				},
			],
			"prefer-numeric-literals": "error",
			"padding-line-between-statements": [
				"error", // Todo: deprecated, use @stylistic/eslint-plugin-js instead
				{ blankLine: "always", prev: "*", next: "return" },
			],

			// Offs
			"no-undef": "off", // Todo: write description

			// Offs for Node.js
			"no-sync": "off", // disallow use of synchronous methods (off by default)
			"no-process-exit": "off", // disallow process.exit() (on by default in the node environment)
			// Offs
			"no-sync": "off", // disallow use of synchronous methods (off by default)
			"no-process-exit": "off", // disallow process.exit() (on by default in the node environment)
		},
	},
];
