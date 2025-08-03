import type { BlockchainSettings, ServerInfo, Transaction, AccountInfo, Utxo, AccountBalanceHistory, SubscriptionAccountInfo } from "./types/blockchain";
import type {
	Message,
	GetBlockHash,
	GetBlock,
	GetAccountInfo,
	GetAccountUtxo,
	GetTransaction,
	GetTransactionHex,
	GetAccountBalanceHistory,
	GetCurrentFiatRates,
	GetFiatRatesForTimestamps,
	GetFiatRatesTickersList,
	EstimateFee,
	PushTransaction,
	Subscribe,
	Unsubscribe,
	RpcCall,
} from "./types/messages";
import type { Response } from "./types/responses";
import { MESSAGES, RESPONSES } from "./types/constants";
import { CustomError, ERROR_CODES } from "./types/errors";
import type { Events } from "./utils/events";
import { TypedEmitter, createDeferred, createDeferredManager, createLazy, Throttler } from "./utils/events";

const workerWrapper = (factory: BlockchainSettings["worker"]): Worker | Promise<Worker> => {
	if (typeof factory === "function") return factory();
	if (typeof factory === "string" && typeof Worker !== "undefined") return new Worker(factory);
	throw new CustomError(ERROR_CODES.WORKER_NOT_FOUND);
};

// Initialize worker communication
const initWorker = async (settings: BlockchainSettings) => {
	const dfd = createDeferred<Worker>(-1);
	const worker = await workerWrapper(settings.worker);

	if (typeof worker !== "object" || typeof worker.postMessage !== "function") {
		throw new CustomError(ERROR_CODES.WORKER_INVALID);
	}

	const timeout = setTimeout(() => {
		worker.onmessage = null;
		worker.onerror = null;
		dfd.reject(new CustomError(ERROR_CODES.WORKER_TIMEOUT));
	}, settings.timeout || 30000);

	worker.onmessage = (message: any) => {
		if (message.data.type !== MESSAGES.HANDSHAKE) return;
		clearTimeout(timeout);
		worker.postMessage({
			type: MESSAGES.HANDSHAKE,
			settings: Object.assign(settings, { worker: undefined }),
		});
		dfd.resolve(worker);
	};

	worker.onerror = (error: any) => {
		clearTimeout(timeout);
		worker.onmessage = null;
		worker.onerror = null;
		try {
			worker.terminate();
		} catch {
			// empty
		}

		const message = error.message ? `Worker runtime error: Line ${error.lineno} in ${error.filename}: ${error.message}` : "Worker handshake error";
		dfd.reject(new CustomError(ERROR_CODES.WORKER_RUNTIME, message));
	};

	return dfd.promise;
};

export class BlockchainLink extends TypedEmitter<Events & Record<string, any[]>> {
	settings: BlockchainSettings;

	private lazyWorker = createLazy(this.initWorker.bind(this), this.disposeWorker.bind(this));
	private deferred = createDeferredManager();
	private throttler: Throttler;

	constructor(settings: BlockchainSettings) {
		super();
		this.settings = settings;
		const throttleBlockEventTimeout = typeof settings.throttleBlockEvent === "number" ? settings.throttleBlockEvent : 500;
		this.throttler = new Throttler(throttleBlockEventTimeout);
	}

	private async initWorker() {
		const worker = await initWorker(this.settings);
		worker.onmessage = this.onMessage.bind(this);
		worker.onerror = this.onError.bind(this);
		return worker;
	}

	private disposeWorker(worker: Worker) {
		worker.terminate();
	}

	// Send messages to worker
	async sendMessage<R>(message: any): Promise<R> {
		const worker = await this.lazyWorker.getOrInit();
		const { promiseId, promise } = this.deferred.create<R>();
		worker.postMessage({ id: promiseId, ...message });
		return promise;
	}

	connect(): Promise<boolean> {
		return this.sendMessage({
			type: MESSAGES.CONNECT,
		});
	}

	/** Get general information about the network */
	getInfo(): Promise<ServerInfo> {
		return this.sendMessage({
			type: MESSAGES.GET_INFO,
		});
	}

	/** Get hash of a block of given height */
	getBlockHash(payload: GetBlockHash["payload"]): Promise<string> {
		return this.sendMessage({
			type: MESSAGES.GET_BLOCK_HASH,
			payload,
		});
	}

	/** Get block of given height or hash */
	getBlock(payload: GetBlock["payload"]): Promise<any> {
		return this.sendMessage({
			type: MESSAGES.GET_BLOCK,
			payload,
		});
	}

	/** Get info about an account */
	getAccountInfo(payload: GetAccountInfo["payload"]): Promise<AccountInfo> {
		return this.sendMessage({
			type: MESSAGES.GET_ACCOUNT_INFO,
			payload,
		});
	}

	/** Get unspent inputs for given account */
	getAccountUtxo(payload: GetAccountUtxo["payload"]): Promise<Utxo[]> {
		return this.sendMessage({
			type: MESSAGES.GET_ACCOUNT_UTXO,
			payload,
		});
	}

