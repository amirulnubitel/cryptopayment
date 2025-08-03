// Message types for blockchain client communication

export interface GetInfo {
	type: "getInfo";
}

export interface GetBlockHash {
	type: "getBlockHash";
	payload: {
		height: number;
	};
}

export interface GetBlock {
	type: "getBlock";
	payload: {
		id: string | number;
	};
}

export interface GetAccountInfo {
	type: "getAccountInfo";
	payload: {
		descriptor: string;
		details?: "basic" | "tokens" | "tokenBalances" | "txids" | "txs";
		tokens?: "derived" | "used" | "nonzero";
		page?: number;
		pageSize?: number;
		from?: number;
		to?: number;
		contractFilter?: string;
		gap?: number;
		marker?: {
			ledger: number;
			seq: number;
		};
		cursor?: string;
	};
}

export interface GetAccountUtxo {
	type: "getAccountUtxo";
	payload: {
		descriptor: string;
		confirmed?: boolean;
	};
}

export interface GetTransaction {
	type: "getTransaction";
	payload:
		| {
				txid: string;
		  }
		| string;
}

export interface GetTransactionHex {
	type: "getTransactionHex";
	payload:
		| {
				txid: string;
		  }
		| string;
}

export interface GetAccountBalanceHistory {
	type: "getAccountBalanceHistory";
	payload: {
		descriptor: string;
		from?: number;
		to?: number;
		currencies?: string[];
		gap?: number;
		groupBy?: number;
	};
}

export interface GetCurrentFiatRates {
	type: "getCurrentFiatRates";
	payload: {
		currencies?: string[];
	};
}

export interface GetFiatRatesForTimestamps {
	type: "getFiatRatesForTimestamps";
	payload: {
		currencies?: string[];
		timestamps: number[];
	};
}

export interface GetFiatRatesTickersList {
	type: "getFiatRatesTickersList";
	payload: {
		timestamp?: number;
	};
}

export interface EstimateFee {
	type: "estimateFee";
	payload: {
		blocks?: number[];
		specific?: {
			conservative?: boolean;
			txsize?: number;
			from?: string;
			to?: string;
			data?: string;
		};
	};
}

export interface PushTransaction {
	type: "pushTransaction";
	payload:
		| {
				hex: string;
		  }
		| string;
}

export interface Subscribe {
	type: "subscribe";
	payload: { type: "accounts"; accounts: import("./blockchain").SubscriptionAccountInfo[] } | { type: "addresses"; addresses: string[] } | { type: "block" } | { type: "fiatRates"; currency?: string } | { type: "mempool" };
}

export interface Unsubscribe {
	type: "unsubscribe";
	payload: { type: "accounts"; accounts?: import("./blockchain").SubscriptionAccountInfo[] } | { type: "addresses"; addresses?: string[] } | { type: "block" } | { type: "fiatRates" } | { type: "mempool" };
}

export interface RpcCall {
	type: "rpcCall";
	payload: {
		method: string;
		params: any[];
	};
}

export interface Connect {
	type: "connect";
}

export interface Disconnect {
	type: "disconnect";
}

export interface Handshake {
	type: "handshake";
	settings?: any;
}

export type Message =
	| GetInfo
	| GetBlockHash
	| GetBlock
	| GetAccountInfo
	| GetAccountUtxo
	| GetTransaction
	| GetTransactionHex
	| GetAccountBalanceHistory
	| GetCurrentFiatRates
	| GetFiatRatesForTimestamps
	| GetFiatRatesTickersList
	| EstimateFee
	| PushTransaction
	| Subscribe
	| Unsubscribe
	| RpcCall
	| Connect
	| Disconnect
	| Handshake;
