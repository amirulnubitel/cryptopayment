import type { BlockbookServerInfo, BlockbookAccountInfo, BlockbookTransaction, BlockbookUtxo, BlockbookEstimateFee, BlockNotification, AddressNotification, FiatRatesNotification, MempoolTransactionNotification } from "../../types/blockbook";
import type { AccountInfoParams, AccountBalanceHistoryParams, EstimateFeeParams, GetCurrentFiatRatesParams, GetFiatRatesForTimestampsParams, GetFiatRatesTickersListParams, RpcCallParams } from "../../types/params";
import { BaseWorker } from "../BaseWorker";

// Import BlockbookAPI class directly
import { CustomError } from "../../types/errors";

export interface BlockbookAPIOptions {
	url: string;
	agent?: any;
	headers?: Record<string, string>;
	timeout?: number;
}

// Simple WebSocket API implementation
class BlockbookAPI {
	private ws?: WebSocket;
	private options: BlockbookAPIOptions;
	private messageId = 0;
	private pendingMessages = new Map<string | number, any>();

	constructor(options: BlockbookAPIOptions) {
		this.options = { timeout: 30000, ...options };
	}

	async connect(): Promise<void> {
		return new Promise((resolve, reject) => {
			try {
				let wsUrl = this.options.url;
				if (wsUrl.startsWith("http")) {
					wsUrl = wsUrl.replace("http", "ws");
				}
				if (!wsUrl.endsWith("/websocket")) {
					const suffix = wsUrl.endsWith("/") ? "websocket" : "/websocket";
					wsUrl += suffix;
				}

				if (typeof WebSocket !== "undefined") {
					this.ws = new WebSocket(wsUrl);
				} else {
					const WS = require("ws");
					this.ws = new WS(wsUrl);
				}

				if (!this.ws) {
					throw new Error("Failed to create WebSocket");
				}

				this.ws.onopen = () => resolve();
				this.ws.onerror = (error) => reject(new CustomError("websocket_error_message", String(error)));
				this.ws.onclose = () => this.cleanup();
			} catch (error) {
				reject(new CustomError("websocket_error_message", error instanceof Error ? error.message : String(error)));
			}
		});
	}

	disconnect() {
		if (this.ws) {
			this.ws.close();
			this.ws = undefined;
		}
		this.cleanup();
	}

	isConnected(): boolean {
		return this.ws?.readyState === 1;
	}

	private cleanup() {
		this.pendingMessages.clear();
	}

	private async sendMessage(method: string, params: any = {}): Promise<any> {
		if (!this.isConnected()) {
			throw new CustomError("websocket_not_initialized");
		}

		const id = (++this.messageId).toString();
		const message = { id, method, params };

		return new Promise((resolve, reject) => {
			const timeout = setTimeout(() => {
				this.pendingMessages.delete(id);
				reject(new CustomError("websocket_timeout"));
			}, this.options.timeout || 30000);

			this.pendingMessages.set(id, { resolve, reject, timeout });

			if (this.ws) {
				this.ws.send(JSON.stringify(message));
			}
		});
	}

	// API Methods - simplified implementations
	async getServerInfo(): Promise<any> {
		return this.sendMessage("getInfo");
	}

	async getBlockHash(height: number): Promise<{ hash: string }> {
		return this.sendMessage("getBlockHash", { height });
	}

	async getBlock(id: string | number): Promise<any> {
		return this.sendMessage("getBlock", { id: id.toString() });
	}

	async getAccountInfo(params: AccountInfoParams): Promise<any> {
		return this.sendMessage("getAccountInfo", params);
	}

	async getAccountUtxo(descriptor: string): Promise<any[]> {
		return this.sendMessage("getAccountUtxo", { descriptor });
	}

	async getTransaction(txid: string): Promise<any> {
		return this.sendMessage("getTransaction", { txid });
	}

	async pushTransaction(hex: string): Promise<{ result: string }> {
		return this.sendMessage("sendTransaction", { hex });
	}

	async estimateFee(params: EstimateFeeParams): Promise<any> {
		return this.sendMessage("estimateFee", params);
	}

	async rpcCall(params: RpcCallParams): Promise<any> {
		return this.sendMessage("rpcCall", params);
	}

	async getCurrentFiatRates(params: GetCurrentFiatRatesParams): Promise<any> {
		return this.sendMessage("getCurrentFiatRates", params);
	}

	async getAccountBalanceHistory(params: AccountBalanceHistoryParams): Promise<any> {
		return this.sendMessage("getBalanceHistory", params);
	}

