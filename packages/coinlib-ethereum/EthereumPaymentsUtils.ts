import { PaymentsUtils, Payport, AutoFeeLevels, FeeRate, FeeRateType, NetworkType, BalanceResult, TransactionStatus, BlockInfo, GetTransactionHistoryOptions, TransactionHistoryResult, TransactionHistoryItem, BigNumber, buffToHex, hexToBuff, strip0x, prepend0x } from "../coinlib-common/index.js";
import { Logger, DelegateLogger, assertType, Numeric } from "../ts-common/index.js";
import { BlockbookEthereum } from "../coinlib-client/index.js";
import InputDataDecoder from "ethereum-input-data-decoder";
import Web3 from "web3";
import Contract from "web3-eth-contract";

import { PACKAGE_NAME, DEFAULT_ADDRESS_FORMAT, MIN_SWEEPABLE_WEI, TOKEN_WALLET_ABI, TOKEN_WALLET_ABI_LEGACY, FULL_ERC20_TOKEN_METHODS_ABI, DEFAULT_MAINNET_CONSTANTS, DEFAULT_TESTNET_CONSTANTS, DEFAULT_MAINNET_SERVER, DEFAULT_TESTNET_SERVER, DEFAULT_DECIMALS } from "./constants.js";
import { EthereumAddressFormat, EthereumAddressFormatT, EthereumPaymentsUtilsConfig, EthereumStandardizedTransaction, EthereumStandardizedReceipt, EthereumTransactionInfo, NetworkConstants } from "./types.js";
import { isValidXprv, isValidXpub } from "./bip44.js";
import { NetworkData } from "./NetworkData.js";
import { retryIfDisconnected, deriveProxyCreate2Address } from "./utils.js";
import { UnitConvertersUtil } from "./UnitConvertersUtil.js";
import * as SIGNATURE from "./erc20/constants.js";
import * as ethJsUtil from "@ethereumjs/util";
import { determinePathForIndex, deriveUniPubKeyForPath, isSupportedAddressType, getSupportedAddressTypes } from "./helpers.js";

export class EthereumPaymentsUtils extends UnitConvertersUtil implements PaymentsUtils {
	readonly networkName: string;
	readonly networkType: NetworkType;
	readonly coinSymbol: string;
	readonly coinName: string;
	readonly coinDecimals: number;
	readonly tokenAddress?: string;
	readonly networkConstants: Required<NetworkConstants>;
	readonly nativeCoinSymbol: string;
	readonly nativeCoinName: string;
	readonly nativeCoinDecimals: number;

	logger: Logger;
	web3: Web3;
	eth: Web3["eth"];
	networkData: NetworkData;
	blockBookApi?: BlockbookEthereum;

