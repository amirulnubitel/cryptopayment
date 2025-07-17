import { CryptoPaymentServer } from "../packages/coinlib-express/src";

// Example of how to use the Express module
async function startCryptoPaymentAPI() {
	const config = {
		port: 3000,
		logLevel: "dev" as const,
		cors: {
			origin: ["http://localhost:3000", "http://localhost:3001"],
			methods: ["GET", "POST", "PUT", "DELETE"],
			allowedHeaders: ["Content-Type", "Authorization"],
		},
		rateLimit: {
			windowMs: 15 * 60 * 1000, // 15 minutes
			max: 100, // limit each IP to 100 requests per windowMs
		},
		networks: {
			bitcoin: {
				testnet: true,
				blockbookUrl: "https://tbtc1.trezor.io",
			},
			ethereum: {
				testnet: true,
				rpcUrl: "https://goerli.infura.io/v3/YOUR_PROJECT_ID",
				chainId: 5,
			},
			ripple: {
				testnet: true,
				server: "wss://s.altnet.rippletest.net:51233",
			},
			stellar: {
				testnet: true,
				horizon: "https://horizon-testnet.stellar.org",
			},
			tron: {
				testnet: true,
				fullNode: "https://api.shasta.trongrid.io",
				solidityNode: "https://api.shasta.trongrid.io",
				eventServer: "https://api.shasta.trongrid.io",
			},
		},
	};

	const server = new CryptoPaymentServer(config);
	server.start();

	console.log("🚀 Crypto Payment API Server started!");
	console.log("📋 Available endpoints:");
	console.log("  GET  /health - Health check");
	console.log("  POST /api/wallets/create - Create wallet");
	console.log("  GET  /api/wallets/:coin/:address - Get wallet info");
	console.log("  POST /api/payments/send - Send payment");
	console.log("  GET  /api/balances/:coin/:address - Get balance");
	console.log("  GET  /api/transactions/:coin/:address - Get transaction history");
}

// Run the example
startCryptoPaymentAPI().catch(console.error);
