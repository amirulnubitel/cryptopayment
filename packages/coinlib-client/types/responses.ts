// Response types for blockchain client communication
import type { ServerInfo, Transaction, AccountInfo, Utxo, AccountBalanceHistory, FiatRatesBySymbol } from "./blockchain";
import type { RESPONSES } from "./constants";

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
		txs?: string[];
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
		tickers: Array<{
			ts: number;
			rates: FiatRatesBySymbol;
		}>;
	};
}

export interface GetFiatRatesTickersListResponse {
	type: "getFiatRatesTickersList";
	payload: {
		ts: number;
		availableCurrencies: string[];
	};
}

export interface EstimateFeeResponse {
	type: "estimateFee";
	payload: Array<{
		feePerUnit: string;
		feePerTx?: string;
		feeLimit?: string;
	}>;
}

export interface PushTransactionResponse {
	type: "pushTransaction";
	payload: string; // transaction hash
}

export interface SubscribeResponse {
	type: "subscribe";
	payload: {
		subscribed: boolean;
	};
}

export interface UnsubscribeResponse {
	type: "unsubscribe";
	payload: {
		subscribed: boolean;
	};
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

// Response interfaces for worker communication

export interface Connect {
	type: typeof RESPONSES.CONNECT;
	payload: boolean;
}

export interface Error {
	type: typeof RESPONSES.ERROR;
	payload: {
		code: string;
		message: string;
	};
}

export interface GetInfo {
	type: typeof RESPONSES.GET_INFO;
	payload: ServerInfo;
}

export interface GetBlockHash {
	type: typeof RESPONSES.GET_BLOCK_HASH;
	payload: string;
}

export interface GetBlock {
	type: typeof RESPONSES.GET_BLOCK;
	payload: any; // Block type from blockbook
}

export interface GetAccountInfo {
	type: typeof RESPONSES.GET_ACCOUNT_INFO;
	payload: AccountInfo;
}

export interface GetAccountUtxo {
	type: typeof RESPONSES.GET_ACCOUNT_UTXO;
	payload: Utxo[];
}

export interface GetTransaction {
	type: typeof RESPONSES.GET_TRANSACTION;
	payload: Transaction;
}

export interface GetTransactionHex {
	type: typeof RESPONSES.GET_TRANSACTION_HEX;
	payload: string;
}

export interface GetAccountBalanceHistory {
	type: typeof RESPONSES.GET_ACCOUNT_BALANCE_HISTORY;
	payload: AccountBalanceHistory[];
}

export interface GetCurrentFiatRates {
	type: typeof RESPONSES.GET_CURRENT_FIAT_RATES;
	payload: {
		ts: number;
		rates: FiatRatesBySymbol;
	};
}

export interface GetFiatRatesForTimestamps {
	type: typeof RESPONSES.GET_FIAT_RATES_FOR_TIMESTAMPS;
	payload: {
		tickers: {
			ts: number;
			rates: FiatRatesBySymbol;
		}[];
	};
}

export interface GetFiatRatesTickersList {
	type: typeof RESPONSES.GET_FIAT_RATES_TICKERS_LIST;
	payload: {
		ts: number;
		availableCurrencies: string[];
	};
}

export interface EstimateFee {
	type: typeof RESPONSES.ESTIMATE_FEE;
	payload: {
		feePerUnit: string;
		feePerTx?: string;
		feePayer?: string;
		feeLimit?: string;
		eip1559?: {
			baseFeePerGas: string;
			maxFeePerGas: string;
			maxPriorityFeePerGas: string;
		};
	}[];
}

export interface RpcCall {
	type: typeof RESPONSES.RPC_CALL;
	payload: {
		data: string;
	};
}

export interface Subscribe {
	type: typeof RESPONSES.SUBSCRIBE;
	payload: { subscribed: boolean };
}

export interface Unsubscribe {
	type: typeof RESPONSES.UNSUBSCRIBE;
	payload: { subscribed: boolean };
}

export interface PushTransaction {
	type: typeof RESPONSES.PUSH_TRANSACTION;
	payload: string;
}

// Event types
export interface BlockEvent {
	type: "block";
	payload: {
		blockHeight: number;
		blockHash: string;
	};
}

export interface MempoolEvent {
	type: "mempool";
	payload: any; // MempoolTransactionNotification
}

export interface NotificationEvent {
	type: "notification";
	payload: {
		descriptor: string;
		tx: Transaction;
	};
}

export interface FiatRatesEvent {
	type: "fiatRates";
	payload: {
		rates: FiatRatesBySymbol;
	};
}

export interface Notification {
	type: typeof RESPONSES.NOTIFICATION;
	payload: BlockEvent | NotificationEvent | FiatRatesEvent | MempoolEvent;
}

interface WithoutPayload {
	id: number;
	type: typeof RESPONSES.CONNECTED;
	payload?: typeof undefined;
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
