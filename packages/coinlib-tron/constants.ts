import { FeeLevel, NetworkType } from "../coinlib-common/index.js";

export const PACKAGE_NAME = "tron-payments";
export const COIN_SYMBOL = "TRX";
export const COIN_NAME = "Tron";
export const DECIMAL_PLACES = 6;

// Note: Tron doesn't actually have a minimum balance, but 0.1 trx could be burned when sending to
// a new address so we need to keep at least this much around to cover those cases.
export const MIN_BALANCE_SUN = 100000;
export const MIN_BALANCE_TRX = 0.1;

// Mainnet endpoints
export const MAINNET_FULL_NODE = process.env.TRX_MAINNET_FULL_NODE_URL || "https://api.trongrid.io";
export const MAINNET_SOLIDITY_NODE = process.env.TRX_MAINNET_SOLIDITY_NODE_URL || "https://api.trongrid.io";
export const MAINNET_EVENT_SERVER = process.env.TRX_MAINNET_EVENT_SERVER_URL || "https://api.trongrid.io";

// Testnet endpoints (Shasta)
export const TESTNET_FULL_NODE = process.env.TRX_TESTNET_FULL_NODE_URL || "https://api.shasta.trongrid.io";
export const TESTNET_SOLIDITY_NODE = process.env.TRX_TESTNET_SOLIDITY_NODE_URL || "https://api.shasta.trongrid.io";
export const TESTNET_EVENT_SERVER = process.env.TRX_TESTNET_EVENT_SERVER_URL || "https://api.shasta.trongrid.io";

// Network configuration mapping
export const NETWORK_ENDPOINTS = {
	[NetworkType.Mainnet]: {
		fullNode: MAINNET_FULL_NODE,
		solidityNode: MAINNET_SOLIDITY_NODE,
		eventServer: MAINNET_EVENT_SERVER,
	},
	[NetworkType.Testnet]: {
		fullNode: TESTNET_FULL_NODE,
		solidityNode: TESTNET_SOLIDITY_NODE,
		eventServer: TESTNET_EVENT_SERVER,
	},
};
export const DEFAULT_FULL_NODE = NETWORK_ENDPOINTS[NetworkType.Mainnet].fullNode;
export const DEFAULT_SOLIDITY_NODE = NETWORK_ENDPOINTS[NetworkType.Mainnet].solidityNode;
export const DEFAULT_EVENT_SERVER = NETWORK_ENDPOINTS[NetworkType.Mainnet].eventServer;

export const DEFAULT_FEE_LEVEL = FeeLevel.Medium;

export const TX_EXPIRATION_EXTENSION_SECONDS = 59 * 60; // + 1 = 60 mins

/** Milliseconds to wait past tx expiration before recognizing it as expired. */
export const EXPIRATION_FUDGE_MS = 10 * 1000;

export const PUBLIC_CONFIG_OMIT_FIELDS = ["logger", "fullNode", "solidityNode", "eventServer", "hdKey", "keyPairs"];
export const UHD_PAYMENTS_CONFIG_OMIT_FIELDS = ["seed", "uniPubKey"];

export const TRON_COINTYPES = {
	[NetworkType.Mainnet]: "195",
	[NetworkType.Testnet]: "195",
};

export const TRON_SUPPORTED_ADDRESS_TYPES: string[] = [];
