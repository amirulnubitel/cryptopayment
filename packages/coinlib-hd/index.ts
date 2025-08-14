// Export HD Wallet functionality
export { HDWallet, HDWalletUtils } from "coinlib-hd/hd";
export * from "coinlib-hd/hd/address";
export * from "coinlib-hd/hd/transaction";

// Export HD address generators
export { generateMnemonic, validateMnemonic } from "coinlib-hd/mnemonic";

// Export Types
export type { CoinShortcut } from "coinlib-hd/hd/types";
export type * from "coinlib-hd/mnemonic/types";
