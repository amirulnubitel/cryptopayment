import { EventEmitter } from "events";
import WebSocket from "ws";
import { CustomError } from "../types/errors";

export interface WebSocketOptions {
	url: string;
	agent?: any;
	headers?: Record<string, string>;
	timeout?: number;
	pingTimeout?: number;
	keepAlive?: number;
}

interface PendingMessage {
	resolve: (value: any) => void;
	reject: (error: any) => void;
	timeout: NodeJS.Timeout;
}

export abstract class BaseWebsocket<TEvents extends Record<string, any> = {}> extends EventEmitter<TEvents> {
	protected ws?: WebSocket;
	protected options: WebSocketOptions;
	private messageId = 0;
	private pendingMessages = new Map<string | number, PendingMessage>();
	private subscriptions = new Map<string, (data: any) => void>();
	private pingTimer?: NodeJS.Timeout;
	private connected = false;

	constructor(options: WebSocketOptions) {
		super();
		this.options = {
			timeout: 30000,
			pingTimeout: 50000,
			keepAlive: 60000,
			...options,
		};
	}

	protected abstract createWebsocket(): WebSocket;
	protected abstract ping(): Promise<any>;

	async connect(): Promise<void> {
		if (this.isConnected()) {
			return;
		}

		return new Promise((resolve, reject) => {
			try {
				this.ws = this.createWebsocket();

				const connectTimeout = setTimeout(() => {
					this.cleanup();
					reject(new CustomError("websocket_timeout", "Connection timeout"));
				}, this.options.timeout);

				this.ws.onopen = () => {
					clearTimeout(connectTimeout);
					this.connected = true;
					this.setupPing();
					this.setupMessageHandler();
					resolve();
				};

				this.ws.onerror = (error) => {
					clearTimeout(connectTimeout);
					this.cleanup();
					reject(new CustomError("websocket_error_message", String(error)));
				};

				this.ws.onclose = () => {
					this.connected = false;
					this.cleanup();
					(this as any).emit("disconnected", true);
				};
			} catch (error) {
				reject(new CustomError("websocket_error_message", error instanceof Error ? error.message : String(error)));
			}
		});
	}

	disconnect(): void {
		if (this.ws) {
			this.ws.close();
		}
		this.cleanup();
	}

	isConnected(): boolean {
		return this.connected && this.ws?.readyState === WebSocket.OPEN;
	}

	protected initWebsocket(options: { url: string; agent?: any; headers?: Record<string, string> }): WebSocket {
		const wsOptions: WebSocket.ClientOptions = {};

		if (options.agent) {
			wsOptions.agent = options.agent;
		}

		if (options.headers) {
			wsOptions.headers = options.headers;
		}

		return new WebSocket(options.url, wsOptions);
	}

	protected sendMessage(message: { method: string; params?: any }): Promise<any> {
		if (!this.isConnected()) {
			throw new CustomError("websocket_not_initialized");
		}

		const id = (++this.messageId).toString();
		const messageWithId = { id, ...message };

		return new Promise((resolve, reject) => {
			const timeout = setTimeout(() => {
				this.pendingMessages.delete(id);
				reject(new CustomError("websocket_timeout"));
			}, this.options.timeout || 30000);

			this.pendingMessages.set(id, { resolve, reject, timeout });

			if (this.ws) {
				this.ws.send(JSON.stringify(messageWithId));
			}
		});
	}

	protected addSubscription(type: string, callback: (data: any) => void): void {
		this.subscriptions.set(type, callback);
	}

	protected removeSubscription(type: string): number {
		const had = this.subscriptions.has(type);
		this.subscriptions.delete(type);
		return had ? 0 : -1;
	}

	private setupMessageHandler(): void {
		if (!this.ws) return;

		this.ws.onmessage = (event) => {
			try {
				const data = JSON.parse(event.data.toString());

				// Handle response to request
				if (data.id && this.pendingMessages.has(data.id)) {
					const pending = this.pendingMessages.get(data.id)!;
					this.pendingMessages.delete(data.id);
					clearTimeout(pending.timeout);

					if (data.error) {
						pending.reject(new CustomError("websocket_error_message", data.error.message || JSON.stringify(data.error)));
					} else {
						pending.resolve(data.result || data);
					}
					return;
				}

				// Handle subscription notifications
				if (data.method) {
					const callback = this.subscriptions.get(data.method);
					if (callback) {
						callback(data.params);
					}
				}
			} catch (error) {
				console.error("Failed to parse WebSocket message:", error);
			}
		};
	}

	private setupPing(): void {
		if (!this.options.pingTimeout) return;

		this.pingTimer = setInterval(async () => {
			try {
				if (this.isConnected()) {
					await this.ping();
				}
			} catch (error) {
				console.error("Ping failed:", error);
				this.disconnect();
			}
		}, this.options.pingTimeout);
	}

	private cleanup(): void {
		this.connected = false;

		if (this.pingTimer) {
			clearInterval(this.pingTimer);
			this.pingTimer = undefined;
		}

		// Reject all pending messages
		for (const [id, pending] of this.pendingMessages) {
			clearTimeout(pending.timeout);
			pending.reject(new CustomError("websocket_error_message", "Connection closed"));
		}
		this.pendingMessages.clear();

		// Clear subscriptions
		this.subscriptions.clear();

		this.removeAllListeners();
	}

	dispose(): void {
		this.disconnect();
	}
}
