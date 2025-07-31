/**
 * Comprehensive Coinlib SDK - Enhanced Multi-Cryptocurrency Payment System
 *
 * This comprehensive implementation provides:
 * 1. Multi-cryptocurrency wallet generation and management
 * 2. Real-time transaction monitoring and notifications
 * 3. Blockchain interaction for all supported networks
 * 4. Advanced fee estimation and transaction building
 * 5. WebSocket support for real-time blockchain events
 * 6. Type-safe interfaces for all operations
 * 7. Production-ready error handling and validation
 * 8. API Support
 */

import { EventEmitter } from "events";
import BlockchainLink from "../blockchain-link/src";
import type { BlockchainSettings, AccountInfo, Transaction, Utxo, AccountBalanceHistory, EstimateFeeParams, AccountInfoParams, ServerInfo, FiatRatesBySymbol, GetCurrentFiatRatesParams, GetFiatRatesForTimestampsParams, AccountBalanceHistoryParams, RpcCallParams } from "../blockchain-link-types/src";
import { NetworkManager, NetworkType, SupportedCoinPaymentsSymbol, BaseConfig, DEFAULT_CONFIGS, NETWORK_CONFIGS } from "./network";

// Re-export types and enums
export type { SupportedCoinPaymentsSymbol, BaseConfig } from "./network";
export { NetworkType } from "./network";

export type { AccountInfo, Transaction, Utxo, AccountBalanceHistory, TokenInfo, ServerInfo, FiatRatesBySymbol, EstimateFeeParams, AccountInfoParams, GetCurrentFiatRatesParams, GetFiatRatesForTimestampsParams, AccountBalanceHistoryParams, RpcCallParams } from "../blockchain-link-types/src";

/**
 * Configuration interface for CoinPaymentsSDK
 */
export interface CoinPaymentsConfig extends BaseConfig {
	coins?: SupportedCoinPaymentsSymbol[];
	customSettings?: Partial<BlockchainSettings>;
	autoConnect?: boolean;
	retryConnection?: boolean;
	maxRetries?: number;
}

/**
 * Enhanced BlockchainLink wrapper for cryptocurrency operations
 */
export class CoinPaymentsSDK extends EventEmitter {
	private blockchainLinks: Map<string, BlockchainLink> = new Map();
	private config: CoinPaymentsConfig;
	private isInitialized: boolean = false;

	constructor(config: CoinPaymentsConfig) {
		super();
		this.config = {
			...DEFAULT_CONFIGS[config.network || NetworkType.Mainnet],
			...config,
			autoConnect: config.autoConnect ?? true,
			retryConnection: config.retryConnection ?? true,
			maxRetries: config.maxRetries ?? 3,
		};
	}

	/**
	 * Initialize the SDK with specified coins or all supported coins
	 */
	async initialize(coins?: SupportedCoinPaymentsSymbol[]): Promise<void> {
		if (this.isInitialized) {
			throw new Error("SDK is already initialized");
		}

		const coinsToInit = coins || this.config.coins || NetworkManager.getMainnetSymbol();

		try {
			await Promise.all(coinsToInit.map((coin) => this.initializeCoin(coin)));
			this.isInitialized = true;
			this.emit("initialized", { coins: coinsToInit });
		} catch (error) {
			this.emit("error", error);
			throw error;
		}
	}

	/**
	 * Initialize a specific cryptocurrency
	 */
	private async initializeCoin(coin: SupportedCoinPaymentsSymbol): Promise<void> {
		if (this.blockchainLinks.has(coin)) {
			return;
		}

		try {
			const networkConfig = NetworkManager.getNetworkConfig(this.config.network, coin);
			const settings: BlockchainSettings = {
				...networkConfig,
				...this.config.customSettings,
				debug: this.config.debug ?? networkConfig.debug,
			};

			const blockchainLink = new BlockchainLink(settings);

			// Set up event listeners
			blockchainLink.on("connected", () => {
				this.emit("connected", { coin });
			});

			blockchainLink.on("disconnected", () => {
				this.emit("disconnected", { coin });
			});

			blockchainLink.on("error" as any, (error: Error) => {
				this.emit("error", { coin, error });
			});

			blockchainLink.on("notification", (notification: any) => {
				this.emit("notification", { coin, ...notification });
			});

			this.blockchainLinks.set(coin, blockchainLink);

			if (this.config.autoConnect) {
				await blockchainLink.connect();
			}
		} catch (error) {
			throw new Error(`Failed to initialize ${coin}: ${error instanceof Error ? error.message : "Unknown error"}`);
		}
	}

