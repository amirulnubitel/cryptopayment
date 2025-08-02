/**
 * Network Configuration for Coinlib SDK
 *
 * This file defines the blockchain network configurations for all supported cryptocurrencies
 * based on the Trezor blockchain-link infrastructure.
 */

import type { BlockchainSettings } from "../blockchain-link-types/src";
import BlockbookWorker from "../blockchain-link/src/workers/blockbook";
import BlockfrostWorker from "../blockchain-link/src/workers/blockfrost";
import RippleWorker from "../blockchain-link/src/workers/ripple";
import StellarWorker from "../blockchain-link/src/workers/stellar";
import SolanaWorker from "../blockchain-link/src/workers/solana";

// Network types
export enum NetworkType {
	Mainnet = "mainnet",
	Testnet = "testnet",
}

// Supported cryptocurrency symbols
export type SupportedCoinPaymentsSymbol =
	// Bitcoin family (UTXO-based)
	| "BTC"
	| "LTC"
	| "VTO"
	| "DOGE"
	| "DASH"
	| "PPC"
	| "NMC"
	| "DGB"
	| "MONA"
	| "VTC"
	| "SYS"
	| "FJC"
	| "BCH"
	| "BTG"
	| "RVN"
	| "VIPS"
	| "CPU"
	| "RITO"
	// Ethereum family (Account-based)
	| "ETH"
	| "ETC"
	| "BSC"
	| "ARB"
	| "BASE"
	| "OP"
	| "POL"
	// Other major cryptocurrencies
	| "XRP"
	| "XLM"
	| "ADA"
	| "SOL";

// Fee levels
export enum FeeLevel {
	Low = "low",
	Medium = "medium",
	High = "high",
}

// Transaction status
export enum TransactionStatus {
	Pending = "pending",
	Confirmed = "confirmed",
	Failed = "failed",
	Unknown = "unknown",
}

// Base configuration interface
export interface BaseConfig {
	network: NetworkType;
	seed?: string;
	debug?: boolean;
}