	/** Get info about a given transaction */
	getTransaction(payload: GetTransaction["payload"]): Promise<Transaction> {
		return this.sendMessage({
			type: MESSAGES.GET_TRANSACTION,
			payload,
		});
	}

	getTransactionHex(payload: GetTransactionHex["payload"]): Promise<string> {
		return this.sendMessage({
			type: MESSAGES.GET_TRANSACTION_HEX,
			payload,
		});
	}

	/** Get historical progression of given account's balance */
	getAccountBalanceHistory(payload: GetAccountBalanceHistory["payload"]): Promise<AccountBalanceHistory[]> {
		return this.sendMessage({
			type: MESSAGES.GET_ACCOUNT_BALANCE_HISTORY,
			payload,
		});
	}

	getCurrentFiatRates(payload: GetCurrentFiatRates["payload"]): Promise<any> {
		return this.sendMessage({
			type: MESSAGES.GET_CURRENT_FIAT_RATES,
			payload,
		});
	}

	/** Get historical fiat rates */
	getFiatRatesForTimestamps(payload: GetFiatRatesForTimestamps["payload"]): Promise<any> {
		return this.sendMessage({
			type: MESSAGES.GET_FIAT_RATES_FOR_TIMESTAMPS,
			payload,
		});
	}

	/** Get fiat currencies for which rates are available */
	getFiatRatesTickersList(payload: GetFiatRatesTickersList["payload"]): Promise<any> {
		return this.sendMessage({
			type: MESSAGES.GET_FIAT_RATES_TICKERS_LIST,
			payload,
		});
	}

	/** Get 'recommended' fee value */
	estimateFee(payload: EstimateFee["payload"]): Promise<any> {
		return this.sendMessage({
			type: MESSAGES.ESTIMATE_FEE,
			payload,
		});
	}

	rpcCall(payload: RpcCall["payload"]): Promise<any> {
		return this.sendMessage({
			type: MESSAGES.RPC_CALL,
			payload,
		});
	}

	/** Subscribe for live changes */
	subscribe(payload: Subscribe["payload"]): Promise<{ subscribed: boolean }> {
		return this.sendMessage({
			type: MESSAGES.SUBSCRIBE,
			payload,
		});
	}

	/** Discard a subscription */
	unsubscribe(payload: Unsubscribe["payload"]): Promise<{ subscribed: boolean }> {
		return this.sendMessage({
			type: MESSAGES.UNSUBSCRIBE,
			payload,
		});
	}

	/** Broadcast a transaction to the network */
	pushTransaction(payload: PushTransaction["payload"]): Promise<string> {
		return this.sendMessage({
			type: MESSAGES.PUSH_TRANSACTION,
			payload,
		});
	}

	async disconnect(): Promise<boolean> {
		if (!this.lazyWorker.get()) return true;

		return this.sendMessage({
			type: MESSAGES.DISCONNECT,
		});
	}

	// Worker messages handler
	onMessage: (event: { data: Response & { id: number } }) => void = (event) => {
		if (!event.data) return;
		const { data } = event;

		if (data.id === -1) {
			this.onEvent(data);
			return;
		}

		if (data.type === RESPONSES.ERROR) {
			this.deferred.reject(data.id.toString(), new CustomError((data.payload as any).code, (data.payload as any).message));
		} else {
			this.deferred.resolve(data.id.toString(), (data as any).payload);
		}
	};

	onEvent: (data: Response) => void = (data) => {
		if (data.type === RESPONSES.CONNECTED) {
			this.emit("connected");
		}
		if (data.type === RESPONSES.DISCONNECTED) {
			this.emit("disconnected");
		}
		if (data.type === RESPONSES.NOTIFICATION) {
			const notification = (data as any).payload;
			if (notification.type === "block") {
				this.throttler.throttle("block", () => {
					this.emit(notification.type, notification.payload);
				});
			} else if (notification.type === "notification") {
				const txAccountId = `${notification.payload.descriptor}:${notification.payload.tx.txid}`;
				this.throttler.throttle(txAccountId, () => {
					this.emit(notification.type, notification.payload);
				});
			} else {
				this.emit(notification.type as any, notification.payload);
			}
		}
	};

	onError: (error: { message?: string; lineno: number; filename: string }) => void = (error) => {
		const message = error.message ? `Worker runtime error: Line ${error.lineno} in ${error.filename}: ${error.message}` : "Worker handshake error";
		const e = new CustomError(ERROR_CODES.WORKER_RUNTIME, message);
		// Reject all pending responses
		this.deferred.rejectAll(e);
	};

	dispose() {
		this.removeAllListeners();
		this.throttler.dispose();
		this.lazyWorker.dispose();
	}
}

export default BlockchainLink;

export type BlockchainLinkInterface = (typeof BlockchainLink)["prototype"];

export type BlockchainLinkParams<T extends keyof BlockchainLinkInterface> = BlockchainLinkInterface[T] extends (...args: any[]) => any ? Parameters<BlockchainLinkInterface[T]>[number] : never;

export type BlockchainLinkResponse<T extends keyof BlockchainLinkInterface> = BlockchainLinkInterface[T] extends (...args: any[]) => any ? (ReturnType<BlockchainLinkInterface[T]> extends Promise<infer R> ? R : never) : never;