	constructor(config: EthereumPaymentsUtilsConfig) {
		super({
			coinDecimals: config.decimals,
			nativeDecimals: config.networkConstants?.nativeCoinDecimals ?? DEFAULT_DECIMALS,
		});

		this.logger = new DelegateLogger(config.logger, PACKAGE_NAME);
		this.networkType = config.network || NetworkType.Mainnet;
		this.networkConstants = {
			...(this.networkType === NetworkType.Mainnet ? DEFAULT_MAINNET_CONSTANTS : DEFAULT_TESTNET_CONSTANTS),
			...config.networkConstants,
		};
		this.networkName = this.networkConstants.networkName;
		this.nativeCoinName = this.networkConstants.nativeCoinName;
		this.nativeCoinSymbol = this.networkConstants.nativeCoinSymbol;
		this.nativeCoinDecimals = this.networkConstants.nativeCoinDecimals;

		if (config.tokenAddress) {
			// ERC20 case
			if (!config.name) {
				throw new Error(`Expected config.name to be provided for tokenAddress ${config.tokenAddress}`);
			}
			if (!config.symbol) {
				throw new Error(`Expected config.symbol to be provided for tokenAddress ${config.tokenAddress}`);
			}
			if (!config.decimals) {
				throw new Error(`Expected config.decimals to be provided for tokenAddress ${config.tokenAddress}`);
			}
		} else {
			// ether case
			if (config.name && config.name !== this.nativeCoinName) {
				throw new Error(`Unexpected config.name ${config.name} provided without config.tokenAddress`);
			}
			if (config.symbol && config.symbol !== this.nativeCoinSymbol) {
				throw new Error(`Unexpected config.symbol ${config.symbol} provided without config.tokenAddress`);
			}
			if (config.decimals && config.decimals !== this.nativeCoinDecimals) {
				throw new Error(`Unexpected config.decimals ${config.decimals} provided without config.tokenAddress`);
			}
		}

		this.coinName = config.name ?? this.nativeCoinName;
		this.coinSymbol = config.symbol ?? this.nativeCoinSymbol;
		this.coinDecimals = config.decimals ?? this.nativeCoinDecimals;

		const fullNode = config.fullNode ?? this.networkType === NetworkType.Testnet ? DEFAULT_TESTNET_SERVER[0] : "";
		const blockbookNode = config.blockbookNode ?? this.networkType === NetworkType.Mainnet ? DEFAULT_MAINNET_SERVER : DEFAULT_TESTNET_SERVER;

		this.networkData = new NetworkData({
			web3Config: {
				web3: config.web3,
				fullNode: fullNode,
				providerOptions: config.providerOptions,
			},
			logger: this.logger,
			blockBookConfig: {
				nodes: blockbookNode,
				api: config.blockbookApi,
				requestTimeoutMs: config.requestTimeoutMs,
			},
			gasStationUrl: config.gasStation,
			requestTimeoutMs: config.requestTimeoutMs,
		});

		this.web3 = this.networkData.web3Service.web3;
		this.eth = this.web3.eth;
		this.blockBookApi = this.networkData.blockBookService.api ?? undefined;

		// standardize call depends on this.web3 so it must come last here
		this.tokenAddress = config.tokenAddress ? this.standardizeAddressOrThrow(config.tokenAddress) : undefined;
	}

	protected newContract(...args: ConstructorParameters<typeof Contract>) {
		const contract = new Contract(...args);
		contract.setProvider(this.web3.currentProvider);
		return contract;
	}

	async init() {}
	async destroy() {}

	isValidAddress(address: string, options: { format?: string } = {}): boolean {
		const { format } = options;
		if (format === EthereumAddressFormat.Lowercase) {
			return this.web3.utils.isAddress(address) && address === address.toLowerCase();
		} else if (format === EthereumAddressFormat.Checksum) {
			return this.web3.utils.checkAddressCheckSum(address);
		}
		return this.web3.utils.isAddress(address);
	}

	standardizeAddress(address: string, options?: { format?: string }): string | null {
		// Don't pass options into isValidAddress because it'll check if it matches the format
		// option, but we want to allow ANY valid address to be standardized by this method.
		if (!this.isValidAddress(address)) {
			return null;
		}
		const format = assertType(EthereumAddressFormatT, options?.format ?? DEFAULT_ADDRESS_FORMAT, "format");
		if (format === EthereumAddressFormat.Lowercase) {
			return prepend0x(address.toLowerCase());
		} else {
			return this.web3.utils.toChecksumAddress(address);
		}
	}

	standardizeAddressOrThrow(address: string, options?: { format?: string }): string {
		const standardized = this.standardizeAddress(address, options);
		if (standardized === null) {
			throw new Error(`Invalid ${this.networkName} address: ${address}`);
		}
		return standardized;
	}

	isValidExtraId(extraId: unknown): boolean {
		return false;
	}

	// XXX Payport methods can be moved to payments-common
	isValidPayport(payport: Payport): payport is Payport {
		return Payport.is(payport) && !this._getPayportValidationMessage(payport);
	}

	validatePayport(payport: Payport): void {
		const message = this._getPayportValidationMessage(payport);
		if (message) {
			throw new Error(message);
		}
	}

