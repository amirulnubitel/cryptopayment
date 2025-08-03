// Worker factory for different blockchain types
import type { BlockchainSettings, SupportedBlockchain, WorkerConfig } from "../types/blockchain";
import { BlockbookWorker } from "./blockbook";
import { ElectrumWorker } from "./electrum";
import { RippleWorker } from "./ripple";
import { StellarWorker } from "./stellar";
import { SolanaWorker } from "./solana";
import { BlockfrostWorker } from "./blockfrost";
import { EthereumWorker } from "./ethereum";

export class WorkerFactory {
	static createWorker(config: WorkerConfig) {
		switch (config.type) {
			case "bitcoin":
			case "bitcoin-cash":
			case "litecoin":
			case "dogecoin":
			case "blockbook":
				return new BlockbookWorker();

			case "electrum":
				return new ElectrumWorker();

			case "ethereum":
			case "tron":
				return new EthereumWorker();

			case "ripple":
				return new RippleWorker();

			case "stellar":
				return new StellarWorker();

			case "solana":
				return new SolanaWorker();

			case "cardano":
				return new BlockfrostWorker();

			default:
				throw new Error(`Unsupported blockchain type: ${config.type}`);
		}
	}

	static getSupportedBlockchains(): SupportedBlockchain[] {
		return ["bitcoin", "bitcoin-cash", "litecoin", "dogecoin", "ethereum", "ripple", "stellar", "solana", "cardano", "tron", "blockbook", "electrum"];
	}

	static getWorkerTypeForCoin(coinSymbol: string): SupportedBlockchain {
		const symbol = coinSymbol.toLowerCase();

		switch (symbol) {
			case "btc":
			case "bitcoin":
				return "bitcoin";

			case "bch":
			case "bitcoin-cash":
				return "bitcoin-cash";

			case "ltc":
			case "litecoin":
				return "litecoin";

			case "doge":
			case "dogecoin":
				return "dogecoin";

			case "eth":
			case "ethereum":
				return "ethereum";

			case "xrp":
			case "ripple":
				return "ripple";

			case "xlm":
			case "stellar":
				return "stellar";

			case "sol":
			case "solana":
				return "solana";

			case "ada":
			case "cardano":
				return "cardano";

			case "trx":
			case "tron":
				return "tron";

			default:
				// Default to blockbook for unknown coins
				return "blockbook";
		}
	}
}
