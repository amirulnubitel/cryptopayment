import * as Stellar from "@stellar/stellar-sdk";
import { NetworkType, Payport, isMatchingError } from "../coinlib-common/index.js";
import promiseRetry from "promise-retry";
import { Logger, isString, isObject, isNil, isUndefined } from "../ts-common/index.js";

import { BaseStellarConfig, StellarLedger, StellarTransaction, StellarServerAPI } from "./types.js";
import { DEFAULT_TESTNET_SERVER, DEFAULT_MAINNET_SERVER } from "./constants.js";
import _ from "lodash";

export { isMatchingError };

export function serializePayport(payport: Payport): string {
	return isNil(payport.extraId) ? payport.address : `${payport.address}/${payport.extraId}`;
}

export function omitHidden(o: object): object {
	return _.omitBy(o, (_, k) => k.startsWith("_"));
}

export function isStellarLedger(x: unknown): x is StellarLedger {
	return isObject(x) && !isUndefined((x as any)?.successful_transaction_count);
}

export function isStellarTransaction(x: unknown): x is StellarTransaction {
	return isObject(x) && !isUndefined((x as any)?.source_account);
}

export function isStellarTransactionRecord(x: unknown): x is any {
	// Stellar.ServerApi.TransactionRecord {
	return isObject(x) && _.isFunction((x as any).ledger);
}

export function padLeft(x: string, n: number, v: string): string {
	while (x.length < n) {
		x = `${v}${x}`;
	}
	return x;
}

export type ResolvedServer = {
	api: StellarServerAPI | Stellar.Horizon.Server | null;
	server: string | null;
};

export function resolveStellarServer(config: BaseStellarConfig, network: NetworkType): ResolvedServer {
	const { api, server } = config;
	if (api) {
		return {
			api,
			server: (api as any).serverURL?.toString() || "unknown",
		};
	}
	let resolvedServer = server;
	if (typeof resolvedServer === "undefined") {
		resolvedServer = network === NetworkType.Testnet ? DEFAULT_TESTNET_SERVER : DEFAULT_MAINNET_SERVER;
	}
	if (isString(resolvedServer)) {
		return {
			api: new Stellar.Horizon.Server(resolvedServer),
			server: resolvedServer,
		};
	} else {
		// null server arg -> offline mode
		return {
			api: null,
			server: null,
		};
	}
}

const RETRYABLE_ERRORS = ["timeout", "disconnected"];
const MAX_RETRIES = 3;

export function retryIfDisconnected<T>(fn: () => Promise<T>, stellarApi: StellarServerAPI, logger: Logger): Promise<T> {
	return promiseRetry(
		(retry, attempt) => {
			return fn().catch(async (e) => {
				if (isMatchingError(e, RETRYABLE_ERRORS)) {
					logger.log(`Retryable error during stellar server call, retrying ${MAX_RETRIES - attempt} more times`, e.toString());
					retry(e);
				}
				throw e;
			});
		},
		{
			retries: MAX_RETRIES,
		}
	);
}
