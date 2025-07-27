import { PaymentsUtils, Payport, AutoFeeLevels, FeeRate, FeeRateType, TransactionStatus, BlockInfo, GetTransactionHistoryOptions, TransactionHistoryResult, TransactionHistoryItem, BigNumber, NetworkType } from "../coinlib-common/index.js";
import { isNil, assertType, Numeric, isMatchingError, isUndefined, isString } from "../ts-common/index.js";

import { toMainDenominationString, toBaseDenominationString, isValidXprv, isValidXpub, isValidAddress, isValidExtraId, determinePathForIndex, deriveUniPubKeyForPath, isSupportedAddressType, getSupportedAddressTypes } from "./helpers.js";
import { RippleTransactionInfo, AddressType } from "./types.js";
import { RippleConnected } from "./RippleConnected.js";
import { DECIMAL_PLACES, COIN_NAME, COIN_SYMBOL, FEE_LEVEL_CUSHIONS, NOT_FOUND_ERRORS, MIN_BALANCE } from "./constants.js";
import * as xrpl from "xrpl";

export class RipplePaymentsUtils extends RippleConnected implements PaymentsUtils {
	readonly coinSymbol = COIN_SYMBOL;
	readonly coinName = COIN_NAME;
	readonly coinDecimals = DECIMAL_PLACES;

	isValidExtraId(extraId: string): boolean {
		return isValidExtraId(extraId);
	}

	isValidAddress(address: string): boolean {
		return isValidAddress(address);
	}

	standardizeAddress(address: string): string | null {
		if (!isValidAddress(address)) {
			return null;
		}
		return address;
	}

	private async _getPayportValidationMessage(payport: Payport): Promise<string | undefined> {
		const { address, extraId } = payport;
		if (!this.isValidAddress(address)) {
			return "Invalid payport address";
		}
		let requireExtraId = false;
		try {
			const accountInfo = await this._retryDced(() =>
				this.api.request({
					command: "account_info",
					account: address,
					ledger_index: "validated",
				})
			);
			requireExtraId = accountInfo.result.account_data.Flags ? (accountInfo.result.account_data.Flags & 0x00020000) !== 0 : false; // RequireDestTag flag
		} catch (e) {
			this.logger.log(`getPayportValidationMessage failed to retrieve settings for ${address} - ${(e as Error).message || String(e)}`);
		}
		if (isNil(extraId)) {
			if (requireExtraId) {
				return `Payport extraId is required for address ${address} with ripple requireDestinationTag setting enabled`;
			}
		} else if (!this.isValidExtraId(extraId)) {
			return "Invalid payport extraId";
		}
	}

	async getPayportValidationMessage(payport: Payport): Promise<string | undefined> {
		try {
			payport = assertType(Payport, payport, "payport");
		} catch (e) {
			return (e as Error).message;
		}
		return this._getPayportValidationMessage(payport);
	}

	async validatePayport(payport: Payport): Promise<void> {
		payport = assertType(Payport, payport, "payport");
		const message = await this._getPayportValidationMessage(payport);
		if (message) {
			throw new Error(message);
		}
	}

	async isValidPayport(payport: Payport): Promise<boolean> {
		if (!Payport.is(payport)) {
			return false;
		}
		return !(await this._getPayportValidationMessage(payport));
	}

	toMainDenomination(amount: string | number): string {
		return toMainDenominationString(amount);
	}

	toBaseDenomination(amount: string | number): string {
		return toBaseDenominationString(amount);
	}

	isValidXprv = isValidXprv;
	isValidXpub = isValidXpub;

	async getFeeRateRecommendation(level: AutoFeeLevels): Promise<FeeRate> {
		const serverInfo = await this._retryDced(() =>
			this.api.request({
				command: "server_info",
			})
		);
		const baseFee = serverInfo.result.info.validated_ledger?.base_fee_xrp || 0.00001;
		const feeMain = (baseFee * FEE_LEVEL_CUSHIONS[level]).toString();
		return {
			feeRate: feeMain,
			feeRateType: FeeRateType.Main,
		};
	}

	async getCurrentBlockNumber(): Promise<number> {
		const ledgerIndex = await this._retryDced(() =>
			this.api.request({
				command: "ledger",
				ledger_index: "validated",
			})
		);
		return ledgerIndex.result.ledger_index;
	}

	async getAddressUtxos() {
		return [];
	}

	isAddressBalanceSweepable(balance: Numeric) {
		return new BigNumber(balance).gt(MIN_BALANCE);
	}

