#!/usr/bin/env node

/**
 * Comprehensive Wallet Balance Checker
 *
 * This script generates wallet addresses and fetches balance information
 * for all supported cryptocurrencies in the coinlib-sdk
 */

import fs from "fs";
import { CoinPayments } from "../packages/coinlib/index.js";
import { NetworkType, bip39 } from "../packages/coinlib-common/index.js";
import path from "path";
import { fileURLToPath } from "url";

// Get current directory for proper path resolution
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load configuration from wallet-config.json
const configPath = path.join(__dirname, "wallet-config.json");
let config: any;

try {
	if (fs.existsSync(configPath)) {
		config = JSON.parse(fs.readFileSync(configPath, "utf8"));

		// Ensure balance-specific output options are set
		config.outputOptions = {
			...config.outputOptions,
			showBalances: true, // Always enable balance checking
			includeBalanceDetails: true,
		};

		// Set default addressesToGenerate for coins that don't have it specified
		config.supportedCoins = config.supportedCoins.map((coin: any) => ({
			...coin,
			addressesToGenerate: coin.addressesToGenerate || 1, // default to 1 if not specified
		}));

		console.log(`📁 Loaded configuration from: wallet-config.json`);
	} else {
		console.error(`❌ Configuration file not found: ${configPath}`);
		console.error("Please make sure wallet-config.json exists in the test directory.");
		console.error("You can use the existing wallet-generator.ts or create the config file manually.");
		process.exit(1);
	}
} catch (error) {
	console.error("❌ Error loading configuration file:", error.message);
	console.error("Please check that wallet-config.json is valid JSON.");
	process.exit(1);
}

interface WalletInfo {
	coin: string;
	name: string;
	address: string;
	privateKey?: string;
	index: number;
	network: string;
	tokenAddress?: string; // For ERC-20 tokens
	balance?: {
		confirmedBalance: string;
		unconfirmedBalance: string;
		spendableBalance: string;
		requiresActivation: boolean;
		sweepable: boolean;
		minimumBalance?: string;
	};
	balanceError?: string;
}

