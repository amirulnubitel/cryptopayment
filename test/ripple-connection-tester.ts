#!/usr/bin/env node

/**
 * Ripple Connection Tester
 *
 * This script helps diagnose Ripple connection issues
 */

import { CoinPayments } from "../packages/coinlib/index.js";
import { NetworkType } from "../packages/coinlib-common/index.js";
import { getAvailableServers } from "../packages/coinlib-ripple/constants.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function testRippleConnections() {
	console.log("🔗 Ripple Connection Diagnostic Tool");
	console.log("═".repeat(50));

	// Load current configuration
	const configPath = path.join(__dirname, "wallet-config.json");
	let config: any;

	try {
		config = JSON.parse(fs.readFileSync(configPath, "utf8"));
	} catch (error) {
		console.error("❌ Error loading wallet-config.json:", error.message);
		return;
	}

	const network = config.network === "mainnet" ? NetworkType.Mainnet : NetworkType.Testnet;
	const networkName = network === NetworkType.Mainnet ? "mainnet" : "testnet";

	console.log(`🌍 Network: ${networkName.toUpperCase()}`);
	console.log("");

	// Test default connection first
	console.log("🧪 Testing Default Ripple Server Connection...");
	try {
		const coinPayments = new CoinPayments({
			network,
			seed: "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about",
		});

		if (coinPayments.isNetworkSupported("XRP")) {
			const xrpPayments = coinPayments.forNetwork("XRP");

			// Try to get a balance (this will test the connection)
			console.log("   Attempting to connect and fetch test address balance...");
			const testAddress = "rN7n7otQDd6FczFgLdSqtcsAUxDkw6fzRH"; // Known address

			const balance = await xrpPayments.getBalance({ address: testAddress });
			console.log("✅ Default server connection successful!");
			console.log(`   Test balance: ${balance.confirmedBalance} XRP`);
			return;
		}
	} catch (error) {
		console.error("❌ Default server connection failed:");
		console.error(`   Error: ${error.message}`);
		console.log("");
	}

	// Test alternative servers
	console.log("🔄 Testing Alternative Ripple Servers...");
	const serversToTest = getAvailableServers(network);

	for (let i = 0; i < serversToTest.length; i++) {
		const serverUrl = serversToTest[i];
		console.log(`   Testing server ${i + 1}/${serversToTest.length}: ${serverUrl}`);

		try {
			const coinPayments = new CoinPayments({
				network,
				seed: "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about",
				XRP: { server: serverUrl },
			});

			const xrpPayments = coinPayments.forNetwork("XRP");
			const testAddress = "rN7n7otQDd6FczFgLdSqtcsAUxDkw6fzRH";

			// Add timeout to prevent hanging
			const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Connection timeout")), 10000));

			const balancePromise = xrpPayments.getBalance({ address: testAddress });
			const balance = await Promise.race([balancePromise, timeoutPromise]);

			console.log(`   ✅ Server ${i + 1} works! Balance: ${(balance as any).confirmedBalance} XRP`);
			console.log("");
			console.log("🎉 SOLUTION FOUND!");
			console.log(`Update your coinlib configuration to use: ${serverUrl}`);
			console.log("");
			console.log("Example configuration for CoinPayments:");
			console.log("```javascript");
			console.log("const coinPayments = new CoinPayments({");
			console.log(`  network: NetworkType.${network === NetworkType.Mainnet ? "Mainnet" : "Testnet"},`);
			console.log("  seed: 'your-mnemonic-here',");
			console.log(`  XRP: { server: '${serverUrl}' }`);
			console.log("});");
			console.log("```");
			return;
		} catch (error) {
			console.log(`   ❌ Server ${i + 1} failed: ${error.message}`);
		}
	}

	console.log("");
	console.log("🚨 ALL SERVERS FAILED");
	console.log("═".repeat(30));
	console.log("Possible issues:");
	console.log("1. 🌐 Internet connectivity problems");
	console.log("2. 🔥 Firewall blocking WebSocket connections");
	console.log("3. 🏢 Corporate network restrictions");
	console.log("4. 📡 Ripple network issues");
	console.log("");
	console.log("Recommendations:");
	console.log("1. ✅ Switch to testnet for testing");
	console.log("2. 🔄 Try again later");
	console.log("3. 🔧 Check your network/firewall settings");
	console.log("4. 🌐 Try from a different network");
}

function showHelp() {
	console.log("🔧 Ripple Connection Tester");
	console.log("");
	console.log("This tool helps diagnose Ripple (XRP) connection issues by:");
	console.log("  • Testing the default Ripple server");
	console.log("  • Trying alternative Ripple servers");
	console.log("  • Providing configuration solutions");
	console.log("");
	console.log("Usage:");
	console.log("  npm run ripple:test        - Run connection tests");
	console.log("  node ripple-tester.js      - Run connection tests");
	console.log("  node ripple-tester.js -h   - Show this help");
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
	const args = process.argv.slice(2);

	if (args.includes("--help") || args.includes("-h")) {
		showHelp();
	} else {
		testRippleConnections().catch((error) => {
			console.error("❌ Test failed:", error.message);
			process.exit(1);
		});
	}
}

export { testRippleConnections };
