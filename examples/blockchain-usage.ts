import BlockchainLink from "../packages/coinlib-link";
import BlockbookWorker from "../packages/coinlib-link/workers/blockbook";
// import RippleWorker from "../packages/coinlib-link/workers/ripple";
import StellarWorker from "../packages/coinlib-link/workers/stellar";
import BlockfrostWorker from "../packages/coinlib-link/workers/blockfrost";

import type { Events } from "../packages/coinlib-link-types/events";

const link = new BlockchainLink({
	name: "BTC",
	worker: BlockbookWorker,
	server: ["https://tbtc4-1.trezor.io"],
	// timeout: 30000,
	// proxy: {
	// 	host: "51.89.219.42",
	// 	port: 9050,
	// 	type: 5,
	// },
	debug: true,
	// proxy:  "https://proxy.trezor.io",
});

(async () => {
	try {
		const coins = "ETH"; // Change to your desired coin
		const type: any = "ERC20"; // Change to "ETH" for native ETH balance
		// const { address } = link.wallet.deriveAccount(link.coins, { addressIndex, accountIndex, network: link.network });
		// await this.account.connect();
		// const data = await link.getAccountInfo({
		// 	descriptor: "addr1q953pug82l7aw644s6lxn0w7gz55c27trwx9s86sxz0m4lnr29vrkn7th6jlq7gmc4dwyccnmu4umfwsjwm7n9f3nyfs8q3d2y",
		// 	// ...(type === "ERC20" && {
		// 	// details: "txs",
		// 	// }),
		// });
		// const test = data.tokens?.map((t:TokenInfo) => t.name?.toLowerCase() === coins.toLowerCase());
		// console.log("data", data);
		// await link.disconnect();

		// // const getTransaction = await link.getTransaction("cdb9b3e37a345daab58f22336546d96d8723a4e7979c162dce8c8f885d1aed88"); // This should work
		// const getInfo = await link.getInfo(); // This should work
		// console.log("getInfo:", getInfo);
		// // subscribe to new blocks

		// // handle incoming block events
		// link.on("block", (blockData: any) => {
		// 	console.log("🔗 New block received:", {
		// 		height: blockData?.blockHeight || blockData?.height,
		// 		hash: blockData?.blockHash || blockData?.hash,
		// 	});
		// });

		link.on("notification", (notificationData: Events["notification"]) => {
			console.log("📧 Address notification received:", notificationData);

			// Check if notification has transaction data
			if (notificationData && notificationData.tx) {
				const { tx, descriptor } = notificationData;

				console.log(`🏷️  Address: ${descriptor}`);
				console.log(`🆔 Transaction ID: ${tx.txid}`);
				console.log(`💰 Amount: ${tx.amount}`);
				console.log(`⛽ Fee: ${tx.fee}`);

				// Check transaction type and handle accordingly
				switch (tx.type) {
					case "recv":
						console.log("✅ INCOMING TRANSACTION - Funds received!");
						console.log(`📈 Received: ${tx.amount} ${tx.targets.length > 0 ? "to " + tx.targets[0].addresses?.join(", ") : ""}`);

						// Check if it's confirmed or pending
						if (tx.blockHeight && tx.blockHeight > 0) {
							console.log(`🔒 Confirmed in block: ${tx.blockHeight}`);
						} else {
							console.log("⏳ Transaction pending confirmation...");
						}
						break;

					case "sent":
						console.log("📤 OUTGOING TRANSACTION - Funds sent!");
						console.log(`📉 Sent: ${tx.amount} ${tx.targets.length > 0 ? "to " + tx.targets[0].addresses?.join(", ") : ""}`);
						break;

					case "self":
						console.log("🔄 SELF TRANSACTION - Internal transfer");
						console.log(`💫 Self transfer: ${tx.amount}`);
						break;

					case "failed":
						console.log("❌ FAILED TRANSACTION");
						console.log(`💸 Failed amount: ${tx.amount}`);
						break;

					case "contract":
						console.log("📋 CONTRACT TRANSACTION");
						console.log(`🔗 Contract interaction: ${tx.amount}`);

						// Check for token transfers
						if (tx.tokens && tx.tokens.length > 0) {
							console.log("🪙 Token transfers detected:");
							tx.tokens.forEach((token, index) => {
								console.log(`  ${index + 1}. ${token.name || "Unknown"} (${token.symbol || "N/A"}): ${token.amount}`);
							});
						}
						break;

					case "joint":
						console.log("🤝 JOINT TRANSACTION");
						console.log(`🔀 Joint transaction: ${tx.amount}`);
						break;

					default:
						console.log("❓ UNKNOWN TRANSACTION TYPE");
						console.log(`🔍 Type: ${tx.type}, Amount: ${tx.amount}`);
						break;
				}

				// Check for additional transaction details
				if (tx.blockTime) {
					const date = new Date(tx.blockTime * 1000);
					console.log(`⏰ Transaction time: ${date.toLocaleString()}`);
				}

				// Check for RBF (Replace-by-Fee) capability
				if (tx.rbf) {
					console.log("🔄 RBF enabled - Transaction can be replaced");
				}

				// Check for internal transfers (like ETH contract calls)
				if (tx.internalTransfers && tx.internalTransfers.length > 0) {
					console.log("🔄 Internal transfers detected:");
					tx.internalTransfers.forEach((transfer, index) => {
						console.log(`  ${index + 1}. ${transfer.amount} from ${transfer.from} to ${transfer.to}`);
					});
				}

				// Check for specific blockchain features
				if (tx.ethereumSpecific) {
					console.log("⚡ Ethereum specific data:");
					if (tx.ethereumSpecific.gasLimit) {
						console.log(`  Gas limit: ${tx.ethereumSpecific.gasLimit}`);
					}
					if (tx.ethereumSpecific.gasUsed) {
						console.log(`  Gas used: ${tx.ethereumSpecific.gasUsed}`);
					}
					if (tx.ethereumSpecific.gasPrice) {
						console.log(`  Gas price: ${tx.ethereumSpecific.gasPrice}`);
					}
				}

				if (tx.cardanoSpecific) {
					console.log("🎴 Cardano specific data:");
					if (tx.cardanoSpecific.subtype) {
						console.log(`  Subtype: ${tx.cardanoSpecific.subtype}`);
					}
					if (tx.cardanoSpecific.withdrawal) {
						console.log(`  Withdrawal: ${tx.cardanoSpecific.withdrawal}`);
					}
					if (tx.cardanoSpecific.deposit) {
						console.log(`  Deposit: ${tx.cardanoSpecific.deposit}`);
					}
				}

				if (tx.solanaSpecific) {
					console.log("☀️ Solana specific data:");
					console.log(`  Status: ${tx.solanaSpecific.status}`);
					if (tx.solanaSpecific.stakeOperation) {
						console.log(`  Stake operation: ${tx.solanaSpecific.stakeOperation.type} - ${tx.solanaSpecific.stakeOperation.amount}`);
					}
				}

				if (tx.rippleSpecific && tx.rippleSpecific.destinationTag) {
					console.log(`🌊 Ripple destination tag: ${tx.rippleSpecific.destinationTag}`);
				}

				if (tx.stellarSpecific) {
					console.log("⭐ Stellar specific data:");
					if (tx.stellarSpecific.memo) {
						console.log(`  Memo: ${tx.stellarSpecific.memo}`);
					}
					console.log(`  Fee source: ${tx.stellarSpecific.feeSource}`);
				}

				console.log("─".repeat(60));
			} else {
				console.log("⚠️  Notification received but no transaction data found");
			}
		});

		// link.on("mempool", (mempoolData: any) => {
		// 	console.log("💰 Mempool transaction:", mempoolData);
		// });

		// link.on("fiatRates", (ratesData: any) => {
		// 	console.log("💱 Fiat rates update:", ratesData);
		// });

		// link.on("disconnected", () => {
		// 	console.log("🔌 Client disconnected");
		// });

		// // Subscribe to block updates
		// await link.subscribe({ type: "block" });
		// // await link.subscribe({ type: "mempool" });

		// // Subscribe to fiat rates (optional)
		// await link.subscribe({
		// 	type: "fiatRates",
		// 	currency: "usd",
		// });

		await link.subscribe({
			type: "addresses",
			addresses: ["tb1prpy9wgjj49gdsucu4cls5yq8pvyxt5x90th08ffm4kgxdhtwwnxqf7kpn0"],
		});
	} catch (error) {
		console.error("m_get_info error:", error.message);
	}
})();