// Network configuration mapping
export const NETWORK_CONFIGS: Record<NetworkType, (BlockchainSettings & { coin: SupportedCoinPaymentsSymbol })[]> = {
	mainnet: [
		{
			name: "Bitcoin",
			worker: BlockbookWorker,
			coin: "BTC",
			server: ["https://btc1.trezor.io", "https://btc2.trezor.io", "https://btc3.trezor.io", "https://btc4.trezor.io", "https://btc5.trezor.io"],
			debug: false,
		},
		{
			name: "Bitcoin Cash",
			worker: BlockbookWorker,
			coin: "BCH",
			server: ["https://bch1.trezor.io", "https://bch2.trezor.io", "https://bch3.trezor.io", "https://bch4.trezor.io", "https://bch5.trezor.io"],
			debug: false,
		},
		{
			name: "Bitcoin Gold",
			worker: BlockbookWorker,
			coin: "BTG",
			server: ["https://btg1.trezor.io", "https://btg2.trezor.io", "https://btg3.trezor.io", "https://btg4.trezor.io", "https://btg5.trezor.io"],
			debug: false,
		},
		{
			name: "CPUchain",
			worker: BlockbookWorker,
			coin: "CPU",
			server: ["https://blockbook.cpuchain.org"],
			debug: false,
		},
		{
			name: "Dash",
			worker: BlockbookWorker,
			coin: "DASH",
			server: ["https://dash1.trezor.io", "https://dash2.trezor.io", "https://dash3.trezor.io", "https://dash4.trezor.io", "https://dash5.trezor.io"],
			debug: false,
		},
		{
			name: "DigiByte",
			worker: BlockbookWorker,
			coin: "DGB",
			server: ["https://dgb1.trezor.io", "https://dgb2.trezor.io"],
			debug: false,
		},
		{
			name: "Dogecoin",
			worker: BlockbookWorker,
			coin: "DOGE",
			server: ["https://doge1.trezor.io", "https://doge2.trezor.io", "https://doge3.trezor.io", "https://doge4.trezor.io", "https://doge5.trezor.io"],
			debug: false,
		},
		{
			name: "Vertocoin",
			worker: BlockbookWorker,
			coin: "VTO",
			server: ["https://explorer.vertomax.com"],
			debug: false,
		},
		{
			name: "Fujicoin",
			worker: BlockbookWorker,
			coin: "FJC",
			server: ["https://explorer.fujicoin.org"],
			debug: false,
		},
		{
			name: "Litecoin",
			worker: BlockbookWorker,
			coin: "LTC",
			server: ["https://ltc1.trezor.io", "https://ltc2.trezor.io", "https://ltc3.trezor.io", "https://ltc4.trezor.io", "https://ltc5.trezor.io"],
			debug: false,
		},
		{
			name: "Monacoin",
			worker: BlockbookWorker,
			coin: "MONA",
			server: ["https://blockbook.electrum-mona.org"],
			debug: false,
		},
		{
			name: "Namecoin",
			worker: BlockbookWorker,
			coin: "NMC",
			server: ["https://nmc1.trezor.io", "https://nmc2.trezor.io"],
			debug: false,
		},
		{
			name: "Peercoin",
			worker: BlockbookWorker,
			coin: "PPC",
			server: ["https://blockbook.peercoin.net"],
			debug: false,
		},
		{
			name: "Ravencoin",
			worker: BlockbookWorker,
			coin: "RVN",
			server: ["https://blockbook.ravencoin.org"],
			debug: false,
		},
		{
			name: "Ritocoin",
			worker: BlockbookWorker,
			coin: "RITO",
			server: ["https://blockbook.ritocoin.org"],
			debug: false,
		},
		{
			name: "Syscoin",
			worker: BlockbookWorker,
			coin: "SYS",
			server: ["https://blockbook.syscoin.org"],
			debug: false,
		},
		{
			name: "VIPSTARCOIN",
			worker: BlockbookWorker,
			coin: "VIPS",
			server: ["https://vips.blockbook.japanesecoin-pool.work"],
			debug: false,
		},
		{
			name: "Vertcoin",
			worker: BlockbookWorker,
			coin: "VTC",
			server: ["https://vtc1.trezor.io", "https://vtc2.trezor.io", "https://vtc3.trezor.io", "https://vtc4.trezor.io", "https://vtc5.trezor.io"],
			debug: false,
		},
		{
			name: "Ethereum",
			worker: BlockbookWorker,
			coin: "ETH",
			server: ["https://eth1.trezor.io", "https://eth2.trezor.io", "https://eth3.trezor.io", "https://eth4.trezor.io"],
			debug: false,
		},
		{
			name: "Optimism",
			worker: BlockbookWorker,
			coin: "OP",
			server: ["https://op1.trezor.io", "https://op2.trezor.io", "https://op3.trezor.io", "https://op4.trezor.io"],
			debug: false,
		},
		{
			name: "BNB Smart Chain",
			worker: BlockbookWorker,
			coin: "BSC",
			server: ["https://bsc1.trezor.io", "https://bsc2.trezor.io", "https://bsc3.trezor.io", "https://bsc4.trezor.io"],
			debug: false,
		},
		{
			name: "Ethereum Classic",
			worker: BlockbookWorker,
			coin: "ETC",
			server: ["https://etc1.trezor.io", "https://etc2.trezor.io"],
			debug: false,
		},
		{
			name: "Polygon",
			worker: BlockbookWorker,
			coin: "POL",
			server: ["https://pol1.trezor.io", "https://pol2.trezor.io", "https://pol3.trezor.io", "https://pol4.trezor.io"],
			debug: false,
		},
		{
			name: "Base",
			worker: BlockbookWorker,
			coin: "BASE",
			server: ["https://base1.trezor.io", "https://base2.trezor.io", "https://base3.trezor.io", "https://base4.trezor.io"],
			debug: false,
		},
		{
			name: "Arbitrum One",
			worker: BlockbookWorker,
			coin: "ARB",
			server: ["https://arb1.trezor.io", "https://arb2.trezor.io", "https://arb3.trezor.io", "https://arb4.trezor.io"],
			debug: false,
		},
		{
			name: "Ripple",
			worker: RippleWorker,
			coin: "XRP",
			server: ["wss://xrp1.trezor.io", "wss://xrp2.trezor.io", "wss://xrplcluster.com", "wss://xrpl.ws", "wss://s2.ripple.com"],
			debug: false,
		},
		{
			name: "Stellar",
			worker: StellarWorker,
			coin: "XLM",
			server: ["https://horizon.stellar.org"],
			debug: false,
		},
		{
			name: "Cardano",
			worker: BlockfrostWorker,
			coin: "ADA",
			server: ["wss://ada1.trezor.io", "wss://ada2.trezor.io"],
			debug: false,
		},
		{
			name: "Solana",
			worker: SolanaWorker,
			coin: "SOL",
			server: ["https://sol1.trezor.io", "https://sol2.trezor.io", "https://sol3.trezor.io", "https://sol4.trezor.io"],
			debug: false,
		},
	],
	testnet: [
		{
			name: "Bitcoin Testnet",
			worker: BlockbookWorker,
			coin: "BTC",
			server: ["https://tbtc1.trezor.io", "https://tbtc2.trezor.io", "https://tbtc4-1.trezor.io"],
			debug: false,
		},
		{
			name: "Peercoin Testnet",
			worker: BlockbookWorker,
			coin: "PPC",
			server: ["https://tblockbook.peercoin.net"],
			debug: false,
		},
		{
			name: "Ethereum Testnet (Sepolia)",
			worker: BlockbookWorker,
			coin: "ETH",
			server: ["https://sepolia1.trezor.io", "https://sepolia2.trezor.io"],
			debug: false,
		},
		{
			name: "Ripple Testnet",
			worker: RippleWorker,
			coin: "XRP",
			server: ["wss://txrp1.trezor.io"],
			debug: false,
		},
		{
			name: "Stellar Testnet",
			worker: StellarWorker,
			coin: "XLM",
			server: ["https://horizon-testnet.stellar.org"],
			debug: false,
		},
		{
			name: "Cardano Testnet",
			worker: BlockfrostWorker,
			coin: "ADA",
			server: ["wss://tada1.trezor.io"],
			debug: false,
		},
		{
			name: "Solana Testnet",
			worker: SolanaWorker,
			coin: "SOL",
			server: ["https://dsol1.trezor.io"],
			debug: false,
		},
	],
};

