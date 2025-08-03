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
		publicKey?: string;
		index: number;
		network: string;
	}> = [];

	// Generate wallets for enabled coins
	for (const coinConfig of config.supportedCoins) {
		if (!coinConfig.enabled) continue;

		console.log(`${getCoinEmoji(coinConfig.symbol)} Generating ${coinConfig.name} (${coinConfig.symbol}) wallets...`);

		try {
			let payments;

			// Handle ERC-20 tokens
			if (coinConfig.type === "erc20") {
				const erc20Config = {
					seed: mnemonic,
					network: network,
					tokenAddress: coinConfig.tokenAddress,
					symbol: coinConfig.symbol,
					name: coinConfig.name,
					decimals: coinConfig.decimals || 18,
				};
				payments = coinPayments.getSpecificPayments("ETH", erc20Config);
			} else if (coinPayments.isNetworkSupported(coinConfig.symbol)) {
				payments = coinPayments.forNetwork(coinConfig.symbol);
			} else {
				console.log(`   ❌ ${coinConfig.symbol} not supported`);
				continue;
			}

			if (payments) {
				for (let i = 0; i < coinConfig.addressesToGenerate; i++) {
					try {
						const payport = await payments.getPayport(i);
						let privateKey: string | undefined;
						let publicKey: string | undefined;

						// Try to get private key if enabled in config
						if (config.outputOptions.showPrivateKeys) {
							try {
								privateKey = await extractPrivateKey(payments, i, coinConfig.symbol);
							} catch (privErr) {
								console.log(`   Private key ${i}: ❌ ${privErr instanceof Error ? privErr.message : "Error getting private key"}`);
							}
						}

						// Try to get public key if enabled in config
						if (config.outputOptions.showPublicKeys) {
							try {
								const keyData = await extractKeyData(payments, i, coinConfig.symbol);
								publicKey = keyData.publicKey;
							} catch (pubErr) {
								console.log(`   Public key ${i}: ❌ ${pubErr instanceof Error ? pubErr.message : "Error getting public key"}`);
							}
						}

						console.log(`   Address ${i}: ${payport.address}`);
						// Show destination tag for XRP addresses if present
						if (payport.extraId && coinConfig.symbol === "XRP") {
							console.log(`   Destination Tag ${i}: ${payport.extraId}`);
						}
						if (config.outputOptions.showPrivateKeys && privateKey) {
							console.log(`   Private Key ${i}: ${privateKey.substring(0, 8)}...${privateKey.substring(privateKey.length - 8)}`);
						}
						if (config.outputOptions.showPublicKeys && publicKey) {
							console.log(`   Public Key ${i}: ${publicKey.substring(0, 12)}...${publicKey.substring(publicKey.length - 12)}`);
						}

						results.push({
							coin: coinConfig.symbol,
							name: coinConfig.name,
							address: payport.address,
							...(payport.extraId && { extraId: payport.extraId }),
							...(config.outputOptions.showPrivateKeys && privateKey && { privateKey }),
							...(config.outputOptions.showPublicKeys && publicKey && { publicKey }),
							...(coinConfig.type === "erc20" && { tokenAddress: coinConfig.tokenAddress }),
							index: i,
							network: config.network,
						});
					} catch (err) {
						console.log(`   Address ${i}: ❌ ${err instanceof Error ? err.message : "Error"}`);
					}
				}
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
			let payments;

			// Handle ERC-20 tokens
			if (coinConfig.type === "erc20") {
				const erc20Config = {
					seed: mnemonic,
					network: network,
					tokenAddress: coinConfig.tokenAddress,
					symbol: coinConfig.symbol,
					name: coinConfig.name,
					decimals: coinConfig.decimals || 18,
				};
				payments = coinPayments.getSpecificPayments("ETH", erc20Config);
			} else if (coinPayments.isNetworkSupported(coinConfig.symbol)) {
				payments = coinPayments.forNetwork(coinConfig.symbol);
			} else {
				console.log(`   ❌ ${coinConfig.symbol} not supported`);
				continue;
			}

			if (payments) {
				for (let i = 0; i < coinConfig.addressesToGenerate; i++) {
					try {
						const payport = await payments.getPayport(i);
						let privateKey: string = "";
						let publicKey: string | undefined;
						let wif: string | undefined;

						// Extract private key using different methods based on coin type
						try {
							privateKey = await extractPrivateKey(payments, i, coinConfig.symbol);

							// Also try to extract additional key information
							const keyData = await extractKeyData(payments, i, coinConfig.symbol);
							if (keyData.publicKey) publicKey = keyData.publicKey;
							if (keyData.wif) wif = keyData.wif;
						} catch (privErr) {
							console.log(`   Private key ${i}: ❌ ${privErr instanceof Error ? privErr.message : "Error getting private key"}`);
							continue;
						}

						if (!privateKey) {
							console.log(`   Address ${i}: ❌ Unable to extract private key`);
							continue;
						}

						console.log(`   Address ${i}: ${payport.address}`);
						// Show destination tag for XRP addresses if present
						if (payport.extraId && coinConfig.symbol === "XRP") {
							console.log(`   Destination Tag ${i}: ${payport.extraId}`);
						}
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
							...(payport.extraId && { extraId: payport.extraId }),
							privateKey,
							...(publicKey && { publicKey }),
							...(wif && wif !== privateKey && { wif }),
							...(coinConfig.type === "erc20" && { tokenAddress: coinConfig.tokenAddress }),
							index: i,
							network: config.network,
						});
					} catch (err) {
						console.log(`   Address ${i}: ❌ ${err instanceof Error ? err.message : "Error"}`);
					}
				}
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
		USDT: "🟢",
		USDC: "🔵",
	};
	return emojis[symbol] || "💰";
}

