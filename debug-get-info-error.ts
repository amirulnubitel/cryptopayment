import BlockchainLink from "./packages/coinlib-link";
import BlockbookWorker from "./packages/coinlib-link/workers/blockbook";
// import RippleWorker from "./packages/coinlib-link/workers/ripple";

const link = new BlockchainLink({
	name: "Ripple",
	worker: BlockbookWorker,
	server: ["https://blockbook.syscoin.org"],
	timeout: 30000,
	debug: true,
	// proxy:  "https://proxy.trezor.io",
});

(async () => {
	try {
		await link.connect();
		// const getTransaction = await link.getTransaction("cdb9b3e37a345daab58f22336546d96d8723a4e7979c162dce8c8f885d1aed88"); // This should work
		const getInfo = await link.getInfo(); // This should work
		console.log("getInfo:", getInfo);
		// subscribe to new blocks

		// handle incoming block events
		link.on("block", (blockData: any) => {
			console.log("🔗 New block received:", {
				height: blockData?.blockHeight || blockData?.height,
				hash: blockData?.blockHash || blockData?.hash,
			});
		});

		link.on("notification", (notificationData: any) => {
			console.log("📧 Address notification:", {
				type: notificationData?.type,
				descriptor: notificationData?.payload?.descriptor,
				txid: notificationData?.payload?.tx?.txid,
			});
		});

		link.on("mempool", (mempoolData: any) => {
			console.log("💰 Mempool transaction:", mempoolData);
		});

		link.on("fiatRates", (ratesData: any) => {
			console.log("💱 Fiat rates update:", ratesData);
		});

		link.on("disconnected", () => {
			console.log("🔌 Client disconnected");
		});

		// Subscribe to block updates
		await link.subscribe({ type: "block" });
		// await link.subscribe({ type: "mempool" });

		// Subscribe to fiat rates (optional)
		await link.subscribe({
			type: "fiatRates",
			currency: "usd",
		});

		await link.subscribe({
			type: "addresses",
			addresses: ["3F3PSKYAkGQxSnjY1t4trP5uoTx7c3xnfX"],
		});
	} catch (error) {
		console.error("m_get_info error:", error.message);
	}
})();