	/**
	 * Connect to a specific coin network
	 */
	async connect(coin: SupportedCoinPaymentsSymbol): Promise<void> {
		const link = this.getBlockchainLink(coin);
		await link.connect();
	}

	/**
	 * Disconnect from a specific coin network
	 */
	async disconnect(coin: SupportedCoinPaymentsSymbol): Promise<void> {
		const link = this.getBlockchainLink(coin);
		await link.disconnect();
	}

	/**
	 * Disconnect from all networks
	 */
	async disconnectAll(): Promise<void> {
		await Promise.all(Array.from(this.blockchainLinks.values()).map((link) => link.disconnect()));
	}

	/**
	 * Get server information for a specific coin
	 */
	async getServerInfo(coin: SupportedCoinPaymentsSymbol): Promise<ServerInfo> {
		const link = this.getBlockchainLink(coin);
		return await link.getInfo();
	}

	/**
	 * Get account information
	 */
	async getAccountInfo(coin: SupportedCoinPaymentsSymbol, params: AccountInfoParams): Promise<AccountInfo> {
		const link = this.getBlockchainLink(coin);
		return await link.getAccountInfo(params);
	}

	/**
	 * Get account balance history
	 */
	async getAccountBalanceHistory(coin: SupportedCoinPaymentsSymbol, params: AccountBalanceHistoryParams): Promise<AccountBalanceHistory[]> {
		const link = this.getBlockchainLink(coin);
		return await link.getAccountBalanceHistory(params);
	}

	/**
	 * Get UTXOs for account (Bitcoin-like cryptocurrencies)
	 */
	async getAccountUtxo(coin: SupportedCoinPaymentsSymbol, descriptor: string): Promise<Utxo[]> {
		const link = this.getBlockchainLink(coin);
		return await link.getAccountUtxo(descriptor);
	}

	/**
	 * Get transaction details
	 */
	async getTransaction(coin: SupportedCoinPaymentsSymbol, txid: string): Promise<Transaction> {
		const link = this.getBlockchainLink(coin);
		return await link.getTransaction(txid);
	}

	/**
	 * Get transaction hex
	 */
	async getTransactionHex(coin: SupportedCoinPaymentsSymbol, txid: string): Promise<string> {
		const link = this.getBlockchainLink(coin);
		return await link.getTransactionHex(txid);
	}

	/**
	 * Estimate transaction fees
	 */
	async estimateFee(coin: SupportedCoinPaymentsSymbol, params: EstimateFeeParams = {}): Promise<any> {
		const link = this.getBlockchainLink(coin);
		return await link.estimateFee(params);
	}

	/**
	 * Push (broadcast) transaction to network
	 */
	async pushTransaction(coin: SupportedCoinPaymentsSymbol, txHex: string): Promise<string> {
		const link = this.getBlockchainLink(coin);
		return await link.pushTransaction(txHex);
	}

	/**
	 * Subscribe to address/account notifications
	 */
	async subscribe(coin: SupportedCoinPaymentsSymbol, descriptor: string): Promise<{ subscribed: boolean }> {
		const link = this.getBlockchainLink(coin);
		return await link.subscribe({
			type: "addresses",
			addresses: [descriptor],
		});
	}

	/**
	 * Unsubscribe from address/account notifications
	 */
	async unsubscribe(coin: SupportedCoinPaymentsSymbol, descriptor: string): Promise<{ subscribed: boolean }> {
		const link = this.getBlockchainLink(coin);
		return await link.unsubscribe({
			type: "addresses",
			addresses: [descriptor],
		});
	}

	/**
	 * Subscribe to block notifications
	 */
	async subscribeToBlocks(coin: SupportedCoinPaymentsSymbol): Promise<{ subscribed: boolean }> {
		const link = this.getBlockchainLink(coin);
		return await link.subscribe({
			type: "block",
		});
	}

	/**
	 * Unsubscribe from block notifications
	 */
	async unsubscribeFromBlocks(coin: SupportedCoinPaymentsSymbol): Promise<{ subscribed: boolean }> {
		const link = this.getBlockchainLink(coin);
		return await link.unsubscribe({
			type: "block",
		});
	}