	async getFiatRatesForTimestamps(params: GetFiatRatesForTimestampsParams): Promise<any> {
		return this.sendMessage("getFiatRatesForTimestamps", params);
	}

	async getFiatRatesTickersList(params: GetFiatRatesTickersListParams): Promise<any> {
		return this.sendMessage("getFiatRatesTickersList", params);
	}

	// Subscription methods - simplified
	async subscribeAddresses(addresses: string[]): Promise<{ subscribed: boolean }> {
		return this.sendMessage("subscribeAddresses", { addresses });
	}

	async unsubscribeAddresses(): Promise<{ subscribed: boolean }> {
		return this.sendMessage("unsubscribeAddresses");
	}

	async subscribeBlock(): Promise<{ subscribed: boolean }> {
		return this.sendMessage("subscribeNewBlock");
	}

	async unsubscribeBlock(): Promise<{ subscribed: boolean }> {
		return this.sendMessage("unsubscribeNewBlock");
	}

	async subscribeFiatRates(currency?: string): Promise<{ subscribed: boolean }> {
		return this.sendMessage("subscribeFiatRates", { currency });
	}

	async unsubscribeFiatRates(): Promise<{ subscribed: boolean }> {
		return this.sendMessage("unsubscribeFiatRates");
	}

	async subscribeMempool(): Promise<{ subscribed: boolean }> {
		return this.sendMessage("subscribeNewTransaction");
	}

	async unsubscribeMempool(): Promise<{ subscribed: boolean }> {
		return this.sendMessage("unsubscribeNewTransaction");
	}
}

// Simplified blockbook worker implementation
export class BlockbookWorker extends BaseWorker<BlockbookAPI> {
	protected isConnected(api: BlockbookAPI | undefined): api is BlockbookAPI {
		return !!api && api.isConnected();
	}

	protected async tryConnect(url: string): Promise<BlockbookAPI> {
		const api = new BlockbookAPI({ url });
		await api.connect();
		return api;
	}

	disconnect() {
		if (this.api) {
			this.api.disconnect();
		}
		this.cleanup();
	}

	async getInfo() {
		const api = await this.connect();
		const info = await api.getServerInfo();
		return this.transformServerInfo(info);
	}

	async getBlockHash(height: number) {
		const api = await this.connect();
		const result = await api.getBlockHash(height);
		return result.hash;
	}

	async getBlock(id: string | number) {
		const api = await this.connect();
		return await api.getBlock(id);
	}

	async getAccountInfo(params: AccountInfoParams) {
		const api = await this.connect();
		const info = await api.getAccountInfo(params);
		return this.transformAccountInfo(info);
	}

	async getAccountUtxo(descriptor: string) {
		const api = await this.connect();
		const utxos = await api.getAccountUtxo(descriptor);
		return this.transformUtxos(utxos);
	}

	async getTransaction(txid: string) {
		const api = await this.connect();
		const tx = await api.getTransaction(txid);
		return this.transformTransaction(tx);
	}

	async getTransactionHex(txid: string) {
		const api = await this.connect();
		const tx = await api.getTransaction(txid);
		return tx.hex || "";
	}

	async estimateFee(params: EstimateFeeParams) {
		const api = await this.connect();
		const fees = await api.estimateFee(params);
		return this.transformEstimateFee(fees);
	}

	async pushTransaction(hex: string) {
		const api = await this.connect();
		const result = await api.pushTransaction(hex);
		return result.result || result;
	}

	async getAccountBalanceHistory(params: AccountBalanceHistoryParams) {
		const api = await this.connect();
		return await api.getAccountBalanceHistory(params);
	}

	async getCurrentFiatRates(params: GetCurrentFiatRatesParams) {
		const api = await this.connect();
		return await api.getCurrentFiatRates(params);
	}

	async getFiatRatesForTimestamps(params: GetFiatRatesForTimestampsParams) {
		const api = await this.connect();
		return await api.getFiatRatesForTimestamps(params);
	}

	async getFiatRatesTickersList(params: GetFiatRatesTickersListParams) {
		const api = await this.connect();
		return await api.getFiatRatesTickersList(params);
	}

	async rpcCall(params: RpcCallParams) {
		const api = await this.connect();
		return await api.rpcCall(params);
	}

