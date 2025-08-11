import type { CoinShortcut, NetworkType, DerivedAccountInfo, CoinInfo } from "../coinlib-hd/hd/types";
import type { MnemonicWordCount, MnemonicValidationResult, MnemonicLanguage } from "../coinlib-hd/mnemonic/types";
import { HDWallet, validateMnemonic, generateMnemonic, validateAddress, signTransaction, swapTransaction } from "../coinlib-hd";
import { BigNumber } from "../coinlib-utils";
import BlockchainLink from "../coinlib-link";
import { AccountInfoParams, Utxo } from "../coinlib-link-types";
import { SocksProxyAgentOptions, ServerInfo, AccountInfo, Transaction, TokenInfo } from "../coinlib-link-types/common";
import BlockbookWorker from "../coinlib-link/workers/blockbook";
import RippleWorker from "../coinlib-link/workers/ripple";
import SolanaWorker from "../coinlib-link/workers/solana";
import CardanoWorker from "../coinlib-link/workers/blockfrost";
import StellarWorker from "../coinlib-link/workers/stellar";

export interface CoinPaymentsConfig {
	coins?: CoinShortcut;
	network: NetworkType;
	seed?: string;
	proxy?: SocksProxyAgentOptions;
	debug?: boolean;
}

export class CoinPayments {
	readonly coins: CoinShortcut;
	readonly network: NetworkType;
	readonly wallet: HDWallet;
	readonly account: BlockchainLink;
	readonly proxy?: SocksProxyAgentOptions;
	readonly debug?: boolean;

	constructor(public readonly config: CoinPaymentsConfig) {
		this.network = config.network;
		this.coins = config.coins || "BTC"; // Default to BTC if not specified
		this.proxy = config.proxy;
		this.debug = config.debug;
		this.wallet = this.initHDWallet(config.seed);
		this.account = this.initCoinlibLink(config.network);
	}

	private initHDWallet(seed?: string): HDWallet {
		// Validate mnemonic first
		if (!seed) {
			seed = generateMnemonic(12, { language: "english" });
		}
		const validation = validateMnemonic(seed);
		if (!validation.isValid) {
			throw new Error(`Invalid mnemonic: ${validation.error}`);
		}

		return HDWallet.fromMnemonic(seed);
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

	async getAccountInfo(addressIndex: number | 0, accountIndex: number | 0): Promise<AccountInfo> {
		const { address } = this.wallet.deriveAccount(this.coins, { addressIndex, accountIndex, network: this.network });
		if (!address) {
			throw new Error("Address not found for the given account and address index");
		}
		const data = await this.account.getAccountInfo({ descriptor: address });
		return data;
	}

	validateAddress(address: string): { isValid: boolean; addressType?: string } {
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
		const { type } = this.getCoinInfo(this.coins);
		const defaultData = await this.account.getAccountInfo({
			descriptor: address,
			...(type === "ERC20" && {
				details: "tokenBalances",
			}),
		});
		const tokenData = defaultData.tokens?.find((t: TokenInfo) => t.name?.toLowerCase() === this.coins.toLowerCase());
		return {
			balance: defaultData.balance,
			availableBalance: defaultData.availableBalance,
			...(type === "ERC20" && {
				balance: tokenData?.balance,
				availableBalance: tokenData?.balance,
			}),
		};
	}

	async signTransaction(privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate?: number | string): Promise<any> {
		const data = await signTransaction(this.getCoinInfo(this.coins), privateKey, fromAddress, toAddress, this.toBaseUnit(amount), this.toBaseUnit(feeRate || 0), this.account);
		return data;
	}

	async broadcastTransaction(signedTx: string): Promise<string> {
		const data = this.account.pushTransaction(signedTx);
		return data;
	}

	// async sendTransaction(signedTx: string): Promise<string> {
	// 	const data = this.account.pushTransaction(signedTx);
	// 	console.log("data", data);
	// 	return data;
	// }

	async swapTransaction(privateKey: string, fromAddress: string, fromCoins: CoinShortcut, toCoins: CoinShortcut, amount: number | string, feeRate?: number | string): Promise<{ txid: string; hash: string }> {
		const dataFromCoins = this.getCoinInfo(fromCoins);
		const dataToCoins = this.getCoinInfo(toCoins);

		if ((fromCoins === "ETH" && dataToCoins.type === "ERC20") || (dataFromCoins.type === "ERC20" && toCoins === "ETH") || (dataFromCoins.type === "ERC20" && dataToCoins.type === "ERC20")) {
			const data = await swapTransaction(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, this.account, this.toBaseUnit(feeRate || 0));
			return data;
		} else {
			throw new Error(`Swap is not supported for ${fromCoins} to ${toCoins}. Only ERC20 to ERC20, ETH to ERC20 and ERC20 to ETH are supported.`);
		}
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

export default CoinPayments;
