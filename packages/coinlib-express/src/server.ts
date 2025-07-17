import { CryptoPaymentServer } from "./index";
import { CryptoPaymentConfig } from "./types/config.types";

// Example configuration
const config: CryptoPaymentConfig = {
	port: 3000,
	logLevel: "dev",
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

// Create and start the server
const server = new CryptoPaymentServer(config);
server.start();

// Graceful shutdown
process.on("SIGTERM", () => {
	console.log("🛑 SIGTERM received, shutting down gracefully");
	process.exit(0);
});

process.on("SIGINT", () => {
	console.log("🛑 SIGINT received, shutting down gracefully");
	process.exit(0);
});
