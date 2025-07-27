import { BalanceMonitor, GetBalanceActivityOptions, RetrieveBalanceActivitiesResult, BalanceActivityCallback, BalanceActivity, NetworkType, isMatchingError } from "../coinlib-common/index.js";
import * as xrpl from "xrpl";
import { assertValidAddress } from "./helpers.js";
import { NOT_FOUND_ERRORS } from "./constants.js";
import { RippleConnected } from "./RippleConnected.js";
import { RippleBalanceMonitorConfig } from "./types.js";
import { EventEmitter } from "events";

export class RippleBalanceMonitor extends RippleConnected implements BalanceMonitor {
	private readonly txEmitter = new EventEmitter();
	private readonly subscribedAddresses = new Set<string>();

	constructor(config: RippleBalanceMonitorConfig) {
		super(config);
	}

	async init() {
		await super.init();
		// Set up event listeners for transaction streams
		this.setupTransactionEventHandlers();
	}

	async destroy() {
		// Clean up event listeners
		this.txEmitter.removeAllListeners();
		this.subscribedAddresses.clear();
		await super.destroy();
	}

	private setupTransactionEventHandlers() {
		// Listen for validated transactions from xrpl client
		this.api.on("transaction", (tx: any) => {
			this.handleTransaction(tx);
		});

		// Listen for ledger closes
		this.api.on("ledgerClosed", (ledger: any) => {
			this.logger.debug("Ledger closed:", ledger.ledger_index);
		});

		// Handle connection events
		this.api.on("connected", () => {
			this.logger.debug("XRPL client connected, resubscribing to addresses");
			this.resubscribeAddresses();
		});

		this.api.on("disconnected", () => {
			this.logger.debug("XRPL client disconnected");
		});
	}

	private async resubscribeAddresses() {
		if (this.subscribedAddresses.size > 0) {
			const addresses = Array.from(this.subscribedAddresses);
			this.logger.debug(`Resubscribing to ${addresses.length} addresses after reconnection`);
			try {
				await this.subscribeAddresses(addresses);
			} catch (error) {
				this.logger.error("Failed to resubscribe addresses:", error);
			}
		}
	}

	private handleTransaction(tx: any) {
		// Process validated transactions for subscribed addresses
		if (tx.validated && tx.transaction) {
			const transaction = tx.transaction;
			const meta = tx.meta;

			// Check if this transaction affects any of our subscribed addresses
			const affectedAddresses = this.getAffectedAddresses(transaction, meta);

			for (const address of affectedAddresses) {
				if (this.subscribedAddresses.has(address)) {
					this.logger.debug(`Transaction ${transaction.hash} affects monitored address ${address}`);
					// Emit transaction event for this address
					this.txEmitter.emit("tx", { address, tx: transaction, meta });
				}
			}
		}
	}