	getPayportValidationMessage(payport: Payport): string | undefined {
		try {
			payport = assertType(Payport, payport, "payport");
		} catch (e) {
			return (e as Error).message;
		}
		return this._getPayportValidationMessage(payport);
	}

	isValidXprv(xprv: string): boolean {
		return isValidXprv(xprv);
	}

	isValidXpub(xpub: string): boolean {
		return isValidXpub(xpub);
	}

	isValidPrivateKey(prv: string): boolean {
		try {
			return ethJsUtil.isValidPrivate(hexToBuff(prv));
		} catch (e) {
			return false;
		}
	}

	isValidPublicKey(pub: string): boolean {
		try {
			return ethJsUtil.isValidPublic(hexToBuff(pub), true);
		} catch (e) {
			return false;
		}
	}

	isAddressEqual(address1: string, address2: string) {
		return strip0x(address1.toLowerCase()) === strip0x(address2.toLowerCase());
	}

	privateKeyToAddress(prv: string): string {
		return this.standardizeAddressOrThrow(buffToHex(Buffer.from(ethJsUtil.privateToAddress(hexToBuff(prv)))));
	}

	publicKeyToAddress(pub: string): string {
		return this.standardizeAddressOrThrow(buffToHex(Buffer.from(ethJsUtil.publicToAddress(hexToBuff(pub), true))));
	}

	private _getPayportValidationMessage(payport: Payport): string | undefined {
		try {
			const { address } = payport;
			if (!this.isValidAddress(address)) {
				return `Invalid ${this.networkName} payport address`;
			}
		} catch (e) {
			return `Invalid ${this.networkName} payport address`;
		}
		return undefined;
	}

	async getFeeRateRecommendation(level: AutoFeeLevels): Promise<FeeRate> {
		const gasPrice = await this.networkData.getGasPrice(level);
		return {
			feeRate: gasPrice,
			feeRateType: FeeRateType.BasePerWeight,
		};
	}

	async _retryDced<T>(fn: () => Promise<T>): Promise<T> {
		return retryIfDisconnected(fn, this.logger);
	}

	async getCurrentBlockNumber() {
		return this.networkData.getCurrentBlockNumber();
	}

	isAddressBalanceSweepable(balanceEth: Numeric): boolean {
		return this.toBaseDenominationBigNumberNative(balanceEth).gt(MIN_SWEEPABLE_WEI);
	}

	async getAddressBalanceERC20(address: string, tokenAddress: string): Promise<BalanceResult> {
		const balance = await this.networkData.getAddressBalanceERC20(address, tokenAddress);

		// Balance is now already in main denomination from NetworkData
		const sweepable = new BigNumber(balance).gt(0);

		return {
			confirmedBalance: balance,
			unconfirmedBalance: "0",
			spendableBalance: balance,
			sweepable,
			requiresActivation: false,
		};
	}

	async getAddressBalance(address: string): Promise<BalanceResult> {
		if (this.tokenAddress) {
			return this.getAddressBalanceERC20(address, this.tokenAddress);
		}
		const balance = await this.networkData.getAddressBalance(address);
		const confirmedBalance = this.toMainDenomination(balance).toString();
		const sweepable = this.isAddressBalanceSweepable(confirmedBalance);

		return {
			confirmedBalance,
			unconfirmedBalance: "0",
			spendableBalance: confirmedBalance,
			sweepable,
			requiresActivation: false,
		};
	}

	async getAddressNextSequenceNumber(address: string) {
		return this.networkData.getNextNonce(address);
	}

	async getAddressNextSequenceNumberFresh(address: string) {
		return (this.networkData as any).getNextNonceFresh?.(address) ?? this.networkData.getNextNonce(address);
	}

	async getAddressUtxos() {
		return [];
	}

