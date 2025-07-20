#!/usr/bin/env node

/**
 * Fee Rate Recommendation Tester
 *
 * This script tests the getFeeRateRecommendation functionality for all supported cryptocurrencies
 * using the configuration from transaction-history-config.json
 */

import fs from "fs";
import { CoinPayments } from "../packages/coinlib/index.js";
import { NetworkType, FeeLevel, AutoFeeLevels } from "../packages/coinlib-common/index.js";
import path from "path";
import { fileURLToPath } from "url";

// Get current directory for proper path resolution
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration interface (reuse structure from transaction-history-config.json)
interface FeeRateTestConfig {
	network: "mainnet" | "testnet";
	addresses: Array<{
		coin: string;
		address: string;
		description?: string;
	}>;
	outputOptions: {
		showDetails: boolean;
		exportToJSON: boolean;
		jsonFileName: string;
	};
}

// Load configuration from transaction-history-config.json
const configPath = path.join(__dirname, "transaction-history-config.json");
let config: FeeRateTestConfig;

try {
	if (fs.existsSync(configPath)) {
		const userConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
		config = {
			network: userConfig.network,
			addresses: userConfig.addresses,
			outputOptions: userConfig.outputOptions || {
				showDetails: true,
				exportToJSON: true,
				jsonFileName: "fee-rate-results.json",
			},
		};
		console.log(`📁 Loaded configuration from: transaction-history-config.json`);
	} else {
		throw new Error("Configuration file not found");
	}
} catch (error) {
	console.error("❌ Error reading configuration file:", error instanceof Error ? error.message : "Unknown error");
	console.error("Make sure transaction-history-config.json exists in the same directory as this script");
	process.exit(1);
}

// Helper function to get coin emoji
function getCoinEmoji(coinSymbol: string): string {
	const emojiMap: { [key: string]: string } = {
		BTC: "₿",
		ETH: "Ξ",
		XRP: "◎",
		XLM: "⭐",
		TRX: "🔺",
		LTC: "Ł",
		BCH: "💚",
		DOGE: "🐕",
	};
	return emojiMap[coinSymbol] || "🪙";
}

// Fee level names for display
const feelevels: AutoFeeLevels[] = [FeeLevel.Low, FeeLevel.Medium, FeeLevel.High];
const feeLevelNames = {
	[FeeLevel.Low]: "Low Priority",
	[FeeLevel.Medium]: "Medium Priority",
	[FeeLevel.High]: "High Priority",
};

// Coin symbol to CoinGecko ID mapping
const coinGeckoIds: { [key: string]: string } = {
	BTC: "bitcoin",
	ETH: "ethereum",
	XRP: "ripple",
	XLM: "stellar",
	TRX: "tron",
	LTC: "litecoin",
	BCH: "bitcoin-cash",
	DOGE: "dogecoin",
};

// Function to fetch USD prices from CoinGecko
async function fetchUSDPrices(coinSymbols: string[]): Promise<{ [key: string]: number }> {
	try {
		const geckoIds = coinSymbols.map((symbol) => coinGeckoIds[symbol]).filter(Boolean);
		if (geckoIds.length === 0) return {};

		const url = `https://api.coingecko.com/api/v3/simple/price?ids=${geckoIds.join(",")}&vs_currencies=usd`;
		const response = await fetch(url);
		const data = await response.json();

		const prices: { [key: string]: number } = {};
		for (const [symbol, geckoId] of Object.entries(coinGeckoIds)) {
			if (data[geckoId] && data[geckoId].usd) {
				prices[symbol] = data[geckoId].usd;
			}
		}
		return prices;
	} catch (error) {
		console.warn(`⚠️  Warning: Could not fetch USD prices: ${error instanceof Error ? error.message : "Unknown error"}`);
		return {};
	}
}

// Function to calculate fee in USD
function calculateFeeInUSD(feeRateMain: string, usdPrice: number): string | null {
	try {
		const feeNumber = parseFloat(feeRateMain);
		if (isNaN(feeNumber) || usdPrice === 0) return null;
		return (feeNumber * usdPrice).toFixed(6);
	} catch {
		return null;
	}
}