/**
 * Extract private key from different payment implementations
 */
async function extractPrivateKey(payments: any, index: number, coinSymbol: string): Promise<string> {
	// Method 1: Direct getPrivateKey method (HD wallets)
	if (typeof payments.getPrivateKey === "function") {
		try {
			return await payments.getPrivateKey(index);
		} catch (e) {
			// Continue to next method
		}
	}

	// Method 2: KeyPair method (KeyPair wallets)
	if (typeof payments.getKeyPair === "function") {
		try {
			const keyPair = payments.getKeyPair(index);
			if (keyPair) {
				// Try WIF format first (Bitcoin-like coins)
				if (typeof keyPair.toWIF === "function") {
					try {
						return keyPair.toWIF();
					} catch (e) {
						// WIF failed, try hex
					}
				}

				// Try hex private key
				if (keyPair.privateKey) {
					if (Buffer.isBuffer(keyPair.privateKey)) {
						return keyPair.privateKey.toString("hex");
					} else if (typeof keyPair.privateKey === "string") {
						return keyPair.privateKey;
					}
				}
			}
		} catch (e) {
			// Continue to next method
		}
	}

	// Method 3: Check if payment instance has private keys stored directly
	if (payments.privateKeys && payments.privateKeys[index]) {
		const privateKey = payments.privateKeys[index];
		if (typeof privateKey === "string") {
			return privateKey;
		}
	}

	// Method 4: XRP/Ripple specific - proper HD derivation
	if (coinSymbol === "XRP") {
		try {
			// Check if it's HD wallet with proper derivation
			if (payments.xprv) {
				// Use dynamic import with proper relative path
				const rippleBip44 = await import("../packages/coinlib-ripple/bip44.js");
				const signatory = rippleBip44.deriveSignatory(payments.xprv, index);
				if (signatory && signatory.secret) {
					if (typeof signatory.secret === "string") {
						return signatory.secret;
					} else if (signatory.secret.privateKey) {
						return signatory.secret.privateKey;
					}
				}
			} else {
				// Fallback to signatory method (for non-HD implementations)
				if (typeof payments.getHotSignatory === "function" && index === 0) {
					const hotSignatory = payments.getHotSignatory();
					if (hotSignatory && hotSignatory.secret) {
						if (typeof hotSignatory.secret === "string") {
							return hotSignatory.secret;
						} else if (hotSignatory.secret.privateKey) {
							return hotSignatory.secret.privateKey;
						}
					}
				}
				if (typeof payments.getDepositSignatory === "function" && index === 1) {
					const depositSignatory = payments.getDepositSignatory();
					if (depositSignatory && depositSignatory.secret) {
						if (typeof depositSignatory.secret === "string") {
							return depositSignatory.secret;
						} else if (depositSignatory.secret.privateKey) {
							return depositSignatory.secret.privateKey;
						}
					}
				}
			}
		} catch (e) {
			console.log(`   XRP specific extraction error: ${e instanceof Error ? e.message : "Unknown error"}`);
		}
	}

	// Method 5: Stellar specific (similar pattern to XRP)
	if (coinSymbol === "XLM") {
		try {
			if (payments.hotSignatory && index === 0) {
				return payments.hotSignatory.secret;
			}
			if (payments.depositSignatory && index === 1) {
				return payments.depositSignatory.secret;
			}
		} catch (e) {
			// Continue
		}
	}

	// Method 6: Tron specific
	if (coinSymbol === "TRX") {
		try {
			if (typeof payments.getPrivateKey === "function") {
				return await payments.getPrivateKey(index);
			}
		} catch (e) {
			// Continue
		}
	}

	throw new Error(`Unable to extract private key for ${coinSymbol} at index ${index}`);
}

