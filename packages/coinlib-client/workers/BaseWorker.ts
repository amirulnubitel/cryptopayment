import type { Message, Response } from "../types";
import { MESSAGES, RESPONSES } from "../types/constants";
import { CustomError, ERROR_CODES } from "../types/errors";

// Worker environment globals
declare const importScripts: ((url: string) => void) | undefined;

export interface WorkerState {
	getAccount(descriptor: string): any;
	addAccounts(accounts: any[]): void;
	removeAccounts(accounts?: any[]): void;
	getAccounts(): any[];
	addAddresses(addresses: string[]): void;
	removeAddresses(addresses?: string[]): string[];
	getAddresses(): string[];
	addSubscription(type: string): void;
	removeSubscription(type: string): void;
	getSubscription(type: string): boolean;
}

export function createWorkerState(): WorkerState {
	const accounts = new Map<string, any>();
	const addresses = new Set<string>();
	const subscriptions = new Set<string>();

	return {
		getAccount(descriptor: string) {
			return accounts.get(descriptor);
		},

		addAccounts(newAccounts: any[]) {
			for (const account of newAccounts) {
				accounts.set(account.descriptor, account);
				if (account.addresses) {
					if (Array.isArray(account.addresses)) {
						account.addresses.forEach((addr: string) => addresses.add(addr));
					} else if (typeof account.addresses === "object") {
						// Handle AccountAddresses structure
						const addrs = account.addresses;
						[...addrs.used, ...addrs.unused, ...addrs.change].forEach((addr) => addresses.add(addr.address));
					}
				}
			}
		},

		removeAccounts(accountsToRemove?: any[]) {
			if (!accountsToRemove) {
				accounts.clear();
				addresses.clear();
			} else {
				for (const account of accountsToRemove) {
					accounts.delete(account.descriptor);
					if (account.addresses) {
						if (Array.isArray(account.addresses)) {
							account.addresses.forEach((addr: string) => addresses.delete(addr));
						} else if (typeof account.addresses === "object") {
							const addrs = account.addresses;
							[...addrs.used, ...addrs.unused, ...addrs.change].forEach((addr) => addresses.delete(addr.address));
						}
					}
				}
			}
		},

		getAccounts() {
			return Array.from(accounts.values());
		},

		addAddresses(newAddresses: string[]) {
			newAddresses.forEach((addr) => addresses.add(addr));
		},

		removeAddresses(addressesToRemove?: string[]) {
			if (!addressesToRemove) {
				const result = Array.from(addresses);
				addresses.clear();
				return result;
			} else {
				addressesToRemove.forEach((addr) => addresses.delete(addr));
				return Array.from(addresses);
			}
		},

		getAddresses() {
			return Array.from(addresses);
		},

		addSubscription(type: string) {
			subscriptions.add(type);
		},

		removeSubscription(type: string) {
			subscriptions.delete(type);
		},

		getSubscription(type: string) {
			return subscriptions.has(type);
		},
	};
}

export abstract class BaseWorker<TApi = any> {
	protected api?: TApi;
	protected state: WorkerState;
	protected proxyAgent?: any;

	constructor(protected settings?: any) {
		this.state = createWorkerState();
	}

	abstract tryConnect(url: string): Promise<TApi>;
	abstract isConnected(api: TApi | undefined): api is TApi;
	abstract disconnect(): void;

	cleanup() {
		this.api = undefined;
	}

	protected post(data: Response & { id?: number }) {
		if (typeof postMessage !== "undefined") {
			postMessage(data);
		}
	}

	protected errorResponse(id: number, error: any) {
		const message = error instanceof Error ? error.message : String(error);
		const code = error instanceof CustomError ? error.code : ERROR_CODES.BACKEND_ERROR;

		this.post({
			id,
			type: RESPONSES.ERROR,
			payload: { code, message },
		} as any);
	}

	async connect(): Promise<TApi> {
		if (this.isConnected(this.api)) {
			return this.api;
		}

		const urls = this.settings?.server || [];
		if (urls.length === 0) {
			throw new CustomError(ERROR_CODES.CONNECTION_FAILED, "No server URLs provided");
		}

		let lastError: Error | undefined;

		for (const url of urls) {
			try {
				this.api = await this.tryConnect(url);
				return this.api;
			} catch (error) {
				lastError = error instanceof Error ? error : new Error(String(error));
				this.cleanup();
			}
		}

		throw lastError || new CustomError(ERROR_CODES.CONNECTION_FAILED);
	}

	async messageHandler(event: { data: Message & { id: number } }): Promise<boolean> {
		const { data } = event;

		try {
			switch (data.type) {
				case MESSAGES.HANDSHAKE:
					this.settings = data.settings || this.settings;
					this.post({
						id: data.id,
						type: RESPONSES.HANDSHAKE,
					} as any);
					return true;

				case MESSAGES.CONNECT:
					await this.connect();
					this.post({
						id: data.id,
						type: RESPONSES.CONNECTED,
					} as any);
					return true;

				case MESSAGES.DISCONNECT:
					this.disconnect();
					this.cleanup();
					this.post({
						id: data.id,
						type: RESPONSES.DISCONNECTED,
						payload: true,
					} as any);
					return true;

				default:
					return false;
			}
		} catch (error) {
			this.errorResponse(data.id, error);
			return true;
		}
	}
}

// Context for worker environment detection
export const CONTEXT = ((): string => {
	if (typeof importScripts === "function" && typeof self !== "undefined") {
		return "worker";
	}
	if (typeof window !== "undefined") {
		return "browser";
	}
	if (typeof global !== "undefined") {
		return "node";
	}
	return "unknown";
})();

export type ContextType<TApi> = {
	connect: () => Promise<TApi>;
	post: (data: Response & { id?: number }) => void;
	state: WorkerState;
};
