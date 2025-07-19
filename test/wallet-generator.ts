#!/usr/bin/env node

/**
 * Quick Start Wallet Generator
 *
 * Uses configuration file to generate test wallets
 */

import fs from "fs";
import { CoinPayments } from "../packages/coinlib/index.js";
import { NetworkType, bip39 } from "../packages/coinlib-common/index.js";
import path from "path";
import { fileURLToPath } from "url";

// Get current directory for proper path resolution
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load configuration
const configPath = path.join(__dirname, "wallet-config.json");
let config;
try {
	config = JSON.parse(fs.readFileSync(configPath, "utf8"));
} catch (error) {
	console.error("❌ Error reading configuration file:", error.message);
	console.error("Make sure wallet-config.json exists in the same directory as this script");
	process.exit(1);
}

async function quickStartGenerator() {
	console.log("⚡ Quick Start Test Wallet Generator");
	console.log("═".repeat(50));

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
	console.log("");

	// Initialize CoinPayments
	const coinPayments = new CoinPayments({
		network,
		seed: mnemonic,
	});

	const results: Array<{
		coin: string;
		name: string;
		address: string;
		privateKey?: string;
		index: number;
		network: string;
	}> = [];

	// Generate wallets for enabled coins
	for (const coinConfig of config.supportedCoins) {
		if (!coinConfig.enabled) continue;

		console.log(`${getCoinEmoji(coinConfig.symbol)} Generating ${coinConfig.name} (${coinConfig.symbol}) wallets...`);

		try {
			if (coinPayments.isNetworkSupported(coinConfig.symbol)) {
				const payments = coinPayments.forNetwork(coinConfig.symbol);

				for (let i = 0; i < coinConfig.addressesToGenerate; i++) {
					try {
						const payport = await payments.getPayport(i);
						let privateKey: string | undefined;

						// Try to get private key if enabled in config
						if (config.outputOptions.showPrivateKeys) {
							try {
								// Different coins have different private key methods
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
								console.log(`   Private key ${i}: ❌ ${privErr instanceof Error ? privErr.message : "Error getting private key"}`);
							}
						}

						console.log(`   Address ${i}: ${payport.address}`);
						if (config.outputOptions.showPrivateKeys && privateKey) {
							console.log(`   Private Key ${i}: ${privateKey.substring(0, 8)}...${privateKey.substring(privateKey.length - 8)}`);
						}

						results.push({
							coin: coinConfig.symbol,
							name: coinConfig.name,
							address: payport.address,
							...(config.outputOptions.showPrivateKeys && privateKey && { privateKey }),
							index: i,
							network: config.network,
						});
					} catch (err) {
						console.log(`   Address ${i}: ❌ ${err instanceof Error ? err.message : "Error"}`);
					}
				}
			} else {
				console.log(`   ❌ ${coinConfig.symbol} not supported`);
			}
		} catch (err) {
			console.log(`   ❌ Failed: ${err instanceof Error ? err.message : "Unknown error"}`);
		}

		console.log("");
	}

	// Export results if enabled
	if (config.outputOptions.exportToJSON && results.length > 0) {
		const exportData = {
			generatedAt: new Date().toISOString(),
			network: config.network,
			mnemonic: config.outputOptions.showMnemonic ? mnemonic : "[HIDDEN]",
			totalAddresses: results.length,
			wallets: results,
		};

		fs.writeFileSync(config.outputOptions.jsonFileName, JSON.stringify(exportData, null, 2));
		console.log(`💾 Results exported to: ${config.outputOptions.jsonFileName}`);
	}

	console.log("📊 Summary:");
	console.log(`   Generated ${results.length} wallet addresses`);
	console.log(`   Network: ${network === NetworkType.Testnet ? "TESTNET" : "MAINNET"}`);
	console.log("✅ Generation completed!");
}