async function generateWalletsWithBalances() {
	console.log("🔍 Comprehensive Wallet Balance Checker");
	console.log("═".repeat(60));

	// Generate or use custom mnemonic
	const mnemonic = config.customMnemonic || bip39.generateMnemonic();
	const network = config.network === "mainnet" ? NetworkType.Mainnet : NetworkType.Testnet;

	if (config.outputOptions.showMnemonic) {
		console.log(`🔐 Mnemonic: ${mnemonic}`);
	}

	if (config.outputOptions.showSeed) {
		const seed = bip39.mnemonicToSeedSync(mnemonic).toString("hex");
		console.log(`🌱 Seed: ${seed.substring(0, 32)}...`);
	}

	console.log(`🌍 Network: ${network === NetworkType.Testnet ? "TESTNET" : "MAINNET"}`);
	console.log(`📊 Total coins enabled: ${config.supportedCoins.filter((c) => c.enabled).length}`);
	console.log("");

	// Initialize CoinPayments
	const coinPayments = new CoinPayments({
		network,
		seed: mnemonic,
	});

	const results: WalletInfo[] = [];
	const supportedCoins: string[] = [];
	const unsupportedCoins: string[] = [];

	// Process each coin
	for (const coinConfig of config.supportedCoins) {
		if (!coinConfig.enabled) continue;

		console.log(`${getCoinEmoji(coinConfig.symbol)} Processing ${coinConfig.name} (${coinConfig.symbol})...`);

		try {
			let payments;

			// Handle ERC-20 tokens
			if (coinConfig.type === "erc20") {
				supportedCoins.push(coinConfig.symbol);
				const erc20Config = {
					seed: mnemonic,
					network: network,
					tokenAddress: coinConfig.tokenAddress,
					symbol: coinConfig.symbol,
					name: coinConfig.name,
					decimals: coinConfig.decimals || 18,
				};
				payments = coinPayments.getSpecificPayments("ETH", erc20Config);
			} else if (coinPayments.isNetworkConfigured(coinConfig.symbol)) {
				supportedCoins.push(coinConfig.symbol);
				payments = coinPayments.forNetwork(coinConfig.symbol);
			} else {
				unsupportedCoins.push(coinConfig.symbol);
				console.log(`   ❌ ${coinConfig.symbol} not supported`);
				continue;
			}

			if (payments) {
				for (let i = 0; i < coinConfig.addressesToGenerate; i++) {
					try {
						const payport = await payments.getPayport(i);
						let privateKey: string | undefined;

						// Try to get private key if enabled in config
						if (config.outputOptions.showPrivateKeys) {
							try {
								if (typeof (payments as any).getPrivateKey === "function") {
									privateKey = await (payments as any).getPrivateKey(i);
								} else if (typeof (payments as any).getKeyPair === "function") {
									const keyPair = (payments as any).getKeyPair(i);
									if (keyPair && typeof keyPair.toWIF === "function") {
										privateKey = keyPair.toWIF();
									} else if (keyPair && keyPair.privateKey) {
										privateKey = keyPair.privateKey.toString("hex");
									}
								}
							} catch (privErr) {
								// Private key extraction failed, continue without it
							}
						}

						console.log(`   Address ${i}: ${payport.address}`);

						const walletInfo: WalletInfo = {
							coin: coinConfig.symbol,
							name: coinConfig.name,
							address: payport.address,
							index: i,
							network: config.network,
							...(coinConfig.type === "erc20" && { tokenAddress: coinConfig.tokenAddress }),
						};

						if (privateKey) {
							walletInfo.privateKey = privateKey;
						}

						// Get balance information if enabled
						if (config.outputOptions.showBalances) {
							try {
								console.log(`   Fetching balance...`);
								const balance = await payments.getBalance(payport);

								walletInfo.balance = {
									confirmedBalance: balance.confirmedBalance,
									unconfirmedBalance: balance.unconfirmedBalance,
									spendableBalance: balance.spendableBalance,
									requiresActivation: balance.requiresActivation,
									sweepable: balance.sweepable,
								};

								if (balance.minimumBalance) {
									walletInfo.balance.minimumBalance = balance.minimumBalance;
								}

								console.log(`   💰 Confirmed: ${balance.confirmedBalance} ${coinConfig.symbol}`);
								console.log(`   🔄 Unconfirmed: ${balance.unconfirmedBalance} ${coinConfig.symbol}`);
								console.log(`   💸 Spendable: ${balance.spendableBalance} ${coinConfig.symbol}`);

								if (balance.requiresActivation) {
									console.log(`   ⚠️  Requires activation`);
								}

								if (balance.minimumBalance) {
									console.log(`   🔒 Min balance: ${balance.minimumBalance} ${coinConfig.symbol}`);
								}
							} catch (balanceErr) {
								const errorMsg = balanceErr instanceof Error ? balanceErr.message : "Unknown balance error";
								walletInfo.balanceError = errorMsg;
								console.log(`   ❌ Balance error: ${errorMsg}`);
							}
						}

						results.push(walletInfo);
					} catch (err) {
						const errorMsg = err instanceof Error ? err.message : "Unknown error";
						console.log(`   Address ${i}: ❌ ${errorMsg}`);

						results.push({
							coin: coinConfig.symbol,
							name: coinConfig.name,
							address: "ERROR",
							index: i,
							network: config.network,
							balanceError: errorMsg,
							...(coinConfig.type === "erc20" && { tokenAddress: coinConfig.tokenAddress }),
						});
					}
				}
			}
		} catch (err) {
			const errorMsg = err instanceof Error ? err.message : "Unknown error";
			console.log(`   ❌ Failed: ${errorMsg}`);
			if (!unsupportedCoins.includes(coinConfig.symbol)) {
				unsupportedCoins.push(coinConfig.symbol);
			}
		}

		console.log("");
	}

	// Generate summary
	console.log("📊 SUMMARY");
	console.log("═".repeat(40));
	console.log(`🔗 Total addresses generated: ${results.filter((r) => r.address !== "ERROR").length}`);
	console.log(`✅ Supported coins: ${supportedCoins.join(", ")}`);

	if (unsupportedCoins.length > 0) {
		console.log(`❌ Unsupported coins: ${unsupportedCoins.join(", ")}`);
	}

	// Balance summary
	if (config.outputOptions.showBalances) {
		console.log("");
		console.log("💰 BALANCE SUMMARY");
		console.log("═".repeat(40));

		const coinsWithBalance = new Set();
		const coinsWithErrors = new Set();

		results.forEach((wallet) => {
			if (wallet.balance) {
				const hasBalance = parseFloat(wallet.balance.confirmedBalance) > 0 || parseFloat(wallet.balance.unconfirmedBalance) > 0;
				if (hasBalance) {
					coinsWithBalance.add(wallet.coin);
				}
			}
			if (wallet.balanceError) {
				coinsWithErrors.add(wallet.coin);
			}
		});

		if (coinsWithBalance.size > 0) {
			console.log(`💵 Coins with balance: ${Array.from(coinsWithBalance).join(", ")}`);
		} else {
			console.log(`💭 No balances found (expected for new addresses)`);
		}

		if (coinsWithErrors.size > 0) {
			console.log(`⚠️  Coins with balance errors: ${Array.from(coinsWithErrors).join(", ")}`);
		}
	}

	// Export results if enabled
	if (config.outputOptions.exportToJSON && results.length > 0) {
		const exportData = {
			generatedAt: new Date().toISOString(),
			network: config.network,
			mnemonic: config.outputOptions.showMnemonic ? mnemonic : "[HIDDEN]",
			seed: config.outputOptions.showSeed ? bip39.mnemonicToSeedSync(mnemonic).toString("hex") : "[HIDDEN]",
			totalAddresses: results.filter((r) => r.address !== "ERROR").length,
			supportedCoins,
			unsupportedCoins,
			balancesChecked: config.outputOptions.showBalances,
			wallets: results,
			configuration: config,
			warning: "🚨 CONTAINS WALLET DATA: Keep this file secure!",
		};

		const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
		const baseFileName = config.outputOptions.jsonFileName || "wallet-balances.json";
		const filename = baseFileName.replace(".json", `-${timestamp}.json`);
		const filepath = path.join(__dirname, filename);

		fs.writeFileSync(filepath, JSON.stringify(exportData, null, 2));
		console.log("");
		console.log(`💾 Results exported to: ${filename}`);
		console.log(`📂 Full path: ${filepath}`);
	}

	console.log("");
	console.log("✅ Wallet balance check completed!");

	return results;
}

