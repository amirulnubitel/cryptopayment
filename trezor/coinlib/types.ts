/**
 * Type definitions for Coinlib SDK
 *
 * This file contains all the type definitions used throughout the SDK
 */

import type { NetworkType, SupportedCoinPaymentsSymbol, FeeLevel, TransactionStatus, BaseConfig } from "./network";

// Re-export network types
export { NetworkType, SupportedCoinPaymentsSymbol, FeeLevel, TransactionStatus, BaseConfig };

// Core result interfaces
export interface BalanceResult {
	confirmedBalance: string;
	unconfirmedBalance: string;
	sweepable: boolean;
}

export interface BaseSignedTransaction {
	id: string;
	amount: string;
	fee: string;
	fromAddress: string;
	toAddress: string;
	data: any;
}

export interface BaseUnsignedTransaction {
	id: string;
	amount: string;
	fee: string;
	fromAddress: string;
	toAddress: string;
	data: any;
}

export interface BaseBroadcastResult {
	id: string;
}

export interface BaseTransactionInfo {
	id: string;
	amount: string | null;
	fee: string | null;
	isExecuted: boolean;
	isConfirmed: boolean;
	confirmations: number;
	confirmationId: string | null;
	confirmationTimestamp: string | null;
	currentBlockNumber?: string | number;
	confirmationNumber?: string | number;
	fromAddress: string | null;
	toAddress: string | null;
	fromIndex: number | null;
	toIndex: number | null;
	data: any;
	status?: TransactionStatus;
	error?: string;
}

// Transaction history types
export interface TransactionHistoryItem {
	id: string;
	timestamp: string;
	amount: string;
	fee: string;
	fromAddress: string;
	toAddress: string;
	status: TransactionStatus;
	confirmations?: number;
	blockHeight?: number;
	blockHash?: string;
}

export interface TransactionHistoryResult {
	transactions: TransactionHistoryItem[];
	total: number;
	page: number;
	limit: number;
	totalPages: number;
}

export interface GetTransactionHistoryOptions {
	page?: number;
	limit?: number;
	direction?: "sent" | "received" | "all";
	from?: string;
	to?: string;
}

// Coin support information
export interface CoinSupportInfo {
	symbol: string;
	name: string;
	decimals: number;
	network: NetworkType;
	servers: string[];
	worker: string | (() => any);
	features?: {
		supportsMultisig?: boolean;
		supportsSegwit?: boolean;
		supportsRBF?: boolean;
		supportsTimelocks?: boolean;
		supportsTokens?: boolean;
	};
}

// Activity monitoring
export interface BalanceActivity {
	type: "in" | "out";
	address: string;
	amount: string;
	externalId: string;
	confirmations: number;
	extraId?: string;
	timestamp?: string;
	txid?: string;
}

// Wallet generation types
export interface GeneratedWallet {
	currency: string;
	name: string;
	address: string;
	privateKey?: string;
	publicKey?: string;
	mnemonic?: string;
	derivationPath?: string;
	network: string;
	extraId?: string;
	wif?: string;
	keyPair?: any;
}

// Transaction building types
export interface TransactionRequest {
	fromIndex: number;
	toAddress: string;
	amount: string;
	symbol: SupportedCoinPaymentsSymbol;
	feeRate?: number | string;
	extraId?: string;
	memo?: string;
	data?: any;
}

export interface TransactionDetails {
	txid: string;
	currency: string;
	network: string;
	status: "pending" | "confirmed" | "failed" | "not_found";
	confirmations: number;
	amount?: string;
	fromAddress?: string;
	toAddress?: string;
	fee?: string;
	blockHeight?: number;
	blockHash?: string;
	timestamp?: string;
	error?: string;
	data?: any;
}

export interface TransactionCheckRequest {
	transactions: Array<{
		txid: string;
		currency: SupportedCoinPaymentsSymbol;
	}>;
}

// Fee estimation types
export interface FeeEstimate {
	fee: string;
	feeRate: string;
	fromAddress: string;
	estimatedSize?: number;
	feeLevel?: FeeLevel;
}

// Address validation types
export interface AddressValidation {
	isValid: boolean;
	address: string;
	normalizedAddress?: string;
	addressType?: string;
	network?: NetworkType;
	warning?: string;
}

// Payport types (for coins that require destination tags)
export interface Payport {
	address: string;
	extraId?: string;
	memo?: string;
}

// UTXO types (for Bitcoin-like coins)
export interface UTXO {
	txid: string;
	vout: number;
	amount: string;
	scriptPubKey: string;
	confirmations: number;
	address?: string;
	height?: number;
}

// Token types (for smart contract platforms)
export interface TokenInfo {
	contractAddress: string;
	symbol: string;
	name: string;
	decimals: number;
	balance?: string;
	type?: "ERC20" | "BEP20" | "TRC20" | "SPL";
}