	private getErc20TransferLogAmount(receipt: EthereumStandardizedReceipt, tokenDecimals: number, txHash: string): string {
		const txReceiptLogs = receipt.logs;
		const transferLog = txReceiptLogs.find((log) => log.topics[0] === SIGNATURE.LOG_TOPIC_ERC20_TRANSFER);
		if (!transferLog) {
			// this.logger.warn(`Cannot find ERC20 Transfer event log for ${txHash}, defaulting to 0`)
			return "0";
		}

		const unitConverter = this.getCustomUnitConverter(tokenDecimals);

		return unitConverter.toMainDenominationString(transferLog.data);
	}

	private checkErc20TransferLogAmount(receipt: EthereumStandardizedReceipt, tokenDecimals: number, txHash: string, inputAmount: string) {
		const actualAmount = this.getErc20TransferLogAmount(receipt, tokenDecimals, txHash);

		// Sometimes the transfer logs don't show up, so don't use the amount returned from this check
		// See https://ethereum.stackexchange.com/a/61967
		// If the transaction executed successfully, we can safely assume the amount in input data is
		// the actual amount transferred
		if (inputAmount !== actualAmount) {
			// this.logger.warn(
			//   `Transaction ${txHash} tried to transfer ${inputAmount} but ${actualAmount} was logged as transferred`,
			// )
		}
	}

	private getConfirmationStatus(tx: EthereumStandardizedTransaction) {
		let status: TransactionStatus = TransactionStatus.Pending;
		let isExecuted = false;

		const isConfirmed = tx.confirmations >= 1;

		if (isConfirmed) {
			status = TransactionStatus.Confirmed;
			isExecuted = true;
			if (!tx.status) {
				status = TransactionStatus.Failed;
				isExecuted = false;
			}
		}
		return { status, isExecuted, isConfirmed };
	}