function getCoinEmoji(symbol: string): string {
	const emojis: { [key: string]: string } = {
		BTC: "₿",
		ETH: "🔷",
		XRP: "💧",
		XLM: "⭐",
		TRX: "🔴",
		LTC: "🥈",
		BCH: "💚",
		DOGE: "🐕",
		USDT: "🟢",
		USDC: "🔵",
	};
	return emojis[symbol] || "💰";
}

// Show help
function showHelp() {
	console.log("🔧 Wallet Balance Checker Usage:");
	console.log("");
	console.log("  npm run balance-check                    - Generate wallets and check balances");
	console.log("  node balance-checker.js                 - Generate wallets and check balances");
	console.log("  node balance-checker.js --help          - Show this help");
	console.log("");
	console.log("Configuration:");
	console.log("  Uses wallet-config.json for configuration:");
	console.log("    - Network (mainnet/testnet)");
	console.log("    - Number of addresses per coin (addressesToGenerate)");
	console.log("    - Which coins to include (enabled: true/false)");
	console.log("    - Output options (mnemonic, private keys, etc.)");
	console.log("");
	console.log("  Note: wallet-config.json must exist before running this tool.");
	console.log("  Use the existing wallet-generator or create it manually.");
	console.log("");
	console.log("Features:");
	console.log("  ✅ Generates addresses for all supported coins");
	console.log("  ✅ Fetches real-time balance information");
	console.log("  ✅ Exports results to JSON file");
	console.log("  ✅ Configurable options");
	console.log("  ✅ Error handling for unsupported coins");
	console.log("");
	console.log("Supported Coins: BTC, ETH, XRP, XLM, TRX, LTC, BCH, DOGE + ERC-20 tokens (USDT, USDC)");
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
	const args = process.argv.slice(2);

	if (args.includes("--help") || args.includes("-h")) {
		showHelp();
	} else {
		generateWalletsWithBalances().catch((error) => {
			console.error("❌ Error:", error.message);
			console.error("Stack:", error.stack);
			process.exit(1);
		});
	}
}

export { generateWalletsWithBalances };
