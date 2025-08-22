import type { CoinShortcut, NetworkType, DerivedAccountInfo, CoinInfo, AddressTypesCombined } from "../coinlib-hd/hd/types";
import type { MnemonicWordCount, MnemonicValidationResult, MnemonicLanguage } from "../coinlib-hd/mnemonic/types";
import { HDWallet, validateMnemonic, generateMnemonic, validateAddress, signTransaction, swapTransaction, stakeTransaction, stakeStopTransaction, stakeWithdrawalTransaction, tokenTransaction } from "../coinlib-hd";
import { BigNumber } from "../coinlib-utils";
import BlockchainLink from "../coinlib-link";
import { AccountInfoParams, Utxo } from "../coinlib-link-types";
import { SocksProxyAgentOptions, ServerInfo, AccountInfo, Transaction, TokenInfo } from "../coinlib-link-types/common";
import BlockbookWorker from "../coinlib-link/workers/blockbook";
import RippleWorker from "../coinlib-link/workers/ripple";
import SolanaWorker from "../coinlib-link/workers/solana";
import CardanoWorker from "../coinlib-link/workers/blockfrost";
import StellarWorker from "../coinlib-link/workers/stellar";

export interface CoinlibConfig {
	coins?: CoinShortcut;
	network: NetworkType;
	seed?: string;
	passphrase?: string;
	proxy?: SocksProxyAgentOptions;
	debug?: boolean;
}

export class Coinlib {
	readonly coins: CoinShortcut;
	readonly network: NetworkType;
	readonly wallet: HDWallet;
	readonly account: BlockchainLink;
	readonly proxy?: SocksProxyAgentOptions;
	readonly debug?: boolean;
	readonly seed?: string;
	readonly passphrase?: string;

	constructor(public readonly config: CoinlibConfig) {
		this.network = config.network;
		this.coins = config.coins || "BTC"; // Default to BTC if not specified
		this.proxy = config.proxy;
		this.debug = config.debug;
		this.wallet = this.initHDWallet(config.seed, config.passphrase);
		this.account = this.initCoinlibLink(config.network);
	}

	private initHDWallet(seed?: string, passphrase?: string): HDWallet {
		// Validate mnemonic first
		if (!seed) {
			seed = generateMnemonic(12, { language: "english" });
		}
		const validation = validateMnemonic(seed);
		if (!validation.isValid) {
			throw new Error(`Invalid mnemonic: ${validation.error}`);
		}

		return HDWallet.fromMnemonic(seed, passphrase);
	}

	private initCoinlibLink(network: NetworkType): BlockchainLink {
		const account = this.wallet.getCoinInfo(this.coins, { network });
		return new BlockchainLink({
			name: account.name,
			worker: "",
			server: account.blockchain_link.url,
			timeout: 10000, // 10 seconds for RPC/API calls
			pingTimeout: 5000, // 5 seconds to wait for pong after ping
			keepAlive: true, // Enable periodic ping to keep WS alive
			throttleBlockEvent: 1000, // Emit new block events at most once per second
			debug: this.debug,
			proxy: this.proxy,
			...(account.blockchain_link.type === "blockbook" && {
				worker: BlockbookWorker,
			}),
			...(account.blockchain_link.type === "ripple" && {
				worker: RippleWorker,
			}),
			...(account.blockchain_link.type === "solana" && {
				worker: SolanaWorker,
			}),
			...(account.blockchain_link.type === "blockfrost" && {
				worker: CardanoWorker,
			}),
			...(account.blockchain_link.type === "stellar" && {
				worker: StellarWorker,
			}),
		});
	}

	generateMnemonic(wordCount: MnemonicWordCount = 12, language: MnemonicLanguage = "english"): string {
		return generateMnemonic(wordCount, { language });
	}

	validateMnemonic(seed: string): MnemonicValidationResult {
		return validateMnemonic(seed);
	}

