export interface ApiResponse<T = any> {
	success: boolean;
	data?: T;
	error?: string;
	message?: string;
	timestamp: string;
}

export interface PaginationParams {
	page?: number;
	limit?: number;
	sortBy?: string;
	sortOrder?: "asc" | "desc";
}

export interface CreateWalletRequest {
	coinSymbol: string;
	addressType?: string;
	seed?: string;
	passphrase?: string;
}

export interface CreateWalletResponse {
	address: string;
	privateKey?: string;
	publicKey?: string;
	seed?: string;
	derivationPath?: string;
}

export interface SendPaymentRequest {
	fromAddress: string;
	toAddress: string;
	amount: string;
	coinSymbol: string;
	privateKey?: string;
	fee?: string;
	memo?: string;
}

export interface SendPaymentResponse {
	txId: string;
	txHash: string;
	fee: string;
	amount: string;
	fromAddress: string;
	toAddress: string;
	confirmations: number;
	status: "pending" | "confirmed" | "failed";
}

export interface BalanceResponse {
	confirmedBalance: string;
	unconfirmedBalance: string;
	totalBalance: string;
	address: string;
	coinSymbol: string;
}

export interface TransactionHistoryParams extends PaginationParams {
	address: string;
	coinSymbol: string;
	startDate?: string;
	endDate?: string;
}

export interface TransactionInfo {
	txId: string;
	txHash: string;
	amount: string;
	fee: string;
	fromAddress: string;
	toAddress: string;
	confirmations: number;
	status: "pending" | "confirmed" | "failed";
	timestamp: string;
	blockHeight?: number;
	memo?: string;
}

export interface ValidationError {
	field: string;
	message: string;
	value?: any;
}
