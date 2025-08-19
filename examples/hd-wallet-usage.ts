/**
 * HD Wallet Usage Examples
 *
 * This file demonstrates how to use the coinlib-hd package for multi-currency HD wallet operations.
 */

import { HDWallet, HDWalletUtils, CoinShortcut, generateMnemonic, validateMnemonic } from "../packages/coinlib-hd";
// import { validateRippleAddress } from "../packages/coinlib-hd/hd/address/ripple";

/**
 * Example 1: Generate a new HD wallet
 */
function generateNewWallet() {
	console.log("=== Generating New HD Wallet ===");

	// Generate a new 12-word mnemonic
	const wallet = HDWallet.generate(12, "english");

	console.log("Mnemonic:", wallet.getMnemonic());
	console.log("Master Private Key:", wallet.getMasterPrivateKey());
	console.log("Master Public Key:", wallet.getMasterPublicKey());
	console.log("Supported Coins:", wallet.getSupportedCoins().slice(0, 10), "...");

	return wallet;
}

/**
 * Example 2: Create wallet from existing mnemonic
 */
function createWalletFromMnemonic() {
	console.log("\n=== Creating Wallet from Mnemonic ===");

	const mnemonic = "expand cotton side explain height property coil quality honey inhale demise now";

	// Validate mnemonic first
	const validation = validateMnemonic(mnemonic);
	if (!validation.isValid) {
		throw new Error(`Invalid mnemonic: ${validation.error}`);
	}

	const wallet = HDWallet.fromMnemonic(mnemonic);
	console.log("Wallet created from mnemonic successfully");
	console.log("Master Public Key:", wallet.getMasterPublicKey());

	return wallet;
}

/**
 * Example 3: Generate Bitcoin addresses (mainnet and testnet)
 */
function generateBitcoinAddresses(wallet: HDWallet) {
	console.log("\n=== Generating Bitcoin Addresses ===");

	// Mainnet Bitcoin
	const btcMainnet = wallet.deriveAccount("BTC", { addressIndex: 0, network: "mainnet" });
	console.log("BTC Mainnet Address:", btcMainnet.address);
	console.log("BTC Mainnet Derivation:", btcMainnet.derivationPath);
	console.log("BTC Public Key:", btcMainnet.publicKey);
	console.log("BTC Private Key:", btcMainnet.privateKey);

	// Testnet Bitcoin
	const btcTestnet = wallet.deriveAccount("BTC", { addressIndex: 0, network: "testnet" });
	console.log("BTC Testnet Address:", btcTestnet.address);
	console.log("BTC Testnet Derivation:", btcTestnet.derivationPath);
	console.log("BTC Testnet Public Key:", btcTestnet.publicKey);
	console.log("BTC Testnet Private Key:", btcTestnet.privateKey);

	// // Multiple addresses
	// const btcAddresses = wallet.deriveAccounts("BTC", 5);
	// console.log("First 5 BTC addresses:");
	// btcAddresses.forEach((account, index) => {
	// 	console.log(`  ${index}: ${account.address} (${account.derivationPath})`);
	// });
}
/**
 * Example 4: Generate Ethereum addresses
 */
function generateEthereumAddresses(wallet: HDWallet) {
	console.log("\n=== Generating Ethereum Addresses ===");

	// Mainnet Ethereum
	const ethMainnet = wallet.deriveAccount("ETH", { addressIndex: 0, network: "mainnet" });
	console.log("ETH Mainnet Address:", ethMainnet.address);
	console.log("ETH Mainnet Derivation:", ethMainnet.derivationPath);
	console.log("ETH Public Key:", ethMainnet.publicKey);
	console.log("ETH Private Key:", ethMainnet.privateKey);

	// Testnet Ethereum
	const ethTestnet = wallet.deriveAccount("ETH", { addressIndex: 0, network: "testnet" });
	console.log("ETH Testnet Address:", ethTestnet.address);
	console.log("ETH Testnet Derivation:", ethTestnet.derivationPath);
	console.log("ETH Testnet Public Key:", ethTestnet.publicKey);
	console.log("ETH Testnet Private Key:", ethTestnet.privateKey);

	// Multiple Ethereum addresses
	// const ethAddresses = wallet.deriveAccounts("ETH", 3);
	// console.log("First 3 ETH addresses:");
	// ethAddresses.forEach((account, index) => {
	// 	console.log(`  ${index}: ${account.address} (${account.derivationPath})`);
	// });
}