	async getAddressBalance(address: string) {
		let balances;
		try {
			const accountLines = await this._retryDced(() =>
				this.api.request({
					command: "account_lines",
					account: address,
					ledger_index: "validated",
				})
			);
			const accountInfo = await this._retryDced(() =>
				this.api.request({
					command: "account_info",
					account: address,
					ledger_index: "validated",
				})
			);

			// XRP balance from account info
			const xrpBalance = xrpl.dropsToXrp(accountInfo.result.account_data.Balance);
			balances = [{ currency: "XRP", value: xrpBalance }];

			// Add other currency balances if any
			if (accountLines.result.lines) {
				balances.push(
					...accountLines.result.lines.map((line: any) => ({
						currency: line.currency,
						value: line.balance,
					}))
				);
			}
		} catch (e) {
			if (isMatchingError(e as Error, NOT_FOUND_ERRORS)) {
				this.logger.debug(`Address ${address} not found`);
				return {
					confirmedBalance: "0",
					unconfirmedBalance: "0",
					spendableBalance: "0",
					sweepable: false,
					requiresActivation: true,
					minimumBalance: String(MIN_BALANCE),
				};
			}
			throw e;
		}
		this.logger.debug(`xrpl.getBalance ${address}`, balances);
		const xrpBalance = balances.find(({ currency }: any) => currency === "XRP");
		const xrpAmount = xrpBalance && xrpBalance.value ? xrpBalance.value : "0";
		const confirmedBalance = new BigNumber(xrpAmount);
		const spendableBalance = BigNumber.max(0, confirmedBalance.minus(MIN_BALANCE));
		return {
			confirmedBalance: confirmedBalance.toString(),
			unconfirmedBalance: "0",
			spendableBalance: spendableBalance.toString(),
			sweepable: this.isAddressBalanceSweepable(xrpAmount),
			requiresActivation: confirmedBalance.lt(MIN_BALANCE),
			minimumBalance: String(MIN_BALANCE),
		};
	}

	async getAddressNextSequenceNumber(address: string): Promise<string> {
		const accountInfo = await this._retryDced(() =>
			this.api.request({
				command: "account_info",
				account: address,
				ledger_index: "validated",
			})
		);
		return new BigNumber(accountInfo.result.account_data.Sequence).toString();
	}

	async getTransactionInfo(txId: string): Promise<RippleTransactionInfo> {
		let tx: any;
		try {
			const response = await this._retryDced(() =>
				this.api.request({
					command: "tx",
					transaction: txId,
				})
			);
			tx = response.result;
		} catch (e) {
			const eString = (e as Error).toString();
			if (NOT_FOUND_ERRORS.some((type) => eString.includes(type))) {
				throw new Error(`Transaction not found: ${eString}`);
			}
			throw e;
		}
		this.logger.debug("getTransaction", txId, tx);
		if (tx.TransactionType !== "Payment") {
			throw new Error(`Unsupported ripple tx type ${tx.TransactionType}`);
		}

		const amount = tx.Amount;
		if (typeof amount !== "string") {
			throw new Error(`Unsupported ripple tx currency ${amount.currency}`);
		}
		const amountMain = xrpl.dropsToXrp(amount);
		const isSuccessful = tx.meta?.TransactionResult?.startsWith("tes");
		const isCostDestroyed = tx.meta?.TransactionResult?.startsWith("tec");
		const status = isSuccessful || isCostDestroyed ? TransactionStatus.Confirmed : TransactionStatus.Failed;
		const isExecuted = isSuccessful;
		const confirmationNumber = tx.ledger_index || tx.inLedger;
		const ledger = await this._retryDced(() =>
			this.api.request({
				command: "ledger",
				ledger_index: confirmationNumber,
			})
		);
		const currentLedgerVersion = await this.getCurrentBlockNumber();
		const confirmationId = ledger.result.ledger_hash;
		const confirmationTimestamp = new Date(); // We'll use current time as fallback
		return {
			status,
			id: tx.hash,
			fromIndex: null,
			fromAddress: tx.Account,
			fromExtraId: tx.SourceTag ? String(tx.SourceTag) : null,
			toIndex: null,
			toAddress: tx.Destination,
			toExtraId: tx.DestinationTag ? String(tx.DestinationTag) : null,
			amount: amountMain.toString(),
			fee: xrpl.dropsToXrp(tx.Fee).toString(),
			sequenceNumber: String(tx.Sequence),
			confirmationId,
			confirmationNumber: String(confirmationNumber),
			confirmationTimestamp,
			isExecuted,
			isConfirmed: Boolean(confirmationNumber),
			confirmations: currentLedgerVersion - confirmationNumber,
			data: tx,
		};
	}

