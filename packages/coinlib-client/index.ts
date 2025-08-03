// Export main blockchain client
export { BlockchainLink, default } from "./BlockchainLink";

// Export types
export * from "./types";

// Export workers
export * from "./workers/BaseWorker";
export * from "./workers/state";
export * from "./workers/utils";
export * from "./workers/WorkerFactory";

// Export specific workers for direct use
export { BlockbookWorker } from "./workers/blockbook";
export { ElectrumWorker } from "./workers/electrum";
export { RippleWorker } from "./workers/ripple";
export { StellarWorker } from "./workers/stellar";
export { SolanaWorker } from "./workers/solana";
export { BlockfrostWorker } from "./workers/blockfrost";
export { EthereumWorker } from "./workers/ethereum";

// Export utilities (with alias to avoid conflicts)
export * from "./utils/transformers";
export type { EmitterEvents, TypedEmitter, Deferred, DeferredManager, Lazy, Throttler } from "./utils/events";
export { createDeferred, createDeferredManager, createLazy } from "./utils/events";

// Re-export key types for convenience
export type { BlockchainSettings, ServerInfo, Transaction, AccountInfo, Utxo, AccountBalanceHistory, SubscriptionAccountInfo, TokenInfo, Address, AccountAddresses, SupportedBlockchain, WorkerConfig } from "./types/blockchain";

export type { Message } from "./types/messages";
export type { Response } from "./types/responses";
export { MESSAGES, RESPONSES } from "./types/constants";
export { CustomError } from "./types/errors";