/** * Example 5: Generate Ripple addresses
 */
function generateRippleAddresses(wallet: HDWallet) {
	console.log("\n=== Generating Ripple Addresses ===");

	// Mainnet Ripple
	const xrpMainnet = wallet.deriveAccount("XRP", { addressIndex: 0, network: "mainnet" });
	console.log("XRP Mainnet Address:", xrpMainnet.address);
	console.log("XRP Mainnet Derivation:", xrpMainnet.derivationPath);
	console.log("XRP Public Key:", xrpMainnet.publicKey);
	console.log("XRP Private Key:", xrpMainnet.privateKey);

	// Testnet Ripple
	const xrpTestnet = wallet.deriveAccount("XRP", { addressIndex: 0, network: "testnet" });
	console.log("XRP Testnet Address:", xrpTestnet.address);
	console.log("XRP Testnet Derivation:", xrpTestnet.derivationPath);
	console.log("XRP Testnet Public Key:", xrpTestnet.publicKey);
	console.log("XRP Testnet Private Key:", xrpTestnet.privateKey);

	// Multiple Ripple addresses
	// const xrpAddresses = wallet.deriveAccounts("SOL", 3);
	// console.log("First 3 XRP addresses:");
	// xrpAddresses.forEach((account, index) => {
	// 	console.log(`  ${index}: ${account.address} (${account.derivationPath})`);
	// });
}

/**
 * Example 5: Generate addresses for multiple coins
 */
function generateMultiCoinAddresses(wallet: HDWallet) {
	console.log("\n=== Generating Multi-Coin Addresses ===");

	// const coins: CoinShortcut[] = ["ETH", "ETC", "BSC", "ARB", "OP", "POL", "BASE", "BTC", "LTC", "BCH", "DOGE", "ZEC", "MONA", "GRS", "FJC", "RITO", "SYS"];
	// const coins: CoinShortcut[] = ["BTC", "LTC", "BCH", "DOGE", "ZEC", "MONA", "GRS", "FJC", "RITO", "SYS"];
	const coins: CoinShortcut[] = ["ADA"];

	coins.forEach((coin) => {
		try {
			// const test = getXpubOrDescriptorInfo("bc1p5cyxnuxmeuwuvkwfem96llyald72jv9jn3m8m6");
			// console.log("test", test);
			// Mainnet
			const accMainnet = wallet.deriveAccount(coin, { addressIndex: 0, network: "testnet" });
			console.log(`${coin} Mainnet Address:`, accMainnet.address);
			console.log(`${coin} Mainnet Derivation:`, accMainnet.derivationPath);
			console.log(`${coin} Public Key:`, accMainnet.publicKey);
			console.log(`${coin} Private Key:`, accMainnet.privateKey);
			console.log(`${coin} XPUB Key:`, accMainnet.xpub);
			console.log(`${coin} XPRV Key:`, accMainnet.xprv);
			console.log(`${coin} Data :`, accMainnet);
			// const coinInfoMainnet = wallet.getCoinInfo(coin, { network: "mainnet" });
			// const result = validateRippleAddress("rGV9EqmkLSZaxEmfBJ4uELtpCuQdfoFsk29");

			// console.log(`Valid: ${result.isValid}`);
			// console.log(`Type: ${result.addressType}`);

			// console.log(`Server: ${coinInfoMainnet.blockchain_link.url}`);

			// Testnet
			// const accTestnet = wallet.deriveAccount(coin, { addressIndex: 0, network: "testnet" });
			// console.log(`${coin} Testnet Address:`, accTestnet.address);
			// console.log(`${coin} Testnet Derivation:`, accTestnet.derivationPath);
			// console.log(`${coin} Testnet Public Key:`, accTestnet.publicKey);
			// console.log(`${coin} Testnet Private Key:`, accTestnet.privateKey);
			// console.log(`${coin} Testnet XPUB Key:`, accTestnet.xpub);
			// console.log(`${coin} Testnet XPRV Key:`, accTestnet.xprv);
			// const coinInfoTestnet = wallet.getCoinInfo(coin, { network: "testnet" });
			// console.log(`Server: ${coinInfoTestnet.blockchain_link.url}`);
		} catch (error) {
			console.log(`${coin}: Unsupported or error - ${error.message}`);
		}
	});
}