async function privateKeyWalletGenerator() {
	console.log("🔑 Private Key Test Wallet Generator");
	console.log("═".repeat(50));

	// Generate or use custom mnemonic
	const mnemonic = config.customMnemonic || bip39.generateMnemonic();
	const network = config.network === "mainnet" ? NetworkType.Mainnet : NetworkType.Testnet;

	console.log(`🔐 Mnemonic: ${mnemonic}`);
	console.log(`🌍 Network: ${network === NetworkType.Testnet ? "TESTNET" : "MAINNET"}`);
	console.log("");

	// Initialize CoinPayments
	const coinPayments = new CoinPayments({
		network,
		seed: mnemonic,
	});

	const results: Array<{
		coin: string;
		name: string;
		address: string;
		privateKey: string;
		publicKey?: string;
		wif?: string;
		index: number;
		network: string;
	}> = [];

	// Generate private key wallets for enabled coins
	for (const coinConfig of config.supportedCoins) {
		if (!coinConfig.enabled) continue;

		console.log(`${getCoinEmoji(coinConfig.symbol)} Generating ${coinConfig.name} (${coinConfig.symbol}) private key wallets...`);

		try {
			if (coinPayments.isNetworkSupported(coinConfig.symbol)) {
				const payments = coinPayments.forNetwork(coinConfig.symbol);

				for (let i = 0; i < coinConfig.addressesToGenerate; i++) {
					try {
						const payport = await payments.getPayport(i);
						let privateKey: string = "";
						let publicKey: string | undefined;
						let wif: string | undefined;

						// Extract private key using different methods based on coin type
						try {
							if (typeof (payments as any).getPrivateKey === "function") {
								privateKey = await (payments as any).getPrivateKey(i);
							} else if (typeof (payments as any).getKeyPair === "function") {
								const keyPair = (payments as any).getKeyPair(i);
								if (keyPair) {
									// Try to get WIF format for Bitcoin-like coins
									if (typeof keyPair.toWIF === "function") {
										wif = keyPair.toWIF();
										privateKey = wif || privateKey;
									}

									// Get hex private key if available
									if (keyPair.privateKey) {
										if (Buffer.isBuffer(keyPair.privateKey)) {
											privateKey = privateKey || keyPair.privateKey.toString("hex");
										} else {
											privateKey = privateKey || keyPair.privateKey;
										}
									}

									// Get public key if available
									if (keyPair.publicKey) {
										if (Buffer.isBuffer(keyPair.publicKey)) {
											publicKey = keyPair.publicKey.toString("hex");
										} else {
											publicKey = keyPair.publicKey;
										}
									}
								}
							}
						} catch (privErr) {
							console.log(`   Private key ${i}: ❌ ${privErr instanceof Error ? privErr.message : "Error getting private key"}`);
							continue;
						}

						if (!privateKey) {
							console.log(`   Address ${i}: ❌ Unable to extract private key`);
							continue;
						}

						console.log(`   Address ${i}: ${payport.address}`);
						console.log(`   Private Key ${i}: ${privateKey.substring(0, 12)}...${privateKey.substring(privateKey.length - 12)}`);
						if (publicKey) {
							console.log(`   Public Key ${i}: ${publicKey.substring(0, 12)}...${publicKey.substring(publicKey.length - 12)}`);
						}
						if (wif && wif !== privateKey) {
							console.log(`   WIF ${i}: ${wif.substring(0, 8)}...${wif.substring(wif.length - 8)}`);
						}

						results.push({
							coin: coinConfig.symbol,
							name: coinConfig.name,
							address: payport.address,
							privateKey,
							...(publicKey && { publicKey }),
							...(wif && wif !== privateKey && { wif }),
							index: i,
							network: config.network,
						});
					} catch (err) {
						console.log(`   Address ${i}: ❌ ${err instanceof Error ? err.message : "Error"}`);
					}
				}
			} else {
				console.log(`   ❌ ${coinConfig.symbol} not supported`);
			}
		} catch (err) {
			console.log(`   ❌ Failed: ${err instanceof Error ? err.message : "Unknown error"}`);
		}

		console.log("");
	}

	// Export results if enabled
	if (config.outputOptions.exportToJSON && results.length > 0) {
		const exportData = {
			generatedAt: new Date().toISOString(),
			network: config.network,
			mnemonic: mnemonic,
			seed: bip39.mnemonicToSeedSync(mnemonic).toString("hex"),
			totalAddresses: results.length,
			wallets: results,
			warning: "🚨 SENSITIVE DATA: This file contains private keys. Keep it secure and never share it publicly!",
		};

		const filename = `private-key-wallets-${Date.now()}.json`;
		fs.writeFileSync(path.join(__dirname, filename), JSON.stringify(exportData, null, 2));
		console.log(`💾 Private key wallets exported to: ${filename}`);
		console.log(`⚠️  WARNING: This file contains private keys - keep it secure!`);
	}

	console.log("📊 Summary:");
	console.log(`   Generated ${results.length} private key wallets`);
	console.log(`   Network: ${network === NetworkType.Testnet ? "TESTNET" : "MAINNET"}`);
	console.log("🔑 Private key generation completed!");
}

function getCoinEmoji(symbol: string): string {
	const emojis = {
		BTC: "₿",
		ETH: "🔷",
		XRP: "💧",
		XLM: "⭐",
		TRX: "🔴",
		LTC: "🥈",
		BCH: "💚",
		DOGE: "🐕",
	};
	return emojis[symbol] || "💰";
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
	// Check for command line arguments
	const args = process.argv.slice(2);

	if (args.includes("--private-keys") || args.includes("-pk")) {
		privateKeyWalletGenerator().catch((error) => {
			console.error("❌ Error:", error.message);
			process.exit(1);
		});
	} else if (args.includes("--help") || args.includes("-h")) {
		console.log("🔧 Wallet Generator Usage:");
		console.log("");
		console.log("  node wallet-generator.js                    - Generate standard wallets");
		console.log("  node wallet-generator.js --private-keys     - Generate wallets with private keys");
		console.log("  node wallet-generator.js -pk                - Generate wallets with private keys (short)");
		console.log("  node wallet-generator.js --help             - Show this help");
		console.log("");
		console.log("Configuration:");
		console.log("  Edit wallet-config.json to customize generation options");
		console.log("");
		console.log("⚠️  Private key mode generates sensitive data - use with caution!");
	} else {
		quickStartGenerator().catch((error) => {
			console.error("❌ Error:", error.message);
			process.exit(1);
		});
	}
}

export { quickStartGenerator, privateKeyWalletGenerator };
