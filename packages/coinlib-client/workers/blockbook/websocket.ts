import type { BlockbookServerInfo, BlockbookAccountInfo, BlockbookTransaction, BlockbookUtxo, BlockbookEstimateFee, BlockbookRequest, BlockbookResponse, BlockNotification, AddressNotification, FiatRatesNotification, MempoolTransactionNotification } from "../../types/blockbook";
import type { AccountInfoParams, AccountBalanceHistoryParams, EstimateFeeParams, GetCurrentFiatRatesParams, GetFiatRatesForTimestampsParams, GetFiatRatesTickersListParams, RpcCallParams } from "../../types/params";
import { CustomError } from "../../types/errors";

export interface BlockbookAPIOptions {
	url: string;
	agent?: any;
	headers?: Record<string, string>;
	timeout?: number;
}

interface PendingMessage {
	id: string | number;
	resolve: (value: any) => void;
	reject: (error: any) => void;
	timeout?: NodeJS.Timeout;
}

export class BlockbookAPI {
	private ws?: WebSocket;
	private options: BlockbookAPIOptions;
	private messageId = 0;
	private pendingMessages = new Map<string | number, PendingMessage>();
	private subscriptions = new Map<string, (data: any) => void>();
	private reconnectTimer?: NodeJS.Timeout;
	private pingTimer?: NodeJS.Timeout;

