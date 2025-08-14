const fs = require("fs");

// File paths
const ethFilePath = "./packages/coinlib-hd/files/coins-eth.json";
const erc20FilePath = "./packages/coinlib-hd/files/coins-erc20.json";

try {
	console.log("🔍 Comparing coins-eth.json and coins-erc20.json files...\n");

	// Read both files
	const ethData = JSON.parse(fs.readFileSync(ethFilePath, "utf8"));
	const erc20Data = JSON.parse(fs.readFileSync(erc20FilePath, "utf8"));

	// Extract coins from both files
	const ethCoins = ethData.ethereum || [];
	const erc20Coins = [...erc20Data.erc20_mainnet, ...erc20Data.erc20_testnet] || [];

	console.log(`📊 Found ${ethCoins.length} coins in coins-eth.json`);
	console.log(`📊 Found ${erc20Coins.length} tokens in coins-erc20.json\n`);

	// Collect shortcuts and is_testnet values
	const ethShortcuts = new Map(); // shortcut -> coin info
	const erc20Shortcuts = new Map(); // shortcut -> token info

	// Process ETH coins
	ethCoins.forEach((coin, index) => {
		if (coin.shortcut) {
			ethShortcuts.set(coin.shortcut, {
				name: coin.name,
				chain_id: coin.chain_id,
				is_testnet: coin.is_testnet,
				file: "coins-eth.json",
				index: index,
			});
		}
	});

	// Process ERC20 tokens
	erc20Coins.forEach((token, index) => {
		if (token.shortcut) {
			erc20Shortcuts.set(token.shortcut, {
				name: token.name,
				chain_id: token.chain_id,
				is_testnet: token.is_testnet,
				file: "coins-erc20.json",
				index: index,
			});
		}
	});

	console.log("=".repeat(80));
	console.log("🔄 SHORTCUT COLLISION ANALYSIS");
	console.log("=".repeat(80));

	const allShortcuts = new Set([...ethShortcuts.keys(), ...erc20Shortcuts.keys()]);
	const duplicateShortcuts = [];
	const uniqueEthShortcuts = [];
	const uniqueErc20Shortcuts = [];

	allShortcuts.forEach((shortcut) => {
		const inEth = ethShortcuts.has(shortcut);
		const inErc20 = erc20Shortcuts.has(shortcut);

		if (inEth && inErc20) {
			duplicateShortcuts.push(shortcut);
		} else if (inEth) {
			uniqueEthShortcuts.push(shortcut);
		} else if (inErc20) {
			uniqueErc20Shortcuts.push(shortcut);
		}
	});

	console.log(`\n⚠️  DUPLICATE SHORTCUTS (${duplicateShortcuts.length}):`);
	if (duplicateShortcuts.length > 0) {
		duplicateShortcuts.forEach((shortcut) => {
			const ethInfo = ethShortcuts.get(shortcut);
			const erc20Info = erc20Shortcuts.get(shortcut);
			console.log(`\n❌ "${shortcut}" appears in both files:`);
			console.log(`   📁 coins-eth.json: ${ethInfo.name} (chain_id: ${ethInfo.chain_id}, testnet: ${ethInfo.is_testnet})`);
			console.log(`   📁 coins-erc20.json: ${erc20Info.name} (chain_id: ${erc20Info.chain_id}, testnet: ${erc20Info.is_testnet})`);
		});
	} else {
		console.log("✅ No duplicate shortcuts found!");
	}

	console.log(`\n✅ UNIQUE SHORTCUTS in coins-eth.json (${uniqueEthShortcuts.length}):`);
	uniqueEthShortcuts.forEach((shortcut) => {
		const info = ethShortcuts.get(shortcut);
		console.log(`   ${shortcut} - ${info.name} (chain_id: ${info.chain_id}, testnet: ${info.is_testnet})`);
	});

	console.log(`\n✅ UNIQUE SHORTCUTS in coins-erc20.json (${uniqueErc20Shortcuts.length}):`);
	if (uniqueErc20Shortcuts.length > 10) {
		console.log(`   Showing first 10 of ${uniqueErc20Shortcuts.length} unique ERC20 shortcuts:`);
		uniqueErc20Shortcuts.slice(0, 10).forEach((shortcut) => {
			const info = erc20Shortcuts.get(shortcut);
			console.log(`   ${shortcut} - ${info.name} (chain_id: ${info.chain_id}, testnet: ${info.is_testnet})`);
		});
		console.log(`   ... and ${uniqueErc20Shortcuts.length - 10} more`);
	} else {
		uniqueErc20Shortcuts.forEach((shortcut) => {
			const info = erc20Shortcuts.get(shortcut);
			console.log(`   ${shortcut} - ${info.name} (chain_id: ${info.chain_id}, testnet: ${info.is_testnet})`);
		});
	}

	console.log("\n" + "=".repeat(80));
	console.log("🧪 IS_TESTNET ANALYSIS");
	console.log("=".repeat(80));

	// Analyze is_testnet consistency
	const testnetAnalysis = {
		ethTestnet: ethCoins.filter((coin) => coin.is_testnet === true),
		ethMainnet: ethCoins.filter((coin) => coin.is_testnet === false),
		erc20Testnet: erc20Coins.filter((token) => token.is_testnet === true),
		erc20Mainnet: erc20Coins.filter((token) => token.is_testnet === false),
	};

	console.log(`\n📊 TESTNET DISTRIBUTION:`);
	console.log(`   coins-eth.json:`);
	console.log(`     ✅ Mainnet: ${testnetAnalysis.ethMainnet.length} coins`);
	console.log(`     🧪 Testnet: ${testnetAnalysis.ethTestnet.length} coins`);
	console.log(`   coins-erc20.json:`);
	console.log(`     ✅ Mainnet: ${testnetAnalysis.erc20Mainnet.length} tokens`);
	console.log(`     🧪 Testnet: ${testnetAnalysis.erc20Testnet.length} tokens`);

	if (testnetAnalysis.ethTestnet.length > 0) {
		console.log(`\n🧪 TESTNET COINS in coins-eth.json:`);
		testnetAnalysis.ethTestnet.forEach((coin) => {
			console.log(`   ${coin.shortcut} - ${coin.name} (chain_id: ${coin.chain_id})`);
		});
	}

	if (testnetAnalysis.erc20Testnet.length > 0) {
		console.log(`\n🧪 TESTNET TOKENS in coins-erc20.json:`);
		testnetAnalysis.erc20Testnet.forEach((token) => {
			console.log(`   ${token.shortcut} - ${token.name} (chain_id: ${token.chain_id})`);
		});
	}

	// Check chain_id consistency for is_testnet
	console.log(`\n🔗 CHAIN_ID vs IS_TESTNET CONSISTENCY CHECK:`);

	const chainIdTestnetMap = new Map();

	// Collect chain_id patterns from both files
	[...ethCoins, ...erc20Coins].forEach((item) => {
		const chainId = item.chain_id;
		const isTestnet = item.is_testnet;

		if (chainIdTestnetMap.has(chainId)) {
			const existing = chainIdTestnetMap.get(chainId);
			if (existing !== isTestnet) {
				console.log(`⚠️  INCONSISTENCY: chain_id ${chainId} has mixed is_testnet values!`);
			}
		} else {
			chainIdTestnetMap.set(chainId, isTestnet);
		}
	});

	console.log(`\n📋 CHAIN_ID to IS_TESTNET MAPPING:`);
	Array.from(chainIdTestnetMap.entries())
		.sort((a, b) => a[0] - b[0])
		.forEach(([chainId, isTestnet]) => {
			const status = isTestnet ? "🧪 TESTNET" : "✅ MAINNET";
			console.log(`   chain_id ${chainId}: ${status}`);
		});

	console.log("\n" + "=".repeat(80));
	console.log("📈 SUMMARY");
	console.log("=".repeat(80));
	console.log(`Total unique shortcuts: ${allShortcuts.size}`);
	console.log(`Duplicate shortcuts: ${duplicateShortcuts.length}`);
	console.log(`Unique to coins-eth.json: ${uniqueEthShortcuts.length}`);
	console.log(`Unique to coins-erc20.json: ${uniqueErc20Shortcuts.length}`);
	console.log(`\nFiles are ${duplicateShortcuts.length === 0 ? "✅ COMPATIBLE" : "⚠️ HAVE CONFLICTS"} regarding shortcuts`);
} catch (error) {
	console.error("❌ Error:", error.message);
	process.exit(1);
}