/**
 * Extract additional key data (public key, WIF) from payment implementations
 */
async function extractKeyData(
	payments: any,
	index: number,
	coinSymbol: string
): Promise<{
	publicKey?: string;
	wif?: string;
}> {
	const result: { publicKey?: string; wif?: string } = {};

	// Try to get key pair for additional data
	if (typeof payments.getKeyPair === "function") {
		try {
			const keyPair = payments.getKeyPair(index);
			if (keyPair) {
				// Public key
				if (keyPair.publicKey) {
					if (Buffer.isBuffer(keyPair.publicKey)) {
						result.publicKey = keyPair.publicKey.toString("hex");
					} else if (typeof keyPair.publicKey === "string") {
						result.publicKey = keyPair.publicKey;
					}
				}

				// WIF (for Bitcoin-like coins)
				if (typeof keyPair.toWIF === "function") {
					try {
						result.wif = keyPair.toWIF();
					} catch (e) {
						// WIF not available
					}
				}
			}
		} catch (e) {
			// Continue
		}
	}

	// Ethereum specific handling (including ERC-20 tokens)
	if (coinSymbol === "ETH" || coinSymbol === "USDT" || coinSymbol === "USDC") {
		try {
			// For HD Ethereum wallets, try to get signatory
			if (typeof payments.bip44 !== "undefined" && typeof payments.bip44.getSignatory === "function") {
				const signatory = payments.bip44.getSignatory(index);
				if (signatory && signatory.keys) {
					if (signatory.keys.prv) {
						return signatory.keys.prv;
					}
				}
			}
		} catch (e) {
			// Continue to other methods
		}
	}

	// For XRP, try to get public key from HD derivation or signatory
	if (coinSymbol === "XRP") {
		try {
			// Check if it's HD wallet with proper derivation
			if (payments.xprv) {
				// Use dynamic import with proper relative path
				const rippleBip44 = await import("../packages/coinlib-ripple/bip44.js");
				const signatory = rippleBip44.deriveSignatory(payments.xprv, index);
				if (signatory && signatory.secret && typeof signatory.secret === "object" && signatory.secret.publicKey) {
					result.publicKey = signatory.secret.publicKey;
				}
			} else {
				// Fallback to signatory method (for non-HD implementations)
				if (typeof payments.getHotSignatory === "function" && index === 0) {
					const hotSignatory = payments.getHotSignatory();
					if (hotSignatory && hotSignatory.secret && typeof hotSignatory.secret === "object" && hotSignatory.secret.publicKey) {
						result.publicKey = hotSignatory.secret.publicKey;
					}
				}
				if (typeof payments.getDepositSignatory === "function" && index === 1) {
					const depositSignatory = payments.getDepositSignatory();
					if (depositSignatory && depositSignatory.secret && typeof depositSignatory.secret === "object" && depositSignatory.secret.publicKey) {
						result.publicKey = depositSignatory.secret.publicKey;
					}
				}
			}
		} catch (e) {
			// Continue
		}
	}

	// For Stellar (XLM), try to get public key from signatory
	if (coinSymbol === "XLM") {
		try {
			// For Stellar, the address is the public key
			if (typeof payments.getHotSignatory === "function" && index === 0) {
				const hotSignatory = payments.getHotSignatory();
				if (hotSignatory && hotSignatory.address) {
					result.publicKey = hotSignatory.address;
				}
			}
			if (typeof payments.getDepositSignatory === "function" && index === 1) {
				const depositSignatory = payments.getDepositSignatory();
				if (depositSignatory && depositSignatory.address) {
					result.publicKey = depositSignatory.address;
				}
			}
		} catch (e) {
			// Continue
		}
	}

	// For Tron (TRX), try to get public key from getPublicKey method or key derivation
	if (coinSymbol === "TRX") {
		try {
			// First try the new getPublicKey method
			if (typeof payments.getPublicKey === "function") {
				result.publicKey = await payments.getPublicKey(index);
			} else if (payments.xpub) {
				// For HD wallets, derive public key from xpub
				const tronBip44 = await import("../packages/coinlib-tron/bip44.js");
				result.publicKey = tronBip44.derivePublicKey(payments.xpub, index);
			}
		} catch (e) {
			// Continue
		}
	}

	return result;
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