	private getAffectedAddresses(transaction: any, meta: any): string[] {
		const addresses = new Set<string>();

		// Add sender address (always present)
		if (transaction.Account) {
			addresses.add(transaction.Account);
		}

		// Add destination address for Payment transactions
		if (transaction.Destination) {
			addresses.add(transaction.Destination);
		}

		// Handle specific transaction types and their special fields
		switch (transaction.TransactionType) {
			case "Payment":
				// For payments, check for path payments which might affect intermediary accounts
				if (transaction.Paths && Array.isArray(transaction.Paths)) {
					for (const path of transaction.Paths) {
						for (const step of path) {
							if (step.account) {
								addresses.add(step.account);
							}
							// Also check for issuer in currency objects
							if (step.currency && step.issuer) {
								addresses.add(step.issuer);
							}
						}
					}
				}

				// Check SendMax for issued currencies
				if (transaction.SendMax && typeof transaction.SendMax === "object" && transaction.SendMax.issuer) {
					addresses.add(transaction.SendMax.issuer);
				}

				// Check Amount for issued currencies
				if (transaction.Amount && typeof transaction.Amount === "object" && transaction.Amount.issuer) {
					addresses.add(transaction.Amount.issuer);
				}
				break;

			case "OfferCreate":
			case "OfferCancel":
				// Check TakerGets and TakerPays for issuers
				if (transaction.TakerGets && typeof transaction.TakerGets === "object" && transaction.TakerGets.issuer) {
					addresses.add(transaction.TakerGets.issuer);
				}
				if (transaction.TakerPays && typeof transaction.TakerPays === "object" && transaction.TakerPays.issuer) {
					addresses.add(transaction.TakerPays.issuer);
				}
				break;

			case "TrustSet":
				// TrustSet affects the account setting trust and the issuer
				if (transaction.LimitAmount && transaction.LimitAmount.issuer) {
					addresses.add(transaction.LimitAmount.issuer);
				}
				break;

			case "EscrowCreate":
			case "EscrowFinish":
			case "EscrowCancel":
				// Escrow transactions can have a destination
				if (transaction.Destination) {
					addresses.add(transaction.Destination);
				}
				break;

			case "PaymentChannelCreate":
			case "PaymentChannelFund":
			case "PaymentChannelClaim":
				// Payment channel transactions affect destination
				if (transaction.Destination) {
					addresses.add(transaction.Destination);
				}
				break;

			case "CheckCreate":
			case "CheckCash":
			case "CheckCancel":
				// Check transactions involve destination
				if (transaction.Destination) {
					addresses.add(transaction.Destination);
				}
				break;

			case "DepositPreauth":
				// DepositPreauth affects the authorized account
				if (transaction.Authorize) {
					addresses.add(transaction.Authorize);
				}
				if (transaction.Unauthorize) {
					addresses.add(transaction.Unauthorize);
				}
				break;

			case "AccountSet":
			case "AccountDelete":
				// These only affect the account itself (already added)
				break;

			case "RegularKeySet":
				// RegularKeySet might reference another account as the regular key
				if (transaction.RegularKey) {
					addresses.add(transaction.RegularKey);
				}
				break;

			case "SetOracle":
			case "DeleteOracle":
				// Oracle transactions only affect the account itself
				break;
		}

		// Extract additional addresses from metadata using helper methods
		const metadataAddresses = this.extractAddressesFromMetadata(meta);
		metadataAddresses.forEach((addr) => addresses.add(addr));

		// Filter out any invalid addresses and return as array
		const validAddresses = Array.from(addresses).filter((addr) => {
			// Basic validation for Ripple addresses
			return typeof addr === "string" && addr.startsWith("r") && addr.length >= 25 && addr.length <= 35 && /^r[1-9A-HJ-NP-Za-km-z]{25,34}$/.test(addr); // More strict regex validation
		});

		this.logger.debug(`Extracted ${validAddresses.length} affected addresses from transaction ${transaction.hash || "unknown"}:`, validAddresses);

		return validAddresses;
	}

	/**
	 * Extract addresses from a specific node data structure
	 */
	private extractAddressesFromNode(nodeData: any): string[] {
		const addresses: string[] = [];

		// Helper function to add address if valid
		const addIfValid = (addr: any) => {
			if (typeof addr === "string" && addr.startsWith("r") && addr.length >= 25 && addr.length <= 35) {
				addresses.push(addr);
			}
		};

		// Check all possible fields where addresses might be found
		const fieldsToCheck = ["NewFields", "FinalFields", "PreviousFields"];

		for (const fieldName of fieldsToCheck) {
			const fields = nodeData[fieldName];
			if (!fields) continue;

			// Common address fields
			addIfValid(fields.Account);
			addIfValid(fields.Destination);
			addIfValid(fields.Authorize);
			addIfValid(fields.Unauthorize);
			addIfValid(fields.Target);
			addIfValid(fields.Issuer);

			// For RippleState (trust lines), extract both sides
			if (nodeData.LedgerEntryType === "RippleState") {
				// RippleState balance field contains two accounts
				if (fields.Balance && typeof fields.Balance === "object") {
					addIfValid(fields.Balance.issuer);
				}

				// Check high/low limit fields
				if (fields.HighLimit && typeof fields.HighLimit === "object") {
					addIfValid(fields.HighLimit.issuer);
				}
				if (fields.LowLimit && typeof fields.LowLimit === "object") {
					addIfValid(fields.LowLimit.issuer);
				}
			}

			// For DirectoryNode, check owner
			if (nodeData.LedgerEntryType === "DirectoryNode") {
				addIfValid(fields.Owner);
			}

			// For SignerList, check signers
			if (nodeData.LedgerEntryType === "SignerList" && fields.SignerEntries) {
				for (const entry of fields.SignerEntries) {
					if (entry.SignerEntry && entry.SignerEntry.Account) {
						addIfValid(entry.SignerEntry.Account);
					}
				}
			}
		}

		return addresses;
	}

