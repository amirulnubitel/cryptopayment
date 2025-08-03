import EventEmitter from "events";

export interface EmitterEvents {
	connected: [];
	disconnected: [];
	block: [{ blockHeight: number; blockHash: string }];
	notification: [{ descriptor: string; tx: any }];
	fiatRates: [{ rates: Record<string, number> }];
	mempool: [any];
}

export class TypedEmitter<T extends Record<string, any[]>> extends EventEmitter {
	emit<K extends keyof T>(eventName: K, ...args: T[K]): boolean;
	emit(eventName: string | symbol, ...args: any[]): boolean;
	emit<K extends keyof T>(eventName: K | string | symbol, ...args: any[]): boolean {
		return super.emit(eventName as string, ...args);
	}

	on<K extends keyof T>(eventName: K, listener: (...args: T[K]) => void): this;
	on(eventName: string | symbol, listener: (...args: any[]) => void): this;
	on<K extends keyof T>(eventName: K | string | symbol, listener: (...args: any[]) => void): this {
		return super.on(eventName as string, listener);
	}

	once<K extends keyof T>(eventName: K, listener: (...args: T[K]) => void): this;
	once(eventName: string | symbol, listener: (...args: any[]) => void): this;
	once<K extends keyof T>(eventName: K | string | symbol, listener: (...args: any[]) => void): this {
		return super.once(eventName as string, listener);
	}

	off<K extends keyof T>(eventName: K, listener: (...args: T[K]) => void): this;
	off(eventName: string | symbol, listener: (...args: any[]) => void): this;
	off<K extends keyof T>(eventName: K | string | symbol, listener: (...args: any[]) => void): this {
		return super.off(eventName as string, listener);
	}

	removeAllListeners<K extends keyof T>(eventName?: K): this;
	removeAllListeners(eventName?: string | symbol): this;
	removeAllListeners<K extends keyof T>(eventName?: K | string | symbol): this {
		return super.removeAllListeners(eventName as string);
	}
}

export interface Deferred<T> {
	promise: Promise<T>;
	resolve: (value: T | PromiseLike<T>) => void;
	reject: (reason?: any) => void;
}

export function createDeferred<T>(timeout = 0): Deferred<T> {
	let resolve!: (value: T | PromiseLike<T>) => void;
	let reject!: (reason?: any) => void;

	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});

	if (timeout > 0) {
		setTimeout(() => {
			reject(new Error("Timeout"));
		}, timeout);
	}

	return { promise, resolve, reject };
}

export interface DeferredManager {
	create<T>(): { promiseId: string; promise: Promise<T> };
	resolve<T>(id: string, value: T): void;
	reject(id: string, error: Error): void;
	rejectAll(error: Error): void;
}

export function createDeferredManager(): DeferredManager {
	const deferredMap = new Map<string, Deferred<any>>();
	let counter = 0;

	return {
		create<T>() {
			const promiseId = (++counter).toString();
			const deferred = createDeferred<T>();
			deferredMap.set(promiseId, deferred);
			return {
				promiseId,
				promise: deferred.promise.finally(() => {
					deferredMap.delete(promiseId);
				}),
			};
		},

		resolve<T>(id: string, value: T) {
			const deferred = deferredMap.get(id);
			if (deferred) {
				deferred.resolve(value);
				deferredMap.delete(id);
			}
		},

		reject(id: string, error: Error) {
			const deferred = deferredMap.get(id);
			if (deferred) {
				deferred.reject(error);
				deferredMap.delete(id);
			}
		},

		rejectAll(error: Error) {
			for (const [id, deferred] of deferredMap) {
				deferred.reject(error);
			}
			deferredMap.clear();
		},
	};
}

export interface Lazy<T> {
	getOrInit(): Promise<T>;
	get(): T | undefined;
	dispose(): void;
}

export function createLazy<T>(factory: () => Promise<T>, disposer?: (instance: T) => void): Lazy<T> {
	let instance: T | undefined;
	let promise: Promise<T> | undefined;

	return {
		async getOrInit(): Promise<T> {
			if (instance) {
				return instance;
			}

			if (!promise) {
				promise = factory().then((result) => {
					instance = result;
					return result;
				});
			}

			return promise;
		},

		get(): T | undefined {
			return instance;
		},

		dispose(): void {
			if (instance && disposer) {
				disposer(instance);
			}
			instance = undefined;
			promise = undefined;
		},
	};
}

export class Throttler {
	private timers = new Map<string, NodeJS.Timeout>();

	constructor(private defaultDelay: number = 500) {}

	throttle(key: string, callback: () => void, delay?: number): void {
		const existingTimer = this.timers.get(key);
		if (existingTimer) {
			clearTimeout(existingTimer);
		}

		const timer = setTimeout(() => {
			this.timers.delete(key);
			callback();
		}, delay ?? this.defaultDelay);

		this.timers.set(key, timer);
	}

	dispose(): void {
		for (const timer of this.timers.values()) {
			clearTimeout(timer);
		}
		this.timers.clear();
	}
}