/**
 * Example 6: Advanced derivation with custom options
 */
function advancedDerivation(wallet: HDWallet) {
	console.log("\n=== Advanced Derivation Examples ===");

	// Different account indices
	for (let accountIndex = 0; accountIndex < 3; accountIndex++) {
		const account = wallet.deriveAccount("BTC", {
			accountIndex,
			addressIndex: 0,
		});
		console.log(`Account ${accountIndex}: ${account.address} (${account.derivationPath})`);
	}

	// Change addresses (internal addresses used for change)
	const changeAddress = wallet.deriveAccount("BTC", {
		accountIndex: 0,
		addressIndex: 0,
		isChange: true,
	});
	console.log("Change Address:", changeAddress.address, `(${changeAddress.derivationPath})`);
}

/**
 * Example 7: Working with derivation paths
 */
function derivationPathExamples() {
	console.log("\n=== Derivation Path Examples ===");

	// Standard BIP44 paths
	const btcPath = HDWalletUtils.getBIP44Path(0, 0, 0, 0); // Bitcoin
	const ethPath = HDWalletUtils.getBIP44Path(60, 0, 0, 0); // Ethereum
	const ltcPath = HDWalletUtils.getBIP44Path(2, 0, 0, 0); // Litecoin

	console.log("BTC BIP44 Path:", btcPath);
	console.log("ETH BIP44 Path:", ethPath);
	console.log("LTC BIP44 Path:", ltcPath);

	// SegWit paths
	const btcSegwitPath = HDWalletUtils.getBIP84Path(0, 0, 0, 0); // Native SegWit
	console.log("BTC Native SegWit Path:", btcSegwitPath);

	// Parse existing path
	const parsedPath = HDWalletUtils.parseDerivationPath("m/44'/0'/0'/0/0");
	console.log("Parsed Path Components:", parsedPath);

	// Validate path
	console.log("Is valid path:", HDWalletUtils.isValidDerivationPath("m/44'/0'/0'/0/0"));
	console.log("Is invalid path:", HDWalletUtils.isValidDerivationPath("invalid/path"));
}

/**
 * Example 8: Get coin information
 */
function coinInformationExamples(wallet: HDWallet) {
	console.log("\n=== Coin Information Examples ===");

	const coins: CoinShortcut[] = ["BTC", "ETH", "LTC"];

	coins.forEach((coin) => {
		try {
			const coinInfo = wallet.getCoinInfo(coin);
			console.log(`${coin} Info:`);
			console.log(`  Name: ${coinInfo.name}`);
			console.log(`  SLIP-44: ${coinInfo.slip44}`);
			console.log(`  Curve: ${coinInfo.curve}`);
			console.log(`  Decimals: ${coinInfo.decimals}`);
			// console.log(`  Address Types: ${coinInfo.paymentType.join(", ")}`);
			console.log(`  Default Address Type: ${coinInfo.paymentType}`);
			console.log(`  Supports SegWit: ${coinInfo.segwit || false}`);
			console.log(`  Supports Taproot: ${coinInfo.taproot || false}`);
			if (coinInfo.chainId) {
				console.log(`  Chain ID: ${coinInfo.chainId}`);
			}
		} catch (error) {
			console.log(`${coin}: Error getting info - ${error.message}`);
		}
	});
}

