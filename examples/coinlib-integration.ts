/**
 * Integration example showing how to use the coinlib payment system
 * for building cryptocurrency payment applications
 *
 * This example demonstrates:
 * 1. How to initialize Coinlib with multiple cryptocurrencies
 * 2. How to create and manage wallets for different coins
 * 3. How to perform transactions across different networks
 * 4. Best practices for error handling and configuration
 */

import { Coinlib, CoinlibConfig } from "../packages/coinlib";
import type { CoinShortcut, DerivedAccountInfo } from "../packages/coinlib-hd/hd/types";
import type { MnemonicWordCount, MnemonicValidationResult } from "../packages/coinlib-hd/mnemonic/types";
import { ServerInfo, AccountInfo, Transaction } from "../packages/coinlib-link-types/common";
import { AccountInfoParams } from "../packages/coinlib-link-types/params";

export class WalletService {
	readonly coinlib: Coinlib;
	private config: CoinlibConfig & { mnemonic?: string };

	constructor(config: CoinlibConfig & { mnemonic?: string }) {
		this.config = config;
		this.coinlib = this.initializeCoinlib();
	}

	/**
	 * Initialize Coinlib with configuration
	 */
	private initializeCoinlib(): Coinlib {
		const config: CoinlibConfig = {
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

		return new Coinlib(config);
	}

	generateMnemonic(count: MnemonicWordCount = 12): string {
		return this.coinlib.generateMnemonic(count);
	}

	validateMnemonic(mnemonic: string): MnemonicValidationResult {
		return this.coinlib.validateMnemonic(mnemonic);
	}

	getSupportedCoins(): string[] {
		const data = this.coinlib.getSupportedCoinsByNetwork();
		return data;
	}

	async getInfo(): Promise<ServerInfo> {
		const data = await this.coinlib.getInfo();
		return data;
	}

	getEstimateFees(address: string, toAddress: string, value: string) {
		return this.coinlib.getEstimateFees(address, toAddress, value);
	}

	getWallet(addressIndex: number | 0, accountIndex: number | 0, coins: CoinShortcut[] | CoinShortcut): DerivedAccountInfo | DerivedAccountInfo[] {
		return this.coinlib.getWallet(addressIndex, accountIndex, coins);
	}

	async getTransactionDetails(txid: string): Promise<Transaction> {
		const data = await this.coinlib.getTransactionDetails(txid);
		return data;
	}

	async getTransactionHistory(address: string, options: Pick<AccountInfoParams, "details" | "tokens" | "page" | "pageSize">): Promise<AccountInfo> {
		const data = await this.coinlib.getTransactionHistory(address, options);
		return data;
	}

	async getBalance(address: string): Promise<Pick<AccountInfo, "balance" | "availableBalance">> {
		const data = await this.coinlib.getBalance(address);
		return data;
	}

	async swapTransaction(privateKey: string, fromAddress: string, toCoins: CoinShortcut, amount: number | string): Promise<{ txid: string }> {
		const data = await this.coinlib.swapTransaction(privateKey, fromAddress, toCoins, amount);
		return data;
	}

	async stakeTransaction(
		privateKey: string,
		fromAddress: string,
		feeRate: number | string,
		amount: number | string,
		options?: {
			stakePrivateKey?: string;
			poolId?: string;
			validatorAddress?: string;
		}
	): Promise<{ txid: string }> {
		const data = await this.coinlib.stakeTransaction(privateKey, fromAddress, feeRate, amount, options);
		return data;
	}

	async signTransaction(privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate?: number | string): Promise<{ txid: string; hash: string }> {
		const data = await this.coinlib.signTransaction(privateKey, fromAddress, toAddress, amount, feeRate);
		return data;
	}

	validateAddress(address: string): { isValid: boolean; addressType?: string } {
		return this.coinlib.validateAddress(address);
	}
}