	async getTransactionHistory(address: string, options: GetTransactionHistoryOptions = {}): Promise<TransactionHistoryResult> {
		if (!this.isValidAddress(address)) {
			throw new Error(`Invalid ${this.coinSymbol} address: ${address}`);
		}

		const { page = 1, limit = 20, startDate, endDate, direction = "all" } = options;

		try {
			// Get transactions for the address from Ripple API
			const txOptions: any = {
				limit,
				forward: false, // Get most recent first
			};

			// Calculate offset for pagination (xrpl API uses marker-based pagination)
			if (page > 1) {
				// Note: This is a simplified pagination approach
				// In a real implementation, you'd need to handle xrpl's marker-based pagination
				// by storing the marker from the previous page
			}

			const txHistory = await this._retryDced(() =>
				this.api.request({
					command: "account_tx",
					account: address,
					...txOptions,
				})
			);

			let transactions = (txHistory.result as any).transactions || [];

			// Filter by date if provided
			if (startDate || endDate) {
				const startTime = startDate ? new Date(startDate) : new Date(0);
				const endTime = endDate ? new Date(endDate) : new Date();

				transactions = transactions.filter((txWrapper: any) => {
					const tx = txWrapper.tx || txWrapper;
					if (!tx.date) return false;
					const txTime = new Date((tx.date + 946684800) * 1000); // Ripple epoch
					return txTime >= startTime && txTime <= endTime;
				});
			}

			// Filter by direction if specified
			if (direction !== "all") {
				transactions = transactions.filter((txWrapper: any) => {
					const tx = txWrapper.tx || txWrapper;
					if (tx.TransactionType !== "Payment") return false;
					const isSent = tx.Account === address;
					const isReceived = tx.Destination === address;

					if (direction === "sent") return isSent;
					if (direction === "received") return isReceived;
					return true; // direction === "all"
				});
			}

			// Convert to standard format
			const transactionItems: TransactionHistoryItem[] = await Promise.all(
				transactions
					.filter((txWrapper: any) => {
						const tx = txWrapper.tx || txWrapper;
						return tx.TransactionType === "Payment";
					})
					.map(async (txWrapper: any) => {
						const tx = txWrapper.tx || txWrapper;
						const isSent = tx.Account === address;

						let amount = "0";
						let fromAddress: string | null = null;
						let toAddress: string | null = null;

						if (isSent) {
							// For sent transactions, use the amount
							amount = typeof tx.Amount === "string" ? xrpl.dropsToXrp(tx.Amount).toString() : tx.Amount.value;
							fromAddress = tx.Account;
							toAddress = tx.Destination;
						} else {
							// For received transactions, use the amount
							amount = typeof tx.Amount === "string" ? xrpl.dropsToXrp(tx.Amount).toString() : tx.Amount.value;
							fromAddress = tx.Account;
							toAddress = tx.Destination;
						}

						return {
							id: tx.hash,
							amount,
							fee: xrpl.dropsToXrp(tx.Fee).toString(),
							fromAddress,
							toAddress,
							timestamp: tx.date ? new Date((tx.date + 946684800) * 1000) : null, // Ripple epoch
							confirmations: tx.ledger_index ? (await this.getCurrentBlockNumber()) - tx.ledger_index : 0,
							isConfirmed: Boolean(tx.ledger_index),
							status: tx.meta?.TransactionResult?.startsWith("tes") ? ("confirmed" as const) : tx.meta?.TransactionResult?.startsWith("tec") ? ("failed" as const) : ("pending" as const),
						};
					})
			);

			// Slice for current page
			const startIndex = (page - 1) * limit;
			const paginatedTransactions = transactionItems.slice(startIndex, startIndex + limit);
			const totalPages = Math.ceil(transactionItems.length / limit);

			return {
				transactions: paginatedTransactions,
				page,
				limit,
				total: transactionItems.length,
				totalPages,
			};
		} catch (error) {
			throw new Error(`Failed to get transaction history for ${this.coinSymbol} address ${address}: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	async getBlock(id?: string | number): Promise<BlockInfo> {
		if (isUndefined(id)) {
			const currentLedger = await this.api.request({
				command: "ledger",
				ledger_index: "validated",
			});
			id = currentLedger.result.ledger_index;
		}
		const raw = await this.api.request({
			command: "ledger",
			ledger_index: isString(id) ? (id as any) : (id as any),
			transactions: false,
			expand: false,
		});

		const ledgerData = (raw as any).result.ledger;
		return {
			id: ledgerData.ledger_hash,
			height: ledgerData.ledger_index,
			previousId: ledgerData.parent_hash,
			time: new Date((ledgerData.close_time + 946684800) * 1000), // Ripple epoch
			raw: ledgerData,
		};
	}

	isSupportedAddressType(addressType: string): boolean {
		return isSupportedAddressType(addressType);
	}

	getSupportedAddressTypes(): AddressType[] {
		return getSupportedAddressTypes();
	}

	determinePathForIndex(accountIndex: number, options?: { addressType?: string }): string {
		const networkType: NetworkType = this.networkType;
		const addressType = options?.addressType as AddressType | undefined;
		const derivationPath: string = determinePathForIndex(accountIndex, addressType, networkType);
		return derivationPath;
	}

	deriveUniPubKeyForPath(seed: Buffer, derivationPath: string): string {
		const uniPubKey: string = deriveUniPubKeyForPath(seed, derivationPath);
		return uniPubKey;
	}
}
