import { EventEmitter } from "node:events";
import type { BlockEvent, FiatRatesEvent, MempoolEvent, NotificationEvent } from "../types/responses";

export interface EmitterEvents {
	connected: undefined;
	disconnected: undefined;
	notification: NotificationEvent["payload"];
	block: BlockEvent["payload"];
	mempool: MempoolEvent["payload"];
	fiatRates: FiatRatesEvent["payload"];
}

type EventMap = Record<string, any>;
type EventKey<T extends EventMap> = string & keyof T;

type IsUnion<T, U extends T = T> = T extends unknown ? ([U] extends [T] ? 0 : 1) : 2;

// NOTE: case 1. looks like case 4. but works differently. the order matters
type EventReceiver<T> = IsUnion<T> extends 1
	? (event: T) => void // 1. use union payload
	: T extends (...args: any[]) => any
	? T // 2. use custom callback
	: T extends undefined
	? () => void // 3. enforce empty params
	: (event: T) => void; // 4. default

export interface TypedEmitter<T extends EventMap> {
	on<K extends EventKey<T>>(eventName: K, fn: EventReceiver<T[K]>): this;
	once<K extends EventKey<T>>(eventName: K, fn: EventReceiver<T[K]>): this;
	addListener<K extends EventKey<T>>(eventName: K, fn: EventReceiver<T[K]>): this;

	prependListener<K extends EventKey<T>>(eventName: K, fn: EventReceiver<T[K]>): this;
	prependOnceListener<K extends EventKey<T>>(eventName: K, fn: EventReceiver<T[K]>): this;

	off<K extends EventKey<T>>(eventName: K, fn: EventReceiver<T[K]>): this;
	removeListener<K extends EventKey<T>>(eventName: K, fn: EventReceiver<T[K]>): this;
	removeAllListeners<K extends EventKey<T>>(event?: K): this;

	emit<K extends EventKey<T>>(eventName: K, ...params: Parameters<EventReceiver<T[K]>>): boolean;