	private async getTransactionInfoERC20(txId: string, tokenAddress: string): Promise<EthereumTransactionInfo> {
		const erc20Tx = await this.networkData.getERC20Transaction(txId, tokenAddress);

		let fromAddress = erc20Tx.from;
		let toAddress = erc20Tx.to ?? tokenAddress;
		const { txHash } = erc20Tx;

		// USDT token has decimal place of 6, unlike other tokens that are 18 decimals;
		// so we have to use a custom unitConverter, the default one uses that 18 decimals
		const tokenDecimals = new BigNumber(erc20Tx.tokenDecimals ?? this.coinDecimals).toNumber();
		const customUnitConverter = this.getCustomUnitConverter(tokenDecimals);
		const { status, isExecuted, isConfirmed } = this.getConfirmationStatus(erc20Tx);

		const txInput = erc20Tx.txInput;
		let amount: string;
		let contractAddress: string | undefined;

		const isERC20Transfer = txInput.startsWith(SIGNATURE.ERC20_TRANSFER);
		const isERC20SweepContractDeploy = txInput.startsWith(SIGNATURE.ERC20_SWEEP_CONTRACT_DEPLOY);
		const isERC20SweepContractDeployLegacy = txInput.startsWith(SIGNATURE.ERC20_SWEEP_CONTRACT_DEPLOY_LEGACY);
		const isERC20Proxy = txInput.startsWith(SIGNATURE.ERC20_PROXY);
		const isERC20Sweep = txInput.startsWith(SIGNATURE.ERC20_SWEEP);
		const isERC20SweepLegacy = txInput.startsWith(SIGNATURE.ERC20_SWEEP_LEGACY);

		if (isERC20Transfer) {
			if (!this.isAddressEqual(toAddress, tokenAddress)) {
				// throw new Error(`Transaction ${txId} was sent to different contract: ${toAddress}, Expected: ${tokenAddress}`)
			}
			const inputDecoder = new InputDataDecoder(FULL_ERC20_TOKEN_METHODS_ABI);
			const txData = inputDecoder.decodeData(txInput);

			const expectedInputs = 2;
			if (txData.inputs.length !== expectedInputs) {
				// throw new Error(`ERC20 transfer transaction ${txHash} has ${txData.inputs.length} but ${expectedInputs} were expected`)
			}

			toAddress = txData.inputs[0];
			amount = customUnitConverter.toMainDenominationString(txData.inputs[1].toString());

			if (isExecuted) {
				this.checkErc20TransferLogAmount(erc20Tx.receipt, tokenDecimals, txHash, amount);
			}
		} else if (isERC20SweepContractDeploy || isERC20SweepContractDeployLegacy || isERC20Proxy) {
			amount = "0";
			contractAddress = erc20Tx.contractAddress;
		} else if (isERC20Sweep) {
			const inputDecoder = new InputDataDecoder(TOKEN_WALLET_ABI);
			const txData = inputDecoder.decodeData(txInput);

			const expectedInputs = 4;
			if (txData.inputs.length !== expectedInputs) {
				// throw new Error(`ERC20 proxy sweep transaction ${txHash} has ${txData.inputs.length} but ${expectedInputs} were expected`)
			}
			// For ERC20 sweeps:
			// tx.from is the contract address
			// inputs[0] is salt
			// inputs[1] is the ERC20 contract address (this.tokenAddress)
			// inputs[2] is the recipient of the funds (toAddress)
			// inputs[3] is the amount
			const sweepContractAddress = toAddress;
			if (!sweepContractAddress) {
				// throw new Error(`Transaction ${txHash} should have a to address destination`)
			}

			const proxyAddress = deriveProxyCreate2Address(sweepContractAddress, buffToHex(txData.inputs[0]));

			fromAddress = proxyAddress;
			toAddress = txData.inputs[2];
			amount = customUnitConverter.toMainDenominationString(txData.inputs[3].toString());

			if (isExecuted) {
				this.checkErc20TransferLogAmount(erc20Tx.receipt, tokenDecimals, txHash, amount);
			}
		} else if (isERC20SweepLegacy) {
			const inputDecoder = new InputDataDecoder(TOKEN_WALLET_ABI_LEGACY);
			const txData = inputDecoder.decodeData(txInput);

			const expectedInputs = 2;
			if (txData.inputs.length !== expectedInputs) {
				// throw new Error(`ERC20 legacy sweep transaction ${txHash} has ${txData.inputs.length} but ${expectedInputs} were expected`)
			}

			// For ERC20 legacy sweeps:
			// tx.to is the sweep contract address and source of funds (fromAddress)
			// tx.from is the contract owner address
			// inputs[0] is the ERC20 contract address (this.tokenAddress)
			// inputs[1] is the recipient of the funds (toAddress)
			const sweepContractAddress = toAddress;
			if (!sweepContractAddress) {
				// throw new Error(`Transaction ${txHash} should have a to address destination`)
			}

			fromAddress = sweepContractAddress;
			toAddress = txData.inputs[1];
			amount = this.getErc20TransferLogAmount(erc20Tx.receipt, tokenDecimals, txHash);
		} else {
			amount = "";
			// throw new Error('tx is neither ERC20 token transfer nor sweep')
		}

		const gasPriceStr = String(erc20Tx.gasPrice);
		const gasUsedStr = String(erc20Tx.gasUsed);
		const fee = this.toMainDenomination(new BigNumber(gasPriceStr).multipliedBy(gasUsedStr));

		const result: EthereumTransactionInfo = {
			id: txHash,
			amount,
			fromAddress: this.standardizeAddressOrThrow(fromAddress),
			toAddress: this.standardizeAddressOrThrow(toAddress),
			fromExtraId: null,
			toExtraId: null,
			fromIndex: null,
			toIndex: null,
			fee,
			sequenceNumber: erc20Tx.nonce,
			weight: erc20Tx.gasUsed,
			isExecuted,
			isConfirmed,
			confirmations: erc20Tx.confirmations,
			confirmationId: erc20Tx.blockHash,
			confirmationTimestamp: erc20Tx.blockTime,
			confirmationNumber: erc20Tx.blockHeight,
			status,
			currentBlockNumber: erc20Tx.currentBlockNumber,
			data: erc20Tx,
		};
		// this.logger.debug('getTransactionInfoERC20', txId, tokenAddress, result)

		return result;
	}

