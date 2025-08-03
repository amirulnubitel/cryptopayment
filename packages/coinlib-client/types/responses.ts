// Response types for blockchain client communication
import type { ServerInfo, Transaction, AccountInfo, Utxo, AccountBalanceHistory, FiatRatesBySymbol, TokenInfo, SubscriptionAccountInfo, AccountAddresses, Address } from "./blockchain";
import type { RESPONSES } from "./constants";

// Re-export for compatibility
export type AccountAddress = Address;

export interface GetInfoResponse {
	type: "getInfo";
	payload: ServerInfo;
}

export interface GetBlockHashResponse {
	type: "getBlockHash";
	payload: string;
}

export interface GetBlockResponse {
	type: "getBlock";
	payload: {
		hash: string;
		height: number;
		previousBlockHash?: string;
		time: number;
		size: number;
		txCount: number;
		transactions?: Transaction[];
	};
}

export interface GetAccountInfoResponse {
	type: "getAccountInfo";
	payload: AccountInfo;
}

export interface GetAccountUtxoResponse {
	type: "getAccountUtxo";
	payload: Utxo[];
}

export interface GetTransactionResponse {
	type: "getTransaction";
	payload: Transaction;
}

export interface GetTransactionHexResponse {
	type: "getTransactionHex";
	payload: string;
}

export interface GetAccountBalanceHistoryResponse {
	type: "getAccountBalanceHistory";
	payload: AccountBalanceHistory[];
}

export interface GetCurrentFiatRatesResponse {
	type: "getCurrentFiatRates";
	payload: {
		ts: number;
		rates: FiatRatesBySymbol;
	};
}

export interface GetFiatRatesForTimestampsResponse {
	type: "getFiatRatesForTimestamps";
	payload: {
		ts: number;
		rates: FiatRatesBySymbol;
	}[];
}

export interface GetFiatRatesTickersListResponse {
	type: "getFiatRatesTickersList";
	payload: {
		ts: number;
		available_currencies: string[];
	};
}

export interface EstimateFeeResponse {
	type: "estimateFee";
	payload: {
		feePerUnit: string;
		feePerTx?: string;
		feeLimit?: string;
	}[];
}

export interface PushTransactionResponse {
	type: "pushTransaction";
	payload: string;
}

export interface SubscribeResponse {
	type: "subscribe";
	payload: {
		subscribed: boolean;
	};
}

export interface UnsubscribeResponse {
	type: "unsubscribe";
	payload: { subscribed: boolean };
}

export interface RpcCallResponse {
	type: "rpcCall";
	payload: any;
}

export interface ConnectedResponse {
	id: number;
	type: typeof RESPONSES.CONNECT;
	payload: boolean;
}

export interface DisconnectedResponse {
	id: number;
	type: typeof RESPONSES.DISCONNECTED;
	payload: boolean;
}

export interface NotificationResponse {
	id: number;
	type: typeof RESPONSES.NOTIFICATION;
	payload: { type: "block"; payload: { blockHeight: number; blockHash: string } } | { type: "notification"; payload: { descriptor: string; tx: Transaction } } | { type: "mempool"; payload: any } | { type: "fiatRates"; payload: { rates: FiatRatesBySymbol } };
}

export interface ErrorResponse {
	id: number;
	type: typeof RESPONSES.ERROR;
	payload: {
		code: string;
		message: string;
	};
}

export interface HandshakeResponse {
	id: number;
	type: typeof RESPONSES.HANDSHAKE;
	payload?: undefined;
}

// Event interfaces for notifications
export interface BlockEvent {
	type: typeof RESPONSES.NOTIFICATION;
	payload: {
		blockHeight: number;
		blockHash: string;
	};
}

export interface MempoolEvent {
	type: typeof RESPONSES.NOTIFICATION;
	payload: any;
}

export interface NotificationEvent {
	type: typeof RESPONSES.NOTIFICATION;
	payload: {
		descriptor: string;
		tx: Transaction;
	};
}

export interface FiatRatesEvent {
	type: typeof RESPONSES.NOTIFICATION;
	payload: {
		rates: FiatRatesBySymbol;
	};
}

// Unified Response type
export type Response =
	| GetInfoResponse
	| GetBlockHashResponse
	| GetBlockResponse
	| GetAccountInfoResponse
	| GetAccountUtxoResponse
	| GetTransactionResponse
	| GetTransactionHexResponse
	| GetAccountBalanceHistoryResponse
	| GetCurrentFiatRatesResponse
	| GetFiatRatesForTimestampsResponse
	| GetFiatRatesTickersListResponse
	| EstimateFeeResponse
	| PushTransactionResponse
	| SubscribeResponse
	| UnsubscribeResponse
	| RpcCallResponse
	| ConnectedResponse
	| DisconnectedResponse
	| NotificationResponse
	| ErrorResponse
	| HandshakeResponse;