	/**
	 * Extract addresses from XRPL transaction metadata
	 */
	private extractAddressesFromMetadata(meta: any): string[] {
		const addresses: string[] = [];

		if (!meta) return addresses;

		// Check AffectedNodes
		if (meta.AffectedNodes && Array.isArray(meta.AffectedNodes)) {
			for (const node of meta.AffectedNodes) {
				const nodeData = node.ModifiedNode || node.CreatedNode || node.DeletedNode;
				if (nodeData) {
					addresses.push(...this.extractAddressesFromNode(nodeData));
				}
			}
		}

		// Check for balance changes (some implementations provide this)
		if (meta.BalanceChanges) {
			for (const [account, changes] of Object.entries(meta.BalanceChanges)) {
				if (typeof account === "string" && account.startsWith("r")) {
					addresses.push(account);
				}
			}
		}

		// Check delivered amount (for partial payments)
		if (meta.delivered_amount && typeof meta.delivered_amount === "object") {
			if (meta.delivered_amount.issuer) {
				addresses.push(meta.delivered_amount.issuer);
			}
		}

		return addresses;
	}

	async subscribeAddresses(addresses: string[]) {
		for (const address of addresses) {
			assertValidAddress(address);
			this.subscribedAddresses.add(address);
		}

		try {
			const res = await this._retryDced(() =>
				this.api.request({
					command: "subscribe",
					accounts: addresses,
				})
			);
			if ((res as any).status === "success") {
				this.logger.log("Ripple successfully subscribed to addresses", addresses);
			} else {
				this.logger.warn("Ripple subscribe unsuccessful", res);
			}
		} catch (e) {
			this.logger.error("Failed to subscribe to ripple addresses", (e as Error).message || String(e));
			throw e;
		}
	}

	onBalanceActivity(callbackFn: BalanceActivityCallback) {
		// Set up event listener for balance activities
		this.txEmitter.on("tx", async ({ address, tx, meta }) => {
			try {
				// Convert transaction to balance activity
				const activities = await this.txToBalanceActivity(address, { transaction: tx, meta });

				// Call the callback function with the balance activities array
				if (activities.length > 0) {
					await callbackFn(activities, { transaction: tx, meta });
				}
			} catch (error) {
				this.logger.error(`Error processing balance activity for address ${address}:`, error);
			}
		});
	}