	constructor(options: BlockbookAPIOptions) {
		this.options = {
			timeout: 30000,
			...options,
		};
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

				// For Node.js environment, we'd use 'ws' package
				// For browser, we use the native WebSocket
				if (typeof WebSocket !== "undefined") {
					this.ws = new WebSocket(wsUrl);
				} else {
					// In Node.js environment, you'd need to import 'ws'
					const WS = require("ws");
					this.ws = new WS(wsUrl);
				}

				if (!this.ws) {
					throw new Error("Failed to create WebSocket");
				}

				this.ws.onopen = () => {
					this.startPing();
					resolve();
				};

				this.ws.onmessage = (event) => {
					this.handleMessage(event.data);
				};

				this.ws.onerror = (error) => {
					reject(new CustomError("websocket_error_message", error instanceof Error ? error.message : String(error)));
				};

				this.ws.onclose = () => {
					this.cleanup();
					this.scheduleReconnect();
				};

				setTimeout(() => {
					if (this.ws?.readyState !== 1) {
						reject(new CustomError("websocket_timeout"));
					}
				}, this.options.timeout || 30000);
			} catch (error) {
				reject(new CustomError("websocket_error_message", error instanceof Error ? error.message : String(error)));
			}
		});
	}

	disconnect() {
		if (this.reconnectTimer) {
			clearTimeout(this.reconnectTimer);
		}
		if (this.pingTimer) {
			clearTimeout(this.pingTimer);
		}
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
		// Reject all pending messages
		for (const pending of this.pendingMessages.values()) {
			if (pending.timeout) {
				clearTimeout(pending.timeout);
			}
			pending.reject(new CustomError("websocket_error_message", "Connection closed"));
		}
		this.pendingMessages.clear();
		this.subscriptions.clear();
	}

	private scheduleReconnect() {
		if (!this.reconnectTimer) {
			this.reconnectTimer = setTimeout(() => {
				this.reconnectTimer = undefined;
				if (!this.isConnected()) {
					this.connect().catch(() => {
						// Retry again
						this.scheduleReconnect();
					});
				}
			}, 5000);
		}
	}

	private startPing() {
		if (this.pingTimer) {
			clearTimeout(this.pingTimer);
		}
		this.pingTimer = setTimeout(() => {
			if (this.isConnected()) {
				this.getBlockHash(1)
					.then(() => {
						this.startPing();
					})
					.catch(() => {
						// Connection might be dead, close it
						this.disconnect();
					});
			}
		}, 60000); // Ping every minute
	}

	private handleMessage(data: string) {
		try {
			const message: BlockbookResponse = JSON.parse(data);

			// Check if this is a response to a pending request
			const pending = this.pendingMessages.get(message.id);
			if (pending) {
				this.pendingMessages.delete(message.id);
				if (pending.timeout) {
					clearTimeout(pending.timeout);
				}

				if (message.error) {
					pending.reject(new CustomError("websocket_error_message", message.error.message));
				} else {
					pending.resolve(message.result);
				}
				return;
			}

			// Check if this is a subscription notification
			// In a real implementation, you'd handle different subscription types
			// For now, we'll emit events based on the message structure
			if (message.result) {
				this.handleSubscriptionMessage(message.result);
			}
		} catch (error) {
			// Ignore malformed messages
		}
	}

	private handleSubscriptionMessage(data: any) {
		// Handle different types of subscription messages
		if (data.height && data.hash) {
			// Block notification
			this.emit("block", data as BlockNotification);
		} else if (data.address && data.tx) {
			// Address notification
			this.emit("notification", data as AddressNotification);
		} else if (data.rates) {
			// Fiat rates notification
			this.emit("fiatRates", data as FiatRatesNotification);
		} else if (data.txid && data.hex) {
			// Mempool notification
			this.emit("mempool", data as MempoolTransactionNotification);
		}
	}

	private emit(event: string, data: any) {
		const callback = this.subscriptions.get(event);
		if (callback) {
			callback(data);
		}
	}

	private async sendMessage(method: string, params: any = {}): Promise<any> {
		if (!this.isConnected()) {
			throw new CustomError("websocket_not_initialized");
		}

		const id = (++this.messageId).toString();
		const message: BlockbookRequest = {
			id,
			method,
			params,
		};

		return new Promise((resolve, reject) => {
			const timeout = setTimeout(() => {
				this.pendingMessages.delete(id);
				reject(new CustomError("websocket_timeout"));
			}, this.options.timeout || 30000);

			this.pendingMessages.set(id, {
				id,
				resolve,
				reject,
				timeout,
			});

			this.ws!.send(JSON.stringify(message));
		});
	}

	// API Methods
	async getServerInfo(): Promise<BlockbookServerInfo> {
		return this.sendMessage("getInfo");
	}

	async getBlockHash(height: number): Promise<{ hash: string }> {
		return this.sendMessage("getBlockHash", { height });
	}

	async getBlock(id: string | number): Promise<any> {
		return this.sendMessage("getBlock", { id: id.toString() });
	}

	async getAccountInfo(params: AccountInfoParams): Promise<BlockbookAccountInfo> {
		return this.sendMessage("getAccountInfo", params);
	}

	async getAccountUtxo(descriptor: string): Promise<BlockbookUtxo[]> {
		return this.sendMessage("getAccountUtxo", { descriptor });
	}

	async getTransaction(txid: string): Promise<BlockbookTransaction> {
		return this.sendMessage("getTransaction", { txid });
	}

	async pushTransaction(hex: string): Promise<{ result: string }> {
		return this.sendMessage("sendTransaction", { hex });
	}

	async estimateFee(params: EstimateFeeParams): Promise<BlockbookEstimateFee> {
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

	// Subscription methods
	async subscribeAddresses(addresses: string[]): Promise<{ subscribed: boolean }> {
		this.subscriptions.set("notification", (data) => this.emit("notification", data));
		return this.sendMessage("subscribeAddresses", { addresses });
	}

	async unsubscribeAddresses(): Promise<{ subscribed: boolean }> {
		this.subscriptions.delete("notification");
		return this.sendMessage("unsubscribeAddresses");
	}

	async subscribeBlock(): Promise<{ subscribed: boolean }> {
		this.subscriptions.set("block", (data) => this.emit("block", data));
		return this.sendMessage("subscribeNewBlock");
	}

	async unsubscribeBlock(): Promise<{ subscribed: boolean }> {
		this.subscriptions.delete("block");
		return this.sendMessage("unsubscribeNewBlock");
	}

	async subscribeFiatRates(currency?: string): Promise<{ subscribed: boolean }> {
		this.subscriptions.set("fiatRates", (data) => this.emit("fiatRates", data));
		return this.sendMessage("subscribeFiatRates", { currency });
	}

	async unsubscribeFiatRates(): Promise<{ subscribed: boolean }> {
		this.subscriptions.delete("fiatRates");
		return this.sendMessage("unsubscribeFiatRates");
	}

	async subscribeMempool(): Promise<{ subscribed: boolean }> {
		this.subscriptions.set("mempool", (data) => this.emit("mempool", data));
		return this.sendMessage("subscribeNewTransaction");
	}

	async unsubscribeMempool(): Promise<{ subscribed: boolean }> {
		this.subscriptions.delete("mempool");
		return this.sendMessage("unsubscribeNewTransaction");
	}
}