	async getTransactionInfo(txid: string): Promise<EthereumTransactionInfo> {
		if (this.tokenAddress) {
			return this.getTransactionInfoERC20(txid, this.tokenAddress);
		}
		const tx = await this.networkData.getTransaction(txid);

		const gasPriceStr = String(tx.gasPrice);
		const gasUsedStr = String(tx.gasUsed);
		const fee = this.toMainDenomination(new BigNumber(gasPriceStr).multipliedBy(gasUsedStr));
		const fromAddress = this.standardizeAddress(tx.from);
		const toAddress = this.standardizeAddress(tx.to ?? tx.contractAddress);
		const { status, isExecuted, isConfirmed } = this.getConfirmationStatus(tx);

		const result: EthereumTransactionInfo = {
			id: tx.txHash,
			amount: this.toMainDenomination(tx.value),
			fromAddress,
			toAddress,
			fromExtraId: null,
			toExtraId: null,
			fromIndex: null,
			toIndex: null,
			fee,
			sequenceNumber: tx.nonce,
			weight: tx.gasUsed,
			isExecuted,
			isConfirmed,
			confirmations: tx.confirmations,
			confirmationId: tx.blockHash ?? null,
			confirmationTimestamp: tx.blockTime,
			confirmationNumber: tx.blockHeight,
			status,
			currentBlockNumber: tx.currentBlockNumber,
			data: tx,
		};
		// this.logger.debug('getTransactionInfo', txid, result)

		return result;
	}

	async getBlock(id?: string | number): Promise<BlockInfo> {
		return this.networkData.getBlock(id ?? "latest");
	}

