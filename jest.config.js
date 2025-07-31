export default {
	preset: "ts-jest",
	testEnvironment: "node",
	roots: ["<rootDir>/trezor"],
	testMatch: ["**/__tests__/**/*.ts", "**/?(*.)+(spec|test).ts"],
	transform: {
		"^.+\\.ts$": "ts-jest",
	},
	collectCoverageFrom: ["trezor/**/*.ts", "!trezor/**/*.d.ts", "!trezor/**/*.test.ts", "!trezor/**/*.spec.ts"],
	moduleNameMapper: {
		"^@coinlib/(.*)$": "<rootDir>/trezor/$1",
		"^@ts-common$": "<rootDir>/trezor/ts-common",
	},
	setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
};