// Event types for real-time monitoring
export interface BlockEvent {
	height: number;
	hash: string;
	timestamp: number;
}

export interface TransactionEvent {
	txid: string;
	address: string;
	amount: string;
	confirmations: number;
	type: "in" | "out";
}

// Payment interface
export interface PaymentsInterface {
	getPayport(index: number): Promise<Payport>;
	getBalance(payport: Payport): Promise<BalanceResult>;
	createTransaction(fromIndex: number, to: any, amount: string, options?: any): Promise<BaseUnsignedTransaction>;
	signTransaction(unsignedTx: BaseUnsignedTransaction): Promise<BaseSignedTransaction>;
	broadcastTransaction(signedTx: BaseSignedTransaction): Promise<BaseBroadcastResult>;
	getTransactionInfo(txid: string, options?: any): Promise<BaseTransactionInfo>;
	getTransactionHistory?(address: string, options?: GetTransactionHistoryOptions): Promise<TransactionHistoryResult>;
	isValidAddress(address: string): boolean;
	validateAddress?(address: string): AddressValidation;
	estimateFee?(fromIndex: number, to: string, amount: string, options?: any): Promise<FeeEstimate>;
	getUTXOs?(address: string): Promise<UTXO[]>;
	getTokenInfo?(contractAddress: string): Promise<TokenInfo>;
	init?(): Promise<void>;
	destroy?(): Promise<void>;
	getFullConfig?(): any;
	getKeyPair?(index: number): any;
	getHotSignatory?(): any;
	getDepositSignatory?(): any;
	getPrivateKey?(index: number): Promise<string>;
	getPublicKey?(index: number): string;
	deriveAddress?(index: number): string;
}

// Configuration types
export interface NetworkSettings {
	servers: string[];
	timeout?: number;
	retries?: number;
	proxy?: string;
	debug?: boolean;
}

export interface WalletConfig extends BaseConfig {
	mnemonic?: string;
	passphrase?: string;
	derivationPath?: string;
	networks?: Record<SupportedCoinPaymentsSymbol, NetworkSettings>;
}

// Error types
export interface CoinlibError extends Error {
	code: string;
	coin?: SupportedCoinPaymentsSymbol;
	context?: any;
}

// Utility types
export type AutoFeeLevels = FeeLevel;
export type TransactionDirection = "sent" | "received" | "all";
export type AddressType = "legacy" | "segwit" | "native_segwit" | "taproot";

// Event listener types
export interface CoinlibEvents {
	balance: (data: BalanceActivity) => void;
	transaction: (data: TransactionEvent) => void;
	block: (data: BlockEvent) => void;
	connected: (coin: SupportedCoinPaymentsSymbol) => void;
	disconnected: (coin: SupportedCoinPaymentsSymbol) => void;
	error: (error: CoinlibError) => void;
}

// API response wrappers
export interface ApiResponse<T> {
	success: boolean;
	data?: T;
	error?: string;
	timestamp: number;
}

export interface PaginatedResponse<T> {
	items: T[];
	page: number;
	limit: number;
	total: number;
	totalPages: number;
	hasNext: boolean;
	hasPrevious: boolean;
}

// Multi-coin operations
export interface MultiCoinBalance {
	[coin: string]: BalanceResult & { coin: SupportedCoinPaymentsSymbol };
}

export interface MultiCoinTransaction {
	[coin: string]: TransactionHistoryResult & { coin: SupportedCoinPaymentsSymbol };
}

// Backup and recovery types
export interface WalletBackup {
	mnemonic: string;
	passphrase?: string;
	addresses: Record<SupportedCoinPaymentsSymbol, string[]>;
	metadata: {
		version: string;
		timestamp: number;
		network: NetworkType;
	};
}

// Testing and development types
export interface TestnetFaucet {
	coin: SupportedCoinPaymentsSymbol;
	url: string;
	instructions: string;
}

// Exchange and conversion types
export interface ConversionRate {
	from: SupportedCoinPaymentsSymbol;
	to: SupportedCoinPaymentsSymbol;
	rate: number;
	timestamp: number;
	source: string;
}

// Smart contract interaction types
export interface ContractCall {
	contractAddress: string;
	methodName: string;
	parameters: any[];
	gasLimit?: number;
	gasPrice?: string;
}

export interface ContractEvent {
	contractAddress: string;
	eventName: string;
	data: any;
	blockNumber: number;
	transactionHash: string;
}

// Staking types (for PoS coins)
export interface StakingInfo {
	delegatedAmount: string;
	rewards: string;
	validator?: string;
	status: "active" | "inactive" | "pending";
}

// Cross-chain types
export interface CrossChainTransfer {
	fromChain: SupportedCoinPaymentsSymbol;
	toChain: SupportedCoinPaymentsSymbol;
	amount: string;
	bridgeAddress: string;
	estimatedTime: number;
	fees: {
		bridgeFee: string;
		networkFee: string;
	};
}