	listeners<K extends EventKey<T>>(eventName: K): EventReceiver<T[K]>[];
	rawListeners<K extends EventKey<T>>(eventName: K): EventReceiver<T[K]>[];
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export class TypedEmitter<T extends EventMap> extends EventEmitter {
	// implement at least one function
	listenerCount<K extends EventKey<T>>(eventName: K) {
		return super.listenerCount(eventName);
	}
}

type ManagedDeferred<T> = Deferred<T, number> & { deadline: number };

type DeferredManagerOptions = {
	/** default timeout for promises without explicitly specified timeout */
	timeout?: number;
	/** callback which is called whenever a promise time out, with its id */
	onTimeout?: (promiseId: number) => void;
	/** from which id should the promises start (for specific use case, should be removed in the future) */
	initialId?: number;
};

export type DeferredManager<T> = {
	/** How many pending promises are there */
	length: () => number;
	/** ID of the next created promise (for specific use case, should be removed in the future) */
	nextId: () => number;
	/** Creates new pending promise (with optional timeout) and returns it and its unique id */
	create: (timeout?: number) => { promiseId: number; promise: Promise<T> };
	/** Resolves (and removes) promise with given id by given value and returns whether it was present or not */
	resolve: (promiseId: number, value: T) => boolean;
	/** Rejects (and removes) promise with given id by given error and returns whether it was present or not */
	reject: (promiseId: number, error: Error) => boolean;
	/** Rejects (and removes) all pending promises by given error */
	rejectAll: (error: Error) => void;
};

export type TimerId = ReturnType<typeof setTimeout>;

/**
 * Handles the frequently repeated pattern of many deferred promises with unique ids
 * (usually requests), which can be resolved or rejected in a random order, or they can
 * time out
 *
 * @param options optional default timeout and onTimeout callback
 *
 * @returns Deferred promise manager instance
 */
export const createDeferredManager = <T = any>(options?: DeferredManagerOptions): DeferredManager<T> => {
	const { initialId = 0, timeout: defaultTimeout = 0, onTimeout } = options ?? {};
	const promises: ManagedDeferred<T>[] = [];

	let ID = initialId;
	let timeoutHandle: TimerId | undefined;

	const length = () => promises.length;

	const nextId = () => ID;

	const replanTimeout = () => {
		const now = Date.now();
		const nearestDeadline = promises.reduce((prev, { deadline }) => (prev && deadline ? Math.min : Math.max)(prev, deadline), 0);
		if (timeoutHandle) clearTimeout(timeoutHandle);
		timeoutHandle = nearestDeadline
			? // eslint-disable-next-line @typescript-eslint/no-use-before-define
			  setTimeout(timeoutCallback, Math.max(nearestDeadline - now, 0)) // TODO min safe interval instead of zero?
			: undefined;
	};

	const timeoutCallback = () => {
		const now = Date.now();
		promises
			.filter((promise) => promise.deadline && promise.deadline <= now)
			.forEach((promise) => {
				onTimeout?.(promise.id);
				promise.deadline = 0;
			});
		replanTimeout();
	};

	const create = (timeout = defaultTimeout) => {
		const promiseId = ID++;
		const deferred = createDeferred<T, number>(promiseId);
		const deadline = timeout && Date.now() + timeout;
		promises.push({ ...deferred, deadline });
		if (timeout) replanTimeout();

		return { promiseId, promise: deferred.promise };
	};

	const extract = (promiseId: number) => {
		const index = promises.findIndex(({ id }) => id === promiseId);
		const [promise] = index >= 0 ? promises.splice(index, 1) : [undefined];
		if (promise?.deadline) replanTimeout();

		return promise;
	};

	const resolve = (promiseId: number, value: T) => {
		const promise = extract(promiseId);
		promise?.resolve(value);

		return !!promise;
	};

	const reject = (promiseId: number, error: Error) => {
		const promise = extract(promiseId);
		promise?.reject(error);

		return !!promise;
	};

	const rejectAll = (error: Error) => {
		promises.forEach((promise) => promise.reject(error));
		const deleted = promises.splice(0, promises.length);
		if (deleted.length) replanTimeout();
	};

	return { length, nextId, create, resolve, reject, rejectAll };
};

export interface Deferred<Resolve = void, Arg = string | number | undefined> {
	id: Arg;
	promise: Promise<Resolve>;
	resolve: (t: Resolve) => void;
	reject: (e: Error) => void;
}

// unwrap promise response from Deferred
export type DeferredResponse<D> = D extends Deferred<infer R> ? R : never;

interface CreateDeferred {
	<Resolve = void, Arg = undefined>(id?: Arg): Deferred<Resolve, Arg>;
	<Resolve = void, Arg = string | number>(id: Arg): Deferred<Resolve, Arg>;
}

export const createDeferred: CreateDeferred = <Resolve, Arg>(id: Arg): Deferred<Resolve, Arg> => {
	let localResolve: (t: Resolve) => void = () => {};
	let localReject: (e?: Error) => void = () => {};

	const promise: Promise<Resolve> = new Promise((resolve, reject) => {
		localResolve = resolve;
		localReject = reject;
	});

	return {
		id,
		resolve: localResolve,
		reject: localReject,
		promise,
	};
};

export const createLazy = <T, TArgs extends Array<any>>(initLazy: (...args: TArgs) => Promise<T>, disposeLazy?: (t: T) => void) => {
	let value: T | undefined;
	let valuePromise: Deferred<T> | undefined;

	const get = () => value;

	const getPending = () => valuePromise?.promise;

	const dispose = () => {
		if (valuePromise) {
			valuePromise.reject(new Error("Disposed during initialization"));
			valuePromise = undefined;
		}
		if (value !== undefined) {
			disposeLazy?.(value);
			value = undefined;
		}
	};

	const getOrInit = (...args: TArgs) => {
		if (value !== undefined) return Promise.resolve(value);
		if (!valuePromise) {
			const deferred = createDeferred<T>();
			valuePromise = deferred;
			initLazy(...args)
				.then((val) => {
					value = val;
					valuePromise = undefined;
					deferred.resolve(val);
				})
				.catch((err) => {
					valuePromise = undefined;
					deferred.reject(err);
				});
		}

		return valuePromise.promise;
	};

	return { get, getPending, getOrInit, dispose };
};

export type IntervalId = ReturnType<typeof setInterval>;

export class Throttler {
	private readonly delay: number;
	private readonly intervals: { [id: string]: IntervalId };
	private readonly callbacks: { [id: string]: () => void };

	constructor(delay: number) {
		this.delay = delay;
		this.intervals = {};
		this.callbacks = {};
	}

	throttle(id: string, callback: () => void) {
		if (this.intervals[id]) {
			this.callbacks[id] = callback;
		} else {
			callback();
			this.intervals[id] = setInterval(() => this.tick(id), this.delay);
		}
	}

	private tick(id: string) {
		if (this.callbacks[id]) {
			this.callbacks[id]();
			delete this.callbacks[id];
		} else {
			this.cancel(id);
		}
	}

	cancel(id: string) {
		clearInterval(this.intervals[id]);
		delete this.intervals[id];
		delete this.callbacks[id];
	}

	dispose() {
		Object.keys(this.intervals).forEach(this.cancel, this);
	}
}