	async retrieveBalanceActivities(address: string, callbackFn: BalanceActivityCallback, options: GetBalanceActivityOptions = {}): Promise<RetrieveBalanceActivitiesResult> {
		assertValidAddress(address);
		const { from: fromOption, to: toOption } = options;

		// Convert from/to options to ledger indexes
		// from and to can be either numbers (ledger indexes) or BalanceActivity objects with confirmationNumber
		let fromLedger: number;
		let toLedger: number;

		if (fromOption) {
			if (typeof fromOption === "object" && "confirmationNumber" in fromOption) {
				fromLedger = Number(fromOption.confirmationNumber);
			} else {
				fromLedger = Number(fromOption);
			}
		} else {
			fromLedger = 0; // Start from earliest ledger
		}

		if (toOption) {
			if (typeof toOption === "object" && "confirmationNumber" in toOption) {
				toLedger = Number(toOption.confirmationNumber);
			} else {
				toLedger = Number(toOption);
			}
		} else {
			// Default to current ledger
			try {
				const serverInfo = (await this._retryDced(() =>
					this.api.request({
						command: "server_info",
					})
				)) as any;
				toLedger = serverInfo?.result?.info?.validated_ledger?.seq || 999999999;
			} catch (e) {
				this.logger.warn("Could not get current ledger, using high number:", e);
				toLedger = 999999999;
			}
		}

		this.logger.debug(`Retrieving balance activities for ${address} from ledger ${fromLedger} to ${toLedger}`);

		const limit = 50; // Number of transactions to fetch per page
		let marker: any = undefined; // Pagination marker for xrpl
		let transactionCount = 0;

		try {
			while (true) {
				// Use account_tx command to get transactions for the address
				const request: any = {
					command: "account_tx",
					account: address,
					limit,
					forward: true, // Get transactions in ascending order (oldest first)
				};

				// Add ledger range if specified
				if (fromLedger > 0) {
					request.ledger_index_min = fromLedger;
				}
				if (toLedger < 999999999) {
					request.ledger_index_max = toLedger;
				}

				// Add pagination marker if we have one
				if (marker) {
					request.marker = marker;
				}

				const response = (await this._retryDced(() => this.api.request(request))) as any;

				if (!response?.result?.transactions) {
					this.logger.debug(`No transactions found for address ${address}`);
					break;
				}

				const transactions = response.result.transactions;
				this.logger.debug(`Retrieved ${transactions.length} transactions for ${address} (page with marker: ${marker ? "yes" : "no"})`);

				// Process each transaction
				for (const txWrapper of transactions) {
					const tx = txWrapper.tx || txWrapper; // Handle different response formats
					const meta = txWrapper.meta;
					const ledgerIndex = tx.ledger_index || meta?.ledger_index;

					// Skip transactions outside our range
					if (fromLedger > 0 && ledgerIndex < fromLedger) {
						continue;
					}
					if (toLedger < 999999999 && ledgerIndex > toLedger) {
						continue;
					}

					// Convert transaction to balance activity
					try {
						const activities = await this.txToBalanceActivity(address, { transaction: tx, meta });

						if (activities.length > 0) {
							await callbackFn(activities, { transaction: tx, meta });
							transactionCount++;
						}
					} catch (error) {
						this.logger.error(`Error processing transaction ${tx.hash || "unknown"}:`, error);
						// Continue processing other transactions
					}
				}

				// Check if there are more transactions to fetch
				marker = response.result.marker;
				if (!marker || transactions.length < limit) {
					// No more transactions
					break;
				}

				// Add a small delay to avoid overwhelming the server
				await new Promise((resolve) => setTimeout(resolve, 100));
			}

			this.logger.debug(`Completed retrieving balance activities for ${address}. Processed ${transactionCount} transactions.`);

			return {
				from: String(fromLedger),
				to: String(toLedger),
			};
		} catch (error) {
			if (isMatchingError(error as Error, NOT_FOUND_ERRORS)) {
				this.logger.debug(`Address ${address} not found or has no transactions`);
				return {
					from: String(fromLedger),
					to: String(toLedger),
				};
			}

			this.logger.error(`Error retrieving balance activities for ${address}:`, error);
			throw error;
		}
	}

	async isAddressWithLegacyTxs(address: string): Promise<{ hasLegacyTxs: boolean }> {
		// A very rough approximation. Should be replaced by a more comprehensive check.
		try {
			// Get basic server info to see the completed ledgers range
			const serverInfo = (await this._retryDced(() =>
				this.api.request({
					command: "server_info",
				})
			)) as any;
			this.logger.debug("Server info:", serverInfo);

			if (!serverInfo?.result?.info?.complete_ledgers) {
				this.logger.warn("Unable to determine server ledger range");
				return { hasLegacyTxs: false };
			}

			const completeLedgers = serverInfo.result.info.complete_ledgers.split("-");
			const startLedger = parseInt(completeLedgers[0], 10);

			this.logger.debug(`Server has ledgers from ${startLedger}`);

			// This is a simplified check - if the server starts from a low ledger number,
			// it might contain legacy transactions. Adjust threshold as needed.
			const hasLegacyTxs = startLedger < 10000000; // Approximate threshold

			return { hasLegacyTxs };
		} catch (e) {
			this.logger.warn("Failed to check for legacy transactions:", (e as Error).message || String(e));
			return { hasLegacyTxs: false };
		}
	}