// Network utility functions
export class NetworkManager {
	/**
	 * Get network configuration by symbol
	 */
	static getNetworkConfig(network: NetworkType, coin: SupportedCoinPaymentsSymbol): BlockchainSettings & { coin: SupportedCoinPaymentsSymbol } {
		const config = NETWORK_CONFIGS[network];
		if (!config) {
			throw new Error(`Network configuration not found for network: ${network}`);
		}
		const found = config.find((c) => c.coin === coin);
		if (!found) {
			throw new Error(`Coin configuration not found for coin: ${coin} on network: ${network}`);
		}
		return found;
	}

	/**
	 * Check if a coin symbol is supported
	 */
	static isSupported(network: NetworkType, coin: SupportedCoinPaymentsSymbol): boolean {
		return coin in NETWORK_CONFIGS[network];
	}

	/**
	 * Get all supported coins
	 */
	static getSupportedCoins(): SupportedCoinPaymentsSymbol[] {
		return Object.keys(NETWORK_CONFIGS) as SupportedCoinPaymentsSymbol[];
	}

	/**
	 * Get mainnet coins only
	 */
	static getMainnetCoins(): BlockchainSettings[] {
		return NETWORK_CONFIGS[NetworkType.Mainnet];
	}

	/**
	 * Get testnet coins only
	 */
	static getTestnetCoins(): BlockchainSettings[] {
		return NETWORK_CONFIGS[NetworkType.Testnet];
	}

	/**
	 * Get mainnet symbol from testnet symbol
	 */
	static getMainnetSymbol(): SupportedCoinPaymentsSymbol[] {
		return NETWORK_CONFIGS[NetworkType.Mainnet].map((config) => config.coin);
	}

	/**
	 * Get testnet symbol from mainnet symbol
	 */
	static getTestnetSymbol(): SupportedCoinPaymentsSymbol[] {
		return NETWORK_CONFIGS[NetworkType.Testnet].map((config) => config.coin);
	}

	/**
	 * Get worker type for a coin
	 */
	static getWorkerType(network: NetworkType, symbol: SupportedCoinPaymentsSymbol): string {
		const config = NetworkManager.getNetworkConfig(network, symbol);
		if (typeof config.worker === "string") {
			return config.worker;
		}
		return "unknown";
	}

	/**
	 * Get coin information
	 */
	static getCoinInfo(network: NetworkType, symbol: SupportedCoinPaymentsSymbol) {
		const config = NetworkManager.getNetworkConfig(network, symbol);
		return {
			symbol,
			name: config.name,
			servers: config.server,
			worker: config.worker,
		};
	}
}

// Default network configurations for different environments
export const DEFAULT_CONFIGS = {
	mainnet: {
		network: NetworkType.Mainnet,
		debug: false,
	},
	testnet: {
		network: NetworkType.Testnet,
		debug: true,
	},
} as const;

// Export commonly used types and utilities
export type NetworkConfig = BlockchainSettings;
export type CoinInfo = ReturnType<typeof NetworkManager.getCoinInfo>;
