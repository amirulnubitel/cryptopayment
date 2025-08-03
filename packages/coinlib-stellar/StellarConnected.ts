import { NetworkType, BlockInfo, BigNumber } from "../coinlib-common/index.js";
import { Logger, assertType, DelegateLogger } from "../ts-common/index.js";
import * as Stellar from "@stellar/stellar-sdk";

import { BaseStellarConfig, StellarRawTransaction, StellarLedger } from "./types.js";
import { DEFAULT_NETWORK, PACKAGE_NAME } from "./constants.js";
import { resolveStellarServer, retryIfDisconnected, isStellarLedger } from "./utils.js";
import { toMainDenominationBigNumber } from "./helpers.js";

export abstract class StellarConnected {
	networkType: NetworkType;
	logger: Logger;
	api: Stellar.Horizon.Server | null;
	server: string | null;

	constructor(config: BaseStellarConfig = {}) {
		assertType(BaseStellarConfig, config);
		this.networkType = config.network || DEFAULT_NETWORK;
		this.logger = new DelegateLogger(config.logger, PACKAGE_NAME);
		const { api, server } = resolveStellarServer(config, this.networkType);
		this.api = api as Stellar.Horizon.Server | null;
		this.server = server;
	}

	getApi(): Stellar.Horizon.Server {
		if (this.api === null) {
			throw new Error("Cannot access stellar network when configured with null server");
		}
		return this.api;
	}

	async init(): Promise<void> {}

	async destroy(): Promise<void> {}

	async _retryDced<T>(fn: () => Promise<T>): Promise<T> {
		return retryIfDisconnected(fn, this.getApi(), this.logger);
	}

	async getBlock(id?: string | number): Promise<BlockInfo> {
		let query = this.getApi().ledgers().order("desc").limit(1);
		if (id) {
			query = query.ledger(id);
		}
		const ledgerCallResult = await this._retryDced(() => query.call());
		let raw: StellarLedger;
		if (ledgerCallResult.records) {
			raw = ledgerCallResult.records[0];
		} else if (isStellarLedger(ledgerCallResult)) {
			raw = ledgerCallResult;
		} else {
			this.logger.log(`getBlock(${id || ""}) ledgerCallResult`, ledgerCallResult);
			throw new Error(`Cannot get stellar ledger ${id || "head"}`);
		}
		return {
			id: raw.hash,
			height: raw.sequence,
			previousId: raw.prev_hash,
			time: new Date(raw.closed_at),
			raw,
		};
	}

	async _normalizeTxOperation(tx: StellarRawTransaction): Promise<{ amount: BigNumber; fee: BigNumber; fromAddress: string; toAddress: string }> {
		const opPage = await this._retryDced(() => this.getApi().operations().forTransaction(tx.id).call());

		// Log all operation types for debugging
		const operationTypes = opPage.records.map((op) => op.type);
		this.logger.debug(`Transaction ${tx.id} operations:`, operationTypes);

		// First try to find create_account or payment operations
		let op = opPage.records.find(({ type }) => type === "create_account" || type === "payment");

		// If not found, try path payment operations
		if (!op) {
			op = opPage.records.find(({ type }) => type === "path_payment_strict_receive" || type === "path_payment_strict_send");
		}

		// If still not found, try account merge
		if (!op) {
			op = opPage.records.find(({ type }) => type === "account_merge");
		}

		// If still not found, try Soroban contract invocation
		if (!op) {
			op = opPage.records.find(({ type }) => type === "invoke_host_function");
		}

		if (!op) {
			const availableTypes = operationTypes.join(", ");
			throw new Error(`Cannot normalize stellar tx - no supported operation found for transaction ${tx.id}. Available operations: ${availableTypes}`);
		}

		let fromAddress: string;
		let toAddress: string;
		let amount: string;

		if (op.type === "create_account") {
			fromAddress = op.funder;
			toAddress = op.account;
			amount = op.starting_balance;
		} else if (op.type === "payment") {
			if (op.asset_type !== "native") {
				throw new Error(`Cannot normalize stellar tx - Unsupported stellar payment asset ${op.asset_type}`);
			}
			fromAddress = op.from;
			toAddress = op.to;
			amount = op.amount;
		} else if (op.type === "path_payment_strict_receive") {
			fromAddress = op.from;
			toAddress = op.to;
			// For path payments, we use the destination amount
			amount = op.amount;
			if (op.asset_type !== "native") {
				throw new Error(`Cannot normalize stellar tx - Unsupported stellar path payment destination asset ${op.asset_type}`);
			}
		} else if (op.type === "path_payment_strict_send") {
			fromAddress = op.from;
			toAddress = op.to;
			// For path payments, we use the source amount
			amount = op.source_amount;
			if (op.source_asset_type !== "native") {
				throw new Error(`Cannot normalize stellar tx - Unsupported stellar path payment source asset ${op.source_asset_type}`);
			}
		} else if (op.type === "account_merge") {
			fromAddress = op.source_account;
			toAddress = op.into;
			// For account merge, we don't have a specific amount in the operation
			// We'll set it to 0 and let the fee be the main indicator
			amount = "0";
		} else if (op.type === "invoke_host_function") {
			// For Soroban contract invocations, we'll use the transaction source and destination
			// Since these don't follow traditional payment patterns, we'll extract what we can
			fromAddress = tx.source_account;
			// For contract invocations, there may not be a clear "to" address
			// We'll use the contract address if available, otherwise the source account
			toAddress = (op as any).contract_address || tx.source_account;
			// Contract invocations don't have a traditional "amount" - set to 0
			amount = "0";
		} else {
			throw new Error(`Cannot normalize stellar tx - Unsupported stellar operation type ${op.type}`);
		}

		const fee = toMainDenominationBigNumber(tx.fee_charged);
		return { amount: new BigNumber(amount), fee, fromAddress, toAddress };
	}
}