	async subscribe(type: string, params?: any) {
		const api = await this.connect();

		switch (type) {
			case "addresses":
				return await api.subscribeAddresses(params.addresses);
			case "block":
				return await api.subscribeBlock();
			case "fiatRates":
				return await api.subscribeFiatRates(params.currency);
			case "mempool":
				return await api.subscribeMempool();
			default:
				throw new Error(`Unknown subscription type: ${type}`);
		}
	}

	async unsubscribe(type: string, params?: any) {
		const api = await this.connect();

		switch (type) {
			case "addresses":
				return await api.unsubscribeAddresses();
			case "block":
				return await api.unsubscribeBlock();
			case "fiatRates":
				return await api.unsubscribeFiatRates();
			case "mempool":
				return await api.unsubscribeMempool();
			default:
				return { subscribed: false };
		}
	}

	// Transform methods to convert blockbook format to our format
	private transformServerInfo(info: BlockbookServerInfo) {
		return {
			url: "",
			name: info.name,
			shortcut: info.shortcut,
			testnet: info.testnet,
			version: info.version,
			decimals: info.decimals,
			blockHeight: info.bestHeight,
			blockHash: info.bestHash,
			network: info.shortcut,
		};
	}

	private transformAccountInfo(info: BlockbookAccountInfo) {
		// Transform blockbook account info to our format
		return {
			descriptor: info.address,
			balance: info.balance,
			availableBalance: info.balance,
			empty: info.balance === "0",
			history: {
				total: info.txs,
				unconfirmed: info.unconfirmedTxs,
				transactions: info.transactions?.map((tx) => this.transformTransaction(tx)),
			},
			tokens: info.tokens?.map((token) => ({
				type: token.type,
				standard: token.type,
				contract: token.contract || "",
				balance: token.balance,
				name: token.name,
				symbol: token.symbol,
				decimals: token.decimals || 0,
			})),
		};
	}

	private transformTransaction(tx: BlockbookTransaction) {
		// Transform blockbook transaction to our format
		return {
			type: this.getTransactionType(tx),
			txid: tx.txid,
			hex: tx.hex,
			blockTime: tx.blockTime,
			blockHeight: tx.blockHeight,
			blockHash: tx.blockHash,
			lockTime: tx.lockTime,
			amount: tx.value || "0",
			fee: tx.fees || "0",
			targets: this.transformTargets(tx.vout),
			tokens:
				tx.tokenTransfers?.map((transfer) => ({
					type: transfer.type as any,
					amount: transfer.value || "0",
					contract: transfer.contract || "",
					name: transfer.name,
					symbol: transfer.symbol,
					decimals: transfer.decimals || 0,
					from: transfer.from,
					to: transfer.to,
				})) || [],
			internalTransfers:
				tx.internalTransfers?.map((transfer) => ({
					type: transfer.type as any,
					amount: transfer.value,
					from: transfer.from,
					to: transfer.to,
				})) || [],
			details: {
				vin: tx.vin.map((vin) => ({
					...vin,
					isAccountOwned: false,
				})),
				vout: tx.vout.map((vout) => ({
					...vout,
					isAccountOwned: false,
				})),
				size: tx.size || 0,
				totalInput: tx.valueIn || "0",
				totalOutput: tx.value || "0",
			},
			ethereumSpecific: tx.ethereumSpecific,
			vsize: tx.vsize,
			feeRate: tx.fees && tx.size ? (parseInt(tx.fees) / tx.size).toString() : undefined,
		};
	}

	private transformUtxos(utxos: BlockbookUtxo[]) {
		return utxos.map((utxo) => ({
			txid: utxo.txid,
			vout: utxo.vout,
			amount: utxo.value,
			blockHeight: utxo.height || 0,
			address: utxo.address || "",
			path: utxo.path || "",
			confirmations: utxo.confirmations,
			coinbase: utxo.coinbase,
		}));
	}

	private transformEstimateFee(fees: BlockbookEstimateFee | BlockbookEstimateFee[]) {
		const feeArray = Array.isArray(fees) ? fees : [fees];
		return feeArray.map((fee) => ({
			feePerUnit: fee.result,
		}));
	}

	private transformTargets(vouts: any[]) {
		return vouts.map((vout, index) => ({
			n: index,
			addresses: vout.addresses,
			isAddress: vout.isAddress,
			amount: vout.value,
		}));
	}

	private getTransactionType(tx: BlockbookTransaction): "sent" | "recv" | "self" | "unknown" {
		// Simple heuristic - in a real implementation this would be more sophisticated
		if (tx.vin.length > 0 && tx.vout.length > 0) {
			return "unknown";
		}
		return "unknown";
	}
}
