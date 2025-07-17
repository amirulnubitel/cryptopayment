module.exports = {
	preset: "ts-jest",
	testEnvironment: "node",
	roots: ["<rootDir>/packages"],
	testMatch: ["**/__tests__/**/*.ts", "**/?(*.)+(spec|test).ts"],
	transform: {
		"^.+\\.ts$": "ts-jest",
	},
	collectCoverageFrom: ["packages/**/*.ts", "!packages/**/*.d.ts", "!packages/**/*.test.ts", "!packages/**/*.spec.ts"],
	moduleNameMapping: {
		"^@coinlib/(.*)$": "<rootDir>/packages/$1",
		"^@ts-common$": "<rootDir>/packages/ts-common",
	},
	setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
};