	async txToBalanceActivity(address: string, tx: object): Promise<BalanceActivity[]> {
		try {
			// Handle both raw xrpl transaction objects and our wrapped format
			const transaction = (tx as any).transaction || tx;
			const meta = (tx as any).meta;

			// Skip if not a Payment transaction
			if (!transaction || transaction.TransactionType !== "Payment") {
				return [];
			}

			// Skip failed transactions
			if (meta && meta.TransactionResult && !meta.TransactionResult.startsWith("tes")) {
				this.logger.debug(`Skipping failed transaction ${transaction.hash}: ${meta.TransactionResult}`);
				return [];
			}

			// Determine if this address is involved in the transaction
			const isReceiver = transaction.Destination === address;
			const isSender = transaction.Account === address;

			if (!isReceiver && !isSender) {
				return [];
			}

			// Get transaction details
			const txHash = transaction.hash || "unknown";
			const amount = typeof transaction.Amount === "string" ? xrpl.dropsToXrp(transaction.Amount) : transaction.Amount.value || "0";
			const fee = transaction.Fee ? xrpl.dropsToXrp(transaction.Fee).toString() : "0";
			const type = isReceiver ? "in" : "out";

			// Get extra ID (destination tag)
			let extraId: string | null = null;
			if (isReceiver && transaction.DestinationTag) {
				extraId = String(transaction.DestinationTag);
			} else if (isSender && transaction.SourceTag) {
				extraId = String(transaction.SourceTag);
			}

			// Get confirmation details
			const confirmationNumber = transaction.ledger_index || meta?.ledger_index || 0;
			const sequence = transaction.Sequence || 0;

			// Convert Ripple timestamp to JavaScript Date
			// Ripple epoch starts at January 1, 2000 (00:00 UTC)
			// JavaScript epoch starts at January 1, 1970 (00:00 UTC)
			// Difference is 946684800 seconds
			let timestamp = new Date();
			if (transaction.date) {
				const rippleEpochOffset = 946684800; // Seconds between 1970 and 2000
				timestamp = new Date((transaction.date + rippleEpochOffset) * 1000);
			} else if (meta?.date) {
				const rippleEpochOffset = 946684800;
				timestamp = new Date((meta.date + rippleEpochOffset) * 1000);
			}

			// Create activity sequence for ordering
			const primarySequence = String(confirmationNumber).padStart(12, "0");
			const secondarySequence = String(sequence).padStart(8, "0");
			const tertiarySequence = type === "out" ? "00" : "01";
			const activitySequence = `${primarySequence}.${secondarySequence}.${tertiarySequence}`;

			// Create the balance activity
			const activity: BalanceActivity = {
				type,
				networkType: this.networkType,
				networkSymbol: "XRP",
				assetSymbol: "XRP",
				address,
				extraId,
				amount: type === "out" ? `-${amount}` : amount,
				externalId: txHash,
				activitySequence,
				confirmationId: meta?.ledger_hash || "",
				confirmationNumber: confirmationNumber,
				timestamp,
			};

			const activities: BalanceActivity[] = [activity];

			// Add fee activity for sender
			if (isSender && parseFloat(fee) > 0) {
				const feeActivity: BalanceActivity = {
					type: "fee",
					networkType: this.networkType,
					networkSymbol: "XRP",
					assetSymbol: "XRP",
					address,
					extraId: null,
					amount: `-${fee}`,
					externalId: txHash,
					activitySequence: `${primarySequence}.${secondarySequence}.02`,
					confirmationId: meta?.ledger_hash || "",
					confirmationNumber: confirmationNumber,
					timestamp,
				};
				activities.push(feeActivity);
			}

			return activities;
		} catch (error) {
			this.logger.error("Error converting Ripple transaction to balance activity:", error);
			return [];
		}
	}
}
