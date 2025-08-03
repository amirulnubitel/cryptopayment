import WebSocket from "ws";
import { BaseWebsocket } from "../BaseWebsocket";
import { CustomError } from "../../types/errors";
import type { BlockbookServerInfo, BlockbookAccountInfo, BlockbookTransaction, BlockbookUtxo, BlockbookEstimateFee, BlockNotification, AddressNotification, FiatRatesNotification, MempoolTransactionNotification } from "../../types/blockbook";
import type { AccountInfoParams, AccountBalanceHistoryParams, EstimateFeeParams, GetCurrentFiatRatesParams, GetFiatRatesForTimestampsParams, GetFiatRatesTickersListParams, RpcCallParams } from "../../types/params";

interface BlockbookEvents {
	block: [BlockNotification];
	mempool: [MempoolTransactionNotification];
	notification: [AddressNotification];
	fiatRates: [FiatRatesNotification];
	disconnected: [boolean];
}

export interface BlockbookAPIOptions {
	url: string;
	timeout?: number;
	pingTimeout?: number;
	keepAlive?: number;
	agent?: any;
	headers?: Record<string, string>;
}

export type Send = (method: string, params?: any) => Promise<any>;

export class BlockbookAPI extends BaseWebsocket<BlockbookEvents> {
	constructor(options: BlockbookAPIOptions) {
		super(options);
	}

	protected createWebsocket(): WebSocket {
		// URL validation and transformation
		let { url } = this.options;
		if (typeof url !== "string") {
			throw new CustomError("websocket_no_url");
		}

		// Convert HTTP to WebSocket URL
		if (url.startsWith("http")) {
			url = url.replace("http", "ws");
		}

		// Ensure websocket endpoint
		if (!url.endsWith("/websocket")) {
			const suffix = url.endsWith("/") ? "websocket" : "/websocket";
			url += suffix;
		}

		return this.initWebsocket({
			url,
			agent: this.options.agent,
			headers: {
				"User-Agent": "Coinlib Client 2025",
				...this.options.headers,
			},
		});
	}

	protected ping(): Promise<any> {
		return this.getBlockHash(1);
	}

	send: Send = (method: string, params = {}) => this.sendMessage({ method, params });

	// Server Info Methods
	getServerInfo(): Promise<BlockbookServerInfo> {
		return this.send("getInfo");
	}

	// Block Methods
	getBlockHash(block: number): Promise<{ hash: string }> {
		return this.send("getBlockHash", { height: block });
	}

	getBlock(block: number | string): Promise<any> {
		return this.send("getBlock", { id: `${block}` });
	}

	getBlockFilter(blockHash: string, filterParams?: { scriptType?: string }): Promise<any> {
		return this.send("getBlockFilter", {
			blockHash,
			scriptType: "taproot-noordinals",
			...filterParams,
		});
	}

	getBlockFiltersBatch(bestKnownBlockHash: string, pageSize?: number, filterParams?: { scriptType?: string }): Promise<any> {
		return this.send("getBlockFiltersBatch", {
			bestKnownBlockHash,
			pageSize,
			scriptType: "taproot-noordinals",
			...filterParams,
		});
	}

	getMempoolFilters(fromTimestamp?: number, filterParams?: { scriptType?: string }): Promise<any> {
		return this.send("getMempoolFilters", {
			fromTimestamp,
			scriptType: "taproot-noordinals",
			...filterParams,
		});
	}

	// Account Methods
	getAccountInfo(payload: AccountInfoParams): Promise<BlockbookAccountInfo> {
		return this.send("getAccountInfo", payload);
	}

	getAccountUtxo(descriptor: string): Promise<BlockbookUtxo[]> {
		return this.send("getAccountUtxo", { descriptor });
	}

	getAccountBalanceHistory(payload: AccountBalanceHistoryParams): Promise<any> {
		return this.send("getBalanceHistory", payload);
	}

	// Transaction Methods
	getTransaction(txid: string): Promise<BlockbookTransaction> {
		return this.send("getTransaction", { txid });
	}

	pushTransaction(hex: string): Promise<{ result: string }> {
		return this.send("sendTransaction", { hex });
	}

	// Fee Methods
	estimateFee(payload: EstimateFeeParams): Promise<BlockbookEstimateFee | BlockbookEstimateFee[]> {
		return this.send("estimateFee", payload);
	}

	// RPC Methods
	rpcCall(payload: RpcCallParams): Promise<any> {
		return this.send("rpcCall", payload);
	}

	// Fiat Rate Methods
	getCurrentFiatRates(payload: GetCurrentFiatRatesParams): Promise<any> {
		return this.send("getCurrentFiatRates", payload);
	}

	getFiatRatesForTimestamps(payload: GetFiatRatesForTimestampsParams): Promise<any> {
		return this.send("getFiatRatesForTimestamps", payload);
	}

	getFiatRatesTickersList(payload: GetFiatRatesTickersListParams): Promise<any> {
		return this.send("getFiatRatesTickersList", payload);
	}

	// Subscription Methods
	subscribeAddresses(addresses: string[]): Promise<{ subscribed: boolean }> {
		this.removeSubscription("notification");
		this.addSubscription("notification", (result: AddressNotification) => this.emit("notification", result));
		return this.send("subscribeAddresses", { addresses });
	}

	unsubscribeAddresses(): Promise<{ subscribed: boolean }> {
		const index = this.removeSubscription("notification");
		return index >= 0 ? this.send("unsubscribeAddresses") : Promise.resolve({ subscribed: false });
	}

	subscribeBlock(): Promise<{ subscribed: boolean }> {
		this.removeSubscription("block");
		this.addSubscription("block", (result: BlockNotification) => this.emit("block", result));
		return this.send("subscribeNewBlock");
	}

	unsubscribeBlock(): Promise<{ subscribed: boolean }> {
		const index = this.removeSubscription("block");
		return index >= 0 ? this.send("unsubscribeNewBlock") : Promise.resolve({ subscribed: false });
	}

	subscribeFiatRates(currency?: string): Promise<{ subscribed: boolean }> {
		this.removeSubscription("fiatRates");
		this.addSubscription("fiatRates", (result: FiatRatesNotification) => this.emit("fiatRates", result));
		return this.send("subscribeFiatRates", { currency });
	}

	unsubscribeFiatRates(): Promise<{ subscribed: boolean }> {
		const index = this.removeSubscription("fiatRates");
		return index >= 0 ? this.send("unsubscribeFiatRates") : Promise.resolve({ subscribed: false });
	}

	subscribeMempool(): Promise<{ subscribed: boolean }> {
		this.removeSubscription("mempool");
		this.addSubscription("mempool", (result: MempoolTransactionNotification) => this.emit("mempool", result));
		return this.send("subscribeNewTransaction");
	}

	unsubscribeMempool(): Promise<{ subscribed: boolean }> {
		const index = this.removeSubscription("mempool");
		return index >= 0 ? this.send("unsubscribeNewTransaction") : Promise.resolve({ subscribed: false });
	}
}
