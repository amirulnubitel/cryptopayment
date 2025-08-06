/**
 * Integration example showing how to use the coinlib payment system
 * for building cryptocurrency payment applications
 *
 * This example demonstrates:
 * 1. How to initialize CoinPayments with multiple cryptocurrencies
 * 2. How to create and manage wallets for different coins
 * 3. How to perform transactions across different networks
 * 4. Best practices for error handling and configuration
 */

import { CoinPayments, CoinPaymentsConfig } from "../packages/coinlib";
import type { CoinShortcut, AccountInfo as DerivedAccountInfo } from "../packages/coinlib-hd/hd/types";
import type { MnemonicWordCount, MnemonicValidationResult } from "../packages/coinlib-hd/mnemonic/types";
import { ServerInfo, AccountInfo, Transaction } from "../packages/coinlib-link-types/common";

export class WalletService {
	readonly coinPayments: CoinPayments;
	private config: CoinPaymentsConfig & { mnemonic?: string };

	constructor(config: CoinPaymentsConfig & { mnemonic?: string }) {
		this.config = config;
		this.coinPayments = this.initializeCoinPayments();
	}

	/**
	 * Initialize CoinPayments with configuration
	 */
	private initializeCoinPayments(): CoinPayments {
		const config: CoinPaymentsConfig = {
			network: this.config.network,
			coins: this.config.coins,
			// proxy: {
			//   host: '51.89.219.42',
			//   port: 9050,
			//   type: 5,
			// },
			debug: true,
			// Use provided mnemonic or generate a temporary one for initialization
			...(this.config.mnemonic && { seed: this.config.mnemonic }),
		};

		return new CoinPayments(config);
	}

	generateMnemonic(count: MnemonicWordCount = 12): string {
		return this.coinPayments.generateMnemonic(count);
	}

	validateMnemonic(mnemonic: string): MnemonicValidationResult {
		return this.coinPayments.validateMnemonic(mnemonic);
	}

	getSupportedCoins(): string[] {
		const data = this.coinPayments.getSupportedCoinsByNetwork();
		return data;
	}

	async getInfo(): Promise<ServerInfo> {
		const data = await this.coinPayments.getInfo();
		return data;
	}

	getEstimateFees(addressIndex: number | 0, accountIndex: number | 0) {
		return this.coinPayments.getEstimateFees(addressIndex, accountIndex, {});
	}

	getWallet(addressIndex: number | 0, accountIndex: number | 0, coins: CoinShortcut[] | CoinShortcut): DerivedAccountInfo | DerivedAccountInfo[] {
		return this.coinPayments.getWallet(addressIndex, accountIndex, coins);
	}

	async getTransactionDetails(txid: string): Promise<Transaction> {
		const data = await this.coinPayments.getTransactionDetails(txid);
		return data;
	}

	async getTransactionHistory(address: string, options?: { page?: number; pageSize?: number; details?: "basic" | "tokens" | "tokenBalances" | "txids" | "txs" }): Promise<AccountInfo> {
		const params = options ? { ...options, descriptor: address } : { descriptor: address };
		const data = await this.coinPayments.getTransactionHistory(address, params);
		return data;
	}

	async getBalance(addressIndex: number | 0, accountIndex: number | 0): Promise<Pick<AccountInfo, "balance" | "availableBalance">> {
		const data = await this.coinPayments.getBalance(addressIndex, accountIndex);
		return {
			balance: this.coinPayments.fromBaseUnit(data.balance),
			availableBalance: this.coinPayments.fromBaseUnit(data.availableBalance),
		};
	}
}