	deriveAccount(addressIndex: number | 0, accountIndex: number | 0): DerivedAccountInfo {
		return this.wallet.deriveAccount(this.coins, { addressIndex, accountIndex, network: this.network });
	}

	async getInfo(): Promise<ServerInfo> {
		const data = await this.account.getInfo();
		return data;
	}

	async getAccountUtxo(address: string): Promise<Utxo[]> {
		const data = await this.account.getAccountUtxo(address);
		return data;
	}

	getWallet(addressIndex: number | 0, accountIndex: number | 0, coins: CoinShortcut | CoinShortcut[]): DerivedAccountInfo | DerivedAccountInfo[] {
		if (Array.isArray(coins)) {
			return coins.map((coin) => this.wallet.deriveAccount(coin, { addressIndex, accountIndex, network: this.network }));
		}
		return this.wallet.deriveAccount(coins, { addressIndex, accountIndex, network: this.network });
	}

	async getEstimateFees(address: string, toAddress?: string, value?: string): Promise<{ feePerUnit?: string; feePerTx?: string; feePayer?: string; feeLimit?: string }[]> {
		const data = await this.account.estimateFee({
			blocks: [100],
			specific: {
				conservative: true, //btc
				txsize: 250, // transaction size in bytes btc
				from: address,
				to: toAddress,
				value: value ? this.toBaseUnit(value) : undefined, // Convert to base unit
			},
		});
		return data.map((fee) => ({
			feePerUnit: fee.feePerUnit,
			feePerTx: fee.feePerTx ? this.fromBaseUnit(fee.feePerTx) : undefined, // Convert to human-readable
			feePayer: fee.feePayer,
			feeLimit: fee.feeLimit,
			eip1559: fee.eip1559,
		}));
	}

	validateAddress(address: string): { isValid: boolean; addressType?: AddressTypesCombined } {
		return validateAddress(this.getCoinInfo(this.coins), address);
	}

	async getTransactionDetails(txid: string): Promise<Transaction> {
		const data = await this.account.getTransaction(txid);
		return data;
	}

	async getTransactionHistory(address: string, options?: Pick<AccountInfoParams, "details" | "tokens" | "page" | "pageSize">): Promise<AccountInfo> {
		const { tokenAddress, type } = this.getCoinInfo(this.coins);
		const data = await this.account.getAccountInfo({
			descriptor: address,
			...options,
			...(type === "ERC20" && {
				contractFilter: tokenAddress,
			}),
		});
		return data;
	}

	getCoinInfo(coins: CoinShortcut): CoinInfo {
		return this.wallet.getCoinInfo(coins, { network: this.network });
	}

	getSupportedCoinsByNetwork(): string[] {
		return this.wallet.getSupportedCoinsByNetwork(this.network);
	}

	async getBalance(address: string): Promise<Pick<AccountInfo, "balance" | "availableBalance">> {
		const { tokenAddress, type } = this.getCoinInfo(this.coins);
		const defaultData = await this.account.getAccountInfo({
			descriptor: address,
			...(type === "ERC20" && {
				details: "tokenBalances",
				contractFilter: tokenAddress,
			}),
		});
		const tokenData = defaultData.tokens?.find((t: TokenInfo) => t.symbol?.toLowerCase() === this.coins.toLowerCase());

		const balance = type === "ERC20" ? tokenData?.balance : defaultData.balance;
		const availableBalance = type === "ERC20" ? tokenData?.balance : defaultData.availableBalance;

		return {
			balance: balance ? this.fromBaseUnit(balance) : "0",
			availableBalance: availableBalance ? this.fromBaseUnit(availableBalance) : "0",
		};
	}

	async signTransaction(privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate?: number | string, options?: { destinationTag?: string; stakePrivateKey?: string; stakeXpub?: string; xpub?: string }): Promise<{ txid: string; hash: string }> {
		const data = await signTransaction(this.getCoinInfo(this.coins), privateKey, fromAddress, toAddress, this.toBaseUnit(amount), this.toBaseUnit(feeRate || 0), this.account, options);
		return data;
	}

