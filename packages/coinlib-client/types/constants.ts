// Constants for blockchain client communication

export const MESSAGES = {
	HANDSHAKE: "handshake",
	CONNECT: "connect",
	DISCONNECT: "disconnect",
	GET_INFO: "getInfo",
	GET_BLOCK_HASH: "getBlockHash",
	GET_BLOCK: "getBlock",
	GET_ACCOUNT_INFO: "getAccountInfo",
	GET_ACCOUNT_UTXO: "getAccountUtxo",
	GET_TRANSACTION: "getTransaction",
	GET_TRANSACTION_HEX: "getTransactionHex",
	GET_ACCOUNT_BALANCE_HISTORY: "getAccountBalanceHistory",
	GET_CURRENT_FIAT_RATES: "getCurrentFiatRates",
	GET_FIAT_RATES_FOR_TIMESTAMPS: "getFiatRatesForTimestamps",
	GET_FIAT_RATES_TICKERS_LIST: "getFiatRatesTickersList",
	ESTIMATE_FEE: "estimateFee",
	PUSH_TRANSACTION: "pushTransaction",
	SUBSCRIBE: "subscribe",
	UNSUBSCRIBE: "unsubscribe",
	RPC_CALL: "rpcCall",
} as const;

export const RESPONSES = {
	HANDSHAKE: "handshake",
	CONNECTED: "connected",
	DISCONNECTED: "disconnected",
	GET_INFO: "getInfo",
	GET_BLOCK_HASH: "getBlockHash",
	GET_BLOCK: "getBlock",
	GET_ACCOUNT_INFO: "getAccountInfo",
	GET_ACCOUNT_UTXO: "getAccountUtxo",
	GET_TRANSACTION: "getTransaction",
	GET_TRANSACTION_HEX: "getTransactionHex",
	GET_ACCOUNT_BALANCE_HISTORY: "getAccountBalanceHistory",
	GET_CURRENT_FIAT_RATES: "getCurrentFiatRates",
	GET_FIAT_RATES_FOR_TIMESTAMPS: "getFiatRatesForTimestamps",
	GET_FIAT_RATES_TICKERS_LIST: "getFiatRatesTickersList",
	ESTIMATE_FEE: "estimateFee",
	PUSH_TRANSACTION: "pushTransaction",
	SUBSCRIBE: "subscribe",
	UNSUBSCRIBE: "unsubscribe",
	RPC_CALL: "rpcCall",
	NOTIFICATION: "notification",
	ERROR: "error",
} as const;

export type MessageType = (typeof MESSAGES)[keyof typeof MESSAGES];
export type ResponseType = (typeof RESPONSES)[keyof typeof RESPONSES];