async function testFeeRateRecommendation() {
	console.log("⚡ Fee Rate Recommendation Tester");
	console.log("═".repeat(60));

	const network = config.network === "mainnet" ? NetworkType.Mainnet : NetworkType.Testnet;
	console.log(`🌍 Network: ${network === NetworkType.Testnet ? "TESTNET" : "MAINNET"}`);
	console.log("");

	// Fetch USD prices for all coins
	console.log("💰 Fetching current USD prices...");
	const allCoinSymbols = config.addresses.map((addr) => addr.coin);
	const usdPrices = await fetchUSDPrices(allCoinSymbols);

	if (Object.keys(usdPrices).length > 0) {
		console.log("💵 Current USD Prices:");
		for (const [symbol, price] of Object.entries(usdPrices)) {
			console.log(`   ${getCoinEmoji(symbol)} ${symbol}: $${price.toFixed(2)}`);
		}
		console.log("");
	} else {
		console.log("⚠️  Could not fetch USD prices, continuing without USD conversion");
		console.log("");
	}

	// Initialize CoinPayments without skipInitialInstantiation to ensure all networks are available
	// We need a seed for initialization, but we won't use wallet functionality
	const coinPayments = new CoinPayments({
		network,
		seed: "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about", // Standard test mnemonic
	});

	const results: Array<{
		coin: string;
		description?: string;
		address: string;
		network: string;
		feeRates: {
			[key in AutoFeeLevels]: {
				level: string;
				feeRate: string;
				feeRateType: string;
				mainFeeRate?: string;
				displayFeeRateType?: string;
				feeUSD?: string | null;
				usdPrice?: number;
				timestamp: string;
				duration?: string;
				error?: string;
			};
		};
		success: boolean;
		error?: string;
	}> = [];

	// Test fee rate recommendations for each coin
	for (const addressConfig of config.addresses) {
		const { coin, address, description } = addressConfig;
		console.log(`${getCoinEmoji(coin)} Testing ${coin} fee rate recommendations...`);

		const coinResult: any = {
			coin,
			description,
			address,
			network: config.network,
			feeRates: {} as any,
			success: false,
		};

		try {
			if (coinPayments.isNetworkSupported(coin)) {
				const payments = coinPayments.forNetwork(coin);

				// Test all fee levels
				for (const feeLevel of feelevels) {
					console.log(`   ${feeLevelNames[feeLevel]}...`);

					try {
						const startTime = Date.now();
						const feeRate = await payments.getFeeRateRecommendation(feeLevel);
						const duration = Date.now() - startTime;

						// Convert fee rate to main denomination for consistency
						let mainFeeRate = feeRate.feeRate;
						let displayFeeRateType: any = feeRate.feeRateType;
						let feeUSD: string | null = null;

						// If the fee rate is in base denomination, convert to main
						if (feeRate.feeRateType === "base" || feeRate.feeRateType === "base/weight") {
							try {
								mainFeeRate = payments.toMainDenomination(feeRate.feeRate);
								displayFeeRateType = `${feeRate.feeRateType} (${mainFeeRate} main)`;
							} catch (conversionError) {
								// If conversion fails, keep original
								displayFeeRateType = feeRate.feeRateType;
							}
						}

						// Calculate USD equivalent if price is available
						const usdPrice = usdPrices[coin];
						if (usdPrice && mainFeeRate) {
							feeUSD = calculateFeeInUSD(mainFeeRate, usdPrice);
						}

						coinResult.feeRates[feeLevel] = {
							level: feeLevelNames[feeLevel],
							feeRate: feeRate.feeRate,
							feeRateType: feeRate.feeRateType,
							mainFeeRate: mainFeeRate,
							displayFeeRateType: displayFeeRateType,
							feeUSD: feeUSD,
							usdPrice: usdPrice,
							timestamp: new Date().toISOString(),
							duration: `${duration}ms`,
						};

						console.log(`   ✅ ${feeLevelNames[feeLevel]}: ${feeRate.feeRate} ${feeRate.feeRateType}`);
						if (mainFeeRate !== feeRate.feeRate) {
							console.log(`      (${mainFeeRate} in main denomination)`);
						}
						if (feeUSD) {
							console.log(`      ($${feeUSD} USD at $${usdPrice?.toFixed(2)}/${coin})`);
						}
						console.log(`      (${duration}ms)`);
					} catch (feeError) {
						const errorMessage = feeError instanceof Error ? feeError.message : "Unknown error";
						coinResult.feeRates[feeLevel] = {
							level: feeLevelNames[feeLevel],
							feeRate: "",
							feeRateType: "",
							timestamp: new Date().toISOString(),
							error: errorMessage,
						};

						console.log(`   ❌ ${feeLevelNames[feeLevel]}: ${errorMessage}`);
					}
				}

				// Check if any fee level succeeded
				coinResult.success = Object.values(coinResult.feeRates).some((rate: any) => !rate.error);
			} else {
				const errorMessage = `Network ${coin} is not supported`;
				coinResult.error = errorMessage;
				console.log(`   ❌ ${errorMessage}`);
			}
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : "Unknown error";
			coinResult.error = errorMessage;
			console.log(`   ❌ Error: ${errorMessage}`);
		}

		results.push(coinResult);
		console.log("");
	}

	// Display summary
	console.log("📊 Summary");
	console.log("═".repeat(60));

	const successCount = results.filter((r) => r.success).length;
	const totalCount = results.length;

	console.log(`✅ Successful: ${successCount}/${totalCount}`);
	console.log(`❌ Failed: ${totalCount - successCount}/${totalCount}`);
	console.log("");

	// Show detailed results if enabled
	if (config.outputOptions.showDetails) {
		console.log("📋 Detailed Results");
		console.log("═".repeat(60));

		for (const result of results) {
			console.log(`${getCoinEmoji(result.coin)} ${result.coin}${result.description ? ` (${result.description})` : ""}`);
			console.log(`   Address: ${result.address}`);

			if (result.success) {
				for (const [level, data] of Object.entries(result.feeRates)) {
					const feeData = data as any;
					if (!feeData.error) {
						let displayText = `   ${feeData.level}: ${feeData.feeRate} ${feeData.feeRateType}`;
						if (feeData.mainFeeRate && feeData.mainFeeRate !== feeData.feeRate) {
							displayText += ` (${feeData.mainFeeRate} main)`;
						}
						if (feeData.feeUSD) {
							displayText += ` ($${feeData.feeUSD} USD)`;
						}
						console.log(displayText);
					}
				}
			} else {
				console.log(`   ❌ ${result.error || "Unknown error"}`);
			}
			console.log("");
		}
	}

	// Export to JSON if enabled
	if (config.outputOptions.exportToJSON) {
		const outputFileName = config.outputOptions.jsonFileName || "fee-rate-results.json";
		const outputPath = path.join(__dirname, outputFileName);

		const jsonOutput = {
			testInfo: {
				testType: "fee-rate-recommendation",
				network: config.network,
				timestamp: new Date().toISOString(),
				totalCoins: totalCount,
				successfulCoins: successCount,
				failedCoins: totalCount - successCount,
			},
			results,
		};

		try {
			fs.writeFileSync(outputPath, JSON.stringify(jsonOutput, null, 2));
			console.log(`💾 Results exported to: ${outputFileName}`);
		} catch (writeError) {
			console.error(`❌ Error writing results file: ${writeError instanceof Error ? writeError.message : "Unknown error"}`);
		}
	}

	// Test additional fee rate options (if supported)
	console.log("🔧 Testing Advanced Fee Rate Options");
	console.log("═".repeat(60));

	// Test with different sources for Bitcoin (if available)
	const btcConfig = config.addresses.find((a) => a.coin === "BTC");
	if (btcConfig && coinPayments.isNetworkSupported("BTC")) {
		console.log(`${getCoinEmoji("BTC")} Testing Bitcoin with different fee sources...`);
		const btcPayments = coinPayments.forNetwork("BTC");

		const sources = ["blockbook", "blockcypher"];

		for (const source of sources) {
			try {
				console.log(`   Testing ${source} source...`);
				const startTime = Date.now();
				const feeRate = await btcPayments.getFeeRateRecommendation(FeeLevel.Medium, { source });
				const duration = Date.now() - startTime;
				console.log(`   ✅ ${source}: ${feeRate.feeRate} ${feeRate.feeRateType} (${duration}ms)`);
			} catch (error) {
				const errorMessage = error instanceof Error ? error.message : "Unknown error";
				console.log(`   ❌ ${source}: ${errorMessage}`);
			}
		}
		console.log("");
	}

	console.log("✨ Fee rate recommendation testing completed!");
}

// Run the test
testFeeRateRecommendation().catch((error) => {
	console.error("❌ Fatal error:", error instanceof Error ? error.message : "Unknown error");
	process.exit(1);
});