	async getTransactionHistory(address: string, options: GetTransactionHistoryOptions = {}): Promise<TransactionHistoryResult> {
		if (!this.isValidAddress(address)) {
			throw new Error(`Invalid ${this.coinSymbol} address: ${address}`);
		}

		const { page = 1, limit = 20, startDate, endDate, direction = "all" } = options;

		try {
			// Get address details with transactions from blockbook
			const addressDetails = await this.networkData.getAddressDetails(address, {
				details: "txs",
				page: page,
				pageSize: limit,
			});

			let transactions = (addressDetails as any).transactions || [];

			// Filter by date if provided
			if (startDate || endDate) {
				const startTime = startDate ? new Date(startDate).getTime() / 1000 : 0;
				const endTime = endDate ? new Date(endDate).getTime() / 1000 : Number.MAX_SAFE_INTEGER;

				transactions = transactions.filter((tx: any) => {
					const txTime = tx.blockTime || 0;
					return txTime >= startTime && txTime <= endTime;
				});
			}

			// Convert to standard format
			const transactionItems: TransactionHistoryItem[] = [];
			const currentBlockNumber = await this.getCurrentBlockNumber();

			for (const tx of transactions) {
				try {
					// Standardize each transaction
					const standardizedTx = this.networkData.blockBookService.standardizeTransaction(tx, { currentBlockNumber });

					let transactionItem: TransactionHistoryItem;

					if (this.tokenAddress) {
						// Handle ERC20 token transfers
						transactionItem = await this._processERC20Transaction(tx, address, direction);
					} else {
						// Handle ETH transactions
						transactionItem = this._processETHTransaction(tx, address, direction);
					}

					// Filter by direction if specified and transaction meets criteria
					if (transactionItem) {
						transactionItems.push(transactionItem);
					}
				} catch (error) {
					// Skip transactions that can't be processed
					this.logger.debug(`Skipping transaction ${tx.txid}: ${error}`);
				}
			}

			// Apply direction filtering
			const filteredTransactions = transactionItems.filter((item) => {
				if (direction === "all") return true;

				const isSent = item.fromAddress === address;
				const isReceived = item.toAddress === address;

				if (direction === "sent") return isSent;
				if (direction === "received") return isReceived;

				return true;
			});

			const totalTransactions = addressDetails.txs || 0;
			const totalPages = Math.ceil(totalTransactions / limit);

			return {
				transactions: filteredTransactions,
				page,
				limit,
				total: totalTransactions,
				totalPages,
			};
		} catch (error) {
			throw new Error(`Failed to get transaction history for ${this.coinSymbol} address ${address}: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	private _processETHTransaction(tx: any, address: string, direction: string): TransactionHistoryItem {
		// Extract addresses from transaction structure
		const fromAddress = tx.vin?.[0]?.addresses?.[0] || tx.from || null;
		const toAddress = tx.vout?.[0]?.addresses?.[0] || tx.to || null;

		// Calculate amount in main denomination (ETH)
		const amount = this.toMainDenomination(tx.value || "0");
		const fee = this.toMainDenomination(new BigNumber(tx.ethereumSpecific?.gasUsed || "0").multipliedBy(tx.ethereumSpecific?.gasPrice || "0"));

		return {
			id: tx.txid,
			amount,
			fee,
			fromAddress: fromAddress ? this.standardizeAddress(fromAddress) : null,
			toAddress: toAddress ? this.standardizeAddress(toAddress) : null,
			timestamp: tx.blockTime ? new Date(tx.blockTime * 1000) : null,
			confirmations: tx.confirmations || 0,
			isConfirmed: (tx.confirmations || 0) >= 1,
			status: this._getTransactionStatus(tx),
		};
	}

	private async _processERC20Transaction(tx: any, address: string, direction: string): Promise<TransactionHistoryItem> {
		// Look for ERC20 token transfers in the transaction
		const tokenTransfers = tx.tokenTransfers || [];
		const relevantTransfer = tokenTransfers.find((transfer: any) => transfer.token?.toLowerCase() === this.tokenAddress?.toLowerCase() && (transfer.from?.toLowerCase() === address.toLowerCase() || transfer.to?.toLowerCase() === address.toLowerCase()));

		if (!relevantTransfer) {
			throw new Error(`No relevant ERC20 transfer found for token ${this.tokenAddress}`);
		}

		// Use token-specific decimals if available
		const tokenDecimals = relevantTransfer.decimals || this.coinDecimals;
		const customUnitConverter = this.getCustomUnitConverter(tokenDecimals);

		const amount = customUnitConverter.toMainDenominationString(relevantTransfer.value || "0");

		// Fee is still paid in ETH
		const fee = this.toMainDenominationNative(new BigNumber(tx.ethereumSpecific?.gasUsed || "0").multipliedBy(tx.ethereumSpecific?.gasPrice || "0"));

		return {
			id: tx.txid,
			amount,
			fee,
			fromAddress: relevantTransfer.from ? this.standardizeAddress(relevantTransfer.from) : null,
			toAddress: relevantTransfer.to ? this.standardizeAddress(relevantTransfer.to) : null,
			timestamp: tx.blockTime ? new Date(tx.blockTime * 1000) : null,
			confirmations: tx.confirmations || 0,
			isConfirmed: (tx.confirmations || 0) >= 1,
			status: this._getTransactionStatus(tx),
		};
	}

	private _getTransactionStatus(tx: any): "pending" | "confirmed" | "failed" {
		if ((tx.confirmations || 0) === 0) {
			return "pending";
		}

		// Check if transaction failed (status 0 in ethereumSpecific)
		if (tx.ethereumSpecific?.status === "0" || tx.ethereumSpecific?.status === 0) {
			return "failed";
		}

		return "confirmed";
	}

	isSupportedAddressType(addressType: string): boolean {
		return isSupportedAddressType(addressType);
	}

	getSupportedAddressTypes(): string[] {
		return getSupportedAddressTypes();
	}

	determinePathForIndex(accountIndex: number, addressType?: any): string {
		const networkType: NetworkType = this.networkType;
		const derivationPath: string = determinePathForIndex(accountIndex, addressType, networkType);
		return derivationPath;
	}

	deriveUniPubKeyForPath(seed: Buffer, derivationPath: string): string {
		const uniPubKey: string = deriveUniPubKeyForPath(seed, derivationPath);
		return uniPubKey;
	}
}
