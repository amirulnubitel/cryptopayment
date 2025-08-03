// Response types for blockchain client communication
import type { ServerInfo, Transaction, AccountInfo, Utxo, AccountBalanceHistory, FiatRatesBySymbol } from "./blockchain";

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
	type: "connected";
}

export interface DisconnectedResponse {
	type: "disconnected";
	payload: boolean;
}

export interface NotificationResponse {
	type: "notification";
	payload: { type: "block"; payload: { blockHeight: number; blockHash: string } } | { type: "notification"; payload: { descriptor: string; tx: Transaction } } | { type: "mempool"; payload: any } | { type: "fiatRates"; payload: { rates: FiatRatesBySymbol } };
}

export interface ErrorResponse {
	type: "error";
	payload: {
		code: string;
		message: string;
	};
}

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
	| ErrorResponse;
