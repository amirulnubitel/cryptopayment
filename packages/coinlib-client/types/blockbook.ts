// Blockbook API types for blockchain communication

export interface BlockbookServerInfo {
	name: string;
	shortcut: string;
	decimals: number;
	version: string;
	bestHeight: number;
	bestHash: string;
	block0Hash: string;
	testnet: boolean;
	backend: {
		package: string;
		version: string;
		subversion: string;
		consensus: {
			chaintip: string;
			blocks: number;
		};
	};
}

export interface BlockbookBlock {
	hash: string;
	height: number;
	depth: number;
	version: number;
	merkleRoot: string;
	time: number;
	nonce: number;
	bits: string;
	difficulty: string;
	previousBlockHash?: string;
	nextBlockHash?: string;
	size: number;
	txCount: number;
	txs?: BlockbookTransaction[];
}

export interface BlockbookTransaction {
	txid: string;
	version: number;
	lockTime: number;
	vin: BlockbookVin[];
	vout: BlockbookVout[];
	blockHash?: string;
	blockHeight?: number;
	blockTime?: number;
	confirmations?: number;
	fees?: string;
	hex?: string;
	size?: number;
	vsize?: number;
	value?: string;
	valueIn?: string;
	coinbase?: string;
	ethereumSpecific?: {
		status: number;
		nonce: number;
		gasLimit: string;
		gasUsed?: string;
		gasPrice?: string;
		maxFeePerGas?: string;
		maxPriorityFeePerGas?: string;
		data?: string;
		parsedData?: {
			methodId: string;
			name: string;
			function?: string;
			inputs?: Array<{
				name: string;
				type: string;
				value: any;
			}>;
		};
	};
	tokenTransfers?: BlockbookTokenTransfer[];
	internalTransfers?: BlockbookInternalTransfer[];
}

export interface BlockbookVin {
	txid?: string;
	vout?: number;
	sequence?: number;
	n: number;
	addresses?: string[];
	isAddress: boolean;
	value?: string;
	hex?: string;
	coinbase?: string;
	scriptSig?: {
		hex: string;
		asm: string;
	};
}

export interface BlockbookVout {
	value: string;
	n: number;
	addresses?: string[];
	isAddress: boolean;
	hex?: string;
	scriptPubKey?: {
		hex: string;
		asm: string;
		type?: string;
	};
	spent?: boolean;
}

export interface BlockbookTokenTransfer {
	type: string;
	from?: string;
	to?: string;
	contract?: string;
	name?: string;
	symbol?: string;
	decimals?: number;
	value?: string;
	multiTokenValues?: Array<{
		id: string;
		value: string;
	}>;
}

export interface BlockbookInternalTransfer {
	type: string;
	from: string;
	to: string;
	value: string;
}

export interface BlockbookAccountInfo {
	page?: number;
	totalPages?: number;
	itemsOnPage?: number;
	address: string;
	balance: string;
	totalReceived: string;
	totalSent: string;
	unconfirmedBalance: string;
	unconfirmedTxs: number;
	txs: number;
	txids?: string[];
	transactions?: BlockbookTransaction[];
	usedTokens?: number;
	tokens?: BlockbookTokenInfo[];
	nonce?: string;
	additionalTokens?: number;
}

export interface BlockbookTokenInfo {
	type: string;
	name?: string;
	symbol?: string;
	contract?: string;
	transfers?: number;
	decimals?: number;
	balance?: string;
	totalReceived?: string;
	totalSent?: string;
}

export interface BlockbookUtxo {
	txid: string;
	vout: number;
	value: string;
	height?: number;
	confirmations: number;
	lockTime?: number;
	coinbase?: boolean;
	address?: string;
	path?: string;
}

export interface BlockbookEstimateFee {
	result: string;
}

export interface BlockNotification {
	height: number;
	hash: string;
}

export interface AddressNotification {
	address: string;
	tx: BlockbookTransaction;
}

export interface MempoolTransactionNotification {
	txid: string;
	hex: string;
}

export interface FiatRatesNotification {
	rates?: Record<string, number>;
	timestamp?: number;
}

// WebSocket request/response types
export interface BlockbookRequest {
	id: string | number;
	method: string;
	params?: any;
}

export interface BlockbookResponse {
	id: string | number;
	result?: any;
	error?: {
		message: string;
		code?: number;
	};
}

// Subscription types
export type BlockbookSubscription = "subscribeAddresses" | "unsubscribeAddresses" | "subscribeNewBlock" | "unsubscribeNewBlock" | "subscribeFiatRates" | "unsubscribeFiatRates" | "subscribeNewTransaction" | "unsubscribeNewTransaction";

export interface FilterRequestParams {
	scriptType?: "taproot-noordinals";
	M?: number;
	fromTimestamp?: number;
}

export type Send = (method: string, params?: any) => Promise<any>;