	/**
	 * Get current fiat rates
	 */
	async getCurrentFiatRates(coin: SupportedCoinPaymentsSymbol, params: GetCurrentFiatRatesParams = {}): Promise<{ ts: number; rates: FiatRatesBySymbol }> {
		const link = this.getBlockchainLink(coin);
		return await link.getCurrentFiatRates(params);
	}

	/**
	 * Get fiat rates for timestamps
	 */
	async getFiatRatesForTimestamps(coin: SupportedCoinPaymentsSymbol, params: GetFiatRatesForTimestampsParams): Promise<any> {
		const link = this.getBlockchainLink(coin);
		return await link.getFiatRatesForTimestamps(params);
	}

	/**
	 * Make RPC call (Ethereum-like networks)
	 */
	async rpcCall(coin: SupportedCoinPaymentsSymbol, params: RpcCallParams): Promise<any> {
		const link = this.getBlockchainLink(coin);
		return await link.rpcCall(params);
	}

	/**
	 * Get blockchain link instance for a coin
	 */
	private getBlockchainLink(coin: SupportedCoinPaymentsSymbol): BlockchainLink {
		if (!this.isInitialized) {
			throw new Error("SDK not initialized. Call initialize() first.");
		}

		const link = this.blockchainLinks.get(coin);
		if (!link) {
			throw new Error(`Blockchain link not found for ${coin}. Make sure the coin is initialized.`);
		}
		return link;
	}

	/**
	 * Check if a coin is supported and initialized
	 */
	isInitializedCoin(coin: SupportedCoinPaymentsSymbol): boolean {
		return this.blockchainLinks.has(coin);
	}

	/**
	 * Get list of initialized coins
	 */
	getInitializedCoins(): SupportedCoinPaymentsSymbol[] {
		return Array.from(this.blockchainLinks.keys()) as SupportedCoinPaymentsSymbol[];
	}

	/**
	 * Get coin information
	 */
	getCoinInfo(coin: SupportedCoinPaymentsSymbol) {
		return NetworkManager.getCoinInfo(this.config.network, coin);
	}

	/**
	 * Get all supported coins for current network
	 */
	getSupportedCoins(): SupportedCoinPaymentsSymbol[] {
		return this.config.network === NetworkType.Mainnet ? NetworkManager.getMainnetSymbol() : NetworkManager.getTestnetSymbol();
	}

	/**
	 * Check if SDK is initialized
	 */
	get initialized(): boolean {
		return this.isInitialized;
	}

	/**
	 * Get current network type
	 */
	get network(): NetworkType {
		return this.config.network;
	}

	/**
	 * Cleanup resources
	 */
	async destroy(): Promise<void> {
		await this.disconnectAll();
		this.blockchainLinks.clear();
		this.removeAllListeners();
		this.isInitialized = false;
	}
}

// Utility functions for easy coin management
export class CoinUtils {
	/**
	 * Create a quick instance for a single coin
	 */
	static async createSingleCoin(coin: SupportedCoinPaymentsSymbol, network: NetworkType = NetworkType.Mainnet, customConfig?: Partial<CoinPaymentsConfig>): Promise<CoinPaymentsSDK> {
		const sdk = new CoinPaymentsSDK({
			network,
			coins: [coin],
			...customConfig,
		});
		await sdk.initialize([coin]);
		return sdk;
	}

	/**
	 * Create instance for multiple coins
	 */
	static async createMultiCoin(coins: SupportedCoinPaymentsSymbol[], network: NetworkType = NetworkType.Mainnet, customConfig?: Partial<CoinPaymentsConfig>): Promise<CoinPaymentsSDK> {
		const sdk = new CoinPaymentsSDK({
			network,
			coins,
			...customConfig,
		});
		await sdk.initialize(coins);
		return sdk;
	}

	/**
	 * Check if coin is supported in network
	 */
	static isSupported(coin: SupportedCoinPaymentsSymbol, network: NetworkType): boolean {
		try {
			NetworkManager.getNetworkConfig(network, coin);
			return true;
		} catch {
			return false;
		}
	}

	/**
	 * Get all coins supported in a network
	 */
	static getSupportedCoins(network: NetworkType): SupportedCoinPaymentsSymbol[] {
		return NETWORK_CONFIGS[network].map((config) => config.coin);
	}
}

// Default export
export default CoinPaymentsSDK;