/**
 * Example 9: Export wallet data
 */
function exportWalletExamples(wallet: HDWallet) {
	console.log("\n=== Export Wallet Examples ===");

	// Export public data only
	const publicExport = wallet.export(false) as any;
	console.log("Public Export:", {
		...publicExport,
		supportedCoins: `${publicExport.supportedCoins?.length || 0} coins supported`,
	});

	// Export with private keys (be careful in production!)
	const privateExport = wallet.export(true);
	console.log("Private Export Keys Available:", Object.keys(privateExport));
	console.log("Note: Never log private keys in production!");
}

/**
 * Example 10: Mnemonic utilities
 */
function mnemonicUtilityExamples() {
	console.log("\n=== Mnemonic Utility Examples ===");

	// Generate different word counts
	const mnemonic12 = generateMnemonic(12);
	const mnemonic24 = generateMnemonic(24);

	console.log("12-word mnemonic:", mnemonic12);
	console.log("24-word mnemonic:", mnemonic24);

	// Validate mnemonics
	const validation12 = validateMnemonic(mnemonic12);
	const validation24 = validateMnemonic(mnemonic24);

	console.log("12-word validation:", validation12);
	console.log("24-word validation:", validation24);

	// Generate with different languages
	try {
		const japaneseMnemonic = generateMnemonic(12, { language: "japanese" });
		console.log("Japanese mnemonic:", japaneseMnemonic);
	} catch (error) {
		console.log("Japanese generation error:", error.message);
	}
}

/**
 * Main function to run all examples
 */
function runAllExamples() {
	console.log("🚀 HD Wallet Examples Starting...\n");

	try {
		// Generate a new wallet for examples
		const wallet = createWalletFromMnemonic();

		// Run all examples
		// createWalletFromMnemonic();
		// generateBitcoinAddresses(wallet);
		// generateEthereumAddresses(wallet);
		// generateRippleAddresses(wallet);
		generateMultiCoinAddresses(wallet);
		// advancedDerivation(wallet);
		// derivationPathExamples();
		// coinInformationExamples(wallet);
		// exportWalletExamples(wallet);
		// mnemonicUtilityExamples();

		console.log("\n✅ All examples completed successfully!");
	} catch (error) {
		console.error("❌ Error running examples:", error.message);
		console.error(error.stack);
	}
}

/**
 * Shortcut functions for common operations
 */
export function createWallet(coins: CoinShortcut[]) {
	const wallet = HDWallet.generate();

	console.log("New wallet created!");
	console.log("Mnemonic:", wallet.getMnemonic());
	console.log("⚠️  Please store this mnemonic safely - it cannot be recovered!\n");

	console.log("Addresses:");
	coins.forEach((coin) => {
		try {
			const account = wallet.deriveAccount(coin);
			console.log(`${coin}: ${account.address}`);
		} catch (error) {
			console.log(`${coin}: Unsupported`);
		}
	});

	return wallet;
}

export function restoreWallet(mnemonic: string, coins: CoinShortcut[]) {
	const wallet = HDWallet.fromMnemonic(mnemonic);

	console.log("Wallet restored successfully!\n");

	console.log("Addresses:");
	coins.forEach((coin) => {
		try {
			const account = wallet.deriveAccount(coin);
			console.log(`${coin}: ${account.address}`);
		} catch (error) {
			console.log(`${coin}: Unsupported`);
		}
	});

	return wallet;
}

// Run examples if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
	runAllExamples();
}

export { runAllExamples, generateNewWallet, createWalletFromMnemonic, generateBitcoinAddresses, generateEthereumAddresses, generateMultiCoinAddresses, advancedDerivation, derivationPathExamples, coinInformationExamples, exportWalletExamples, mnemonicUtilityExamples };