	async broadcastTransaction(hash: string): Promise<string> {
		if (!hash) {
			throw new Error("Hash is required");
		}
		const data = await this.account.pushTransaction(hash);
		return data;
	}

	async transferTransaction(privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate?: number | string, options?: { destinationTag?: string; stakePrivateKey?: string; stakeXpub?: string; xpub?: string }): Promise<string> {
		const { hash } = await this.signTransaction(privateKey, fromAddress, toAddress, amount, feeRate, options);
		const data = await this.account.pushTransaction(hash);
		return data;
	}

	async swapTransaction(privateKey: string, fromAddress: string, toCoins: CoinShortcut, amount: number | string): Promise<string> {
		const { hash } = await swapTransaction(privateKey, fromAddress, this.getCoinInfo(this.coins), this.getCoinInfo(toCoins), this.toBaseUnit(amount), this.account);
		const data = await this.account.pushTransaction(hash);
		return data;
	}

	async stakeTransaction(
		privateKey: string,
		fromAddress: string,
		feeRate: number | string,
		amount: number | string,
		options?: {
			// for cardano
			stakePrivateKey?: string;
			poolId?: string;
			xpub?: string;
			// for solana
			validatorAddress?: string;
		}
	): Promise<string> {
		const { hash } = await stakeTransaction(this.getCoinInfo(this.coins), privateKey, fromAddress, feeRate, this.toBaseUnit(amount), this.account, options);
		const data = await this.account.pushTransaction(hash);
		return data;
	}

	async stakeWithdrawalTransaction(
		paymentPrivateKey: string,
		paymentAddress: string,
		stakeAddress: string,
		amount: number | string,
		options?: {
			// for cardano
			stakePrivateKey?: string;
			xpub?: string;
			// for solana
			validatorAddress?: string;
		}
	): Promise<string> {
		const { hash } = await stakeWithdrawalTransaction(this.getCoinInfo(this.coins), paymentPrivateKey, paymentAddress, stakeAddress, this.toBaseUnit(amount), this.account, options);
		const data = await this.account.pushTransaction(hash);
		return data;
	}

	async stakeStopTransaction(
		paymentPrivateKey: string,
		paymentAddress: string,
		stakeAddress: string,
		options?: {
			// for cardano
			stakePrivateKey?: string;
			xpub?: string;
			// for solana
			validatorAddress?: string;
		}
	): Promise<string> {
		const { hash } = await stakeStopTransaction(this.getCoinInfo(this.coins), paymentPrivateKey, paymentAddress, stakeAddress, this.account, options);
		const data = await this.account.pushTransaction(hash);
		return data;
	}

	async tokenTransaction(type: "check-approval" | "approval" | "revoke", fromAddress: string, privateKey?: string) {
		const data = await tokenTransaction(type, fromAddress, this.getCoinInfo(this.coins), this.account, privateKey);
		return data;
	}

	/**
	 * Convert base unit value to human-readable string.
	 *
	 * @param {string | number} baseValue - e.g. "100000000"
	 * @returns {string} human-readable string
	 */
	fromBaseUnit(baseValue: string | number): string {
		return BigNumber(baseValue)
			.dividedBy(BigNumber(10).pow(this.getCoinInfo(this.coins).decimals))
			.toFixed();
	}

	/**
	 * Convert a human-readable amount to base units.
	 * Supports any number of decimals.
	 *
	 * @param {string | number} humanValue - e.g. "1.2345"
	 * @returns {string} base unit value as a string
	 */
	toBaseUnit(humanValue: string | number): string {
		return BigNumber(humanValue)
			.multipliedBy(BigNumber(10).pow(this.getCoinInfo(this.coins).decimals))
			.toFixed(0);
	}
}

export default Coinlib;
