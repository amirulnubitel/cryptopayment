// Constants for blockchain client communication

export const MESSAGES = {
	HANDSHAKE: "m_handshake",
	INIT: "m_init",
	CONNECT: "m_connect",
	DISCONNECT: "m_disconnect",
	GET_INFO: "m_get_info",
	GET_CURRENT_FIAT_RATES: "m_get_current_fiat_rates",
	GET_FIAT_RATES_FOR_TIMESTAMPS: "m_get_fiat_rates_for_timestamps",
	GET_ACCOUNT_BALANCE_HISTORY: "m_get_account_balance_history",
	GET_FIAT_RATES_TICKERS_LIST: "m_get_fiat_rates_tickers_list",
	GET_BLOCK_HASH: "m_get_block_hash",
	GET_BLOCK: "m_get_block",
	GET_ACCOUNT_INFO: "m_get_account_info",
	GET_ACCOUNT_UTXO: "m_get_account_utxo",
	GET_TRANSACTION: "m_get_transaction",
	GET_TRANSACTION_HEX: "m_get_transaction_hex",
	ESTIMATE_FEE: "m_estimate_fee",
	RPC_CALL: "m_rpc_call",
	SUBSCRIBE: "m_subscribe",
	UNSUBSCRIBE: "m_unsubscribe",
	PUSH_TRANSACTION: "m_push_tx",
	TERMINATE: "terminate",
} as const;

export const RESPONSES = {
	ERROR: "r_error",
	HANDSHAKE: "m_handshake", // Include handshake in responses for type compatibility
	CONNECT: "r_connect",
	GET_INFO: "r_info",
	GET_BLOCK_HASH: "r_get_block_hash",
	GET_BLOCK: "r_get_block",
	GET_CURRENT_FIAT_RATES: "r_get_current_fiat_rates",
	GET_FIAT_RATES_FOR_TIMESTAMPS: "r_get_fiat_rates_for_timestamps",
	GET_FIAT_RATES_TICKERS_LIST: "r_GET_FIAT_RATES_TICKERS_LIST",
	GET_ACCOUNT_INFO: "r_account_info",
	GET_ACCOUNT_UTXO: "r_get_account_utxo",
	GET_ACCOUNT_BALANCE_HISTORY: "r_get_account_balance_history",
	GET_TRANSACTION: "r_get_transaction",
	GET_TRANSACTION_HEX: "r_get_transaction_hex",
	ESTIMATE_FEE: "r_estimate_fee",
	RPC_CALL: "r_rpc_call",
	SUBSCRIBE: "r_subscribe",
	UNSUBSCRIBE: "r_unsubscribe",
	PUSH_TRANSACTION: "r_push_tx",
	CONNECTED: "r_connected",
	DISCONNECTED: "r_disconnected",
	NOTIFICATION: "r_notification",
} as const;

export type MessageType = (typeof MESSAGES)[keyof typeof MESSAGES];
export type ResponseType = (typeof RESPONSES)[keyof typeof RESPONSES];
