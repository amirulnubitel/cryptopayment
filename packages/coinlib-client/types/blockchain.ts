import type tls from "tls";

/* Common types used in blockchain clients */

type AgentOptions = {
	timeout?: number | undefined;
};

interface BaseSocksProxyAgentOptions {
	host?: string | null;
	port?: string | number | null;
	username?: string | null;
	tls?: tls.ConnectionOptions | null;
	ipaddress?: string;
	type: 4 | 5;
	userId?: string;
	password?: string;
}

interface SocksProxyAgentOptions extends AgentOptions, BaseSocksProxyAgentOptions {}

export interface BlockchainSettings {
	name: string;
	worker: string | (() => any);
	server: string[];
	proxy?: string | SocksProxyAgentOptions;
	debug?: boolean;
	timeout?: number;
	pingTimeout?: number;
	keepAlive?: boolean;
	throttleBlockEvent?: number;
}

/**
 * Discrepancy between `ServerInfo` and `CoinInfo`
 *
 * `ServerInfo` type
 *   - `shortcut` is a label for a network (e.g. for BASE `shortcut` has value ETH)
 *   - `network` is unique symbol for a network (e.g. for BASE `network` has value BASE)
 *
 * `CoinInfo` type
 *   - `shortcut` is a unique network symbol
 *   - `network` are data about network
 */
export interface ServerInfo {
	url: string;
	name: string;
	shortcut: string;
	testnet: boolean;
	version: string;
	decimals: number;
	blockHeight: number;
	blockHash: string;
	consensusBranchId?: number; // zcash current branch id
	network: string;
}

export type TokenStandard = "ERC20" | "BEP20" | "BEP721" | "ERC721" | "ERC1155" | "BEP1155" | "SPL" | "SPL-2022" | "BLOCKFROST" | "TRC20" | "TRC721";

export type TransferType = "sent" | "recv" | "self" | "unknown";

export type StakeType = "stake" | "unstake" | "claim";

/* Transaction */
export interface TokenTransfer {
	type: TransferType;
	standard?: TokenStandard;
	amount: string;
	contract: string;
	name?: string;
	symbol?: string;
	decimals: number;
	from?: string;
	to?: string;
	multiTokenValues?: MultiTokenValue[];
	ids?: string[];
}

export interface MultiTokenValue {
	id: string;
	value: string;
}

export interface InternalTransfer {
	// we filter out addresses where from/to is not user's address except Everstake instant txs which are marked 'external'
	type: TransferType | "external";
	amount: string;
	from: string;
	to: string;
}

export interface Target {
	n: number;
	addresses?: string[];
	isAddress: boolean;
	amount?: string;
	coinbase?: string;
	isAccountTarget?: boolean;
}

export interface EnhancedVinVout {
	isAccountOwned?: boolean;
	addresses?: string[];
	value?: string;
	txid?: string;
	vout?: number;
	sequence?: number;
	coinbase?: string;
	scriptSig?: {
		hex: string;
		asm: string;
	};
	scriptPubKey?: {
		hex: string;
		asm: string;
		type?: string;
	};
	spent?: boolean;
	n: number;
}

export type TransactionDetail = {
	vin: EnhancedVinVout[];
	vout: EnhancedVinVout[];
	size: number;
	totalInput: string;
	totalOutput: string;
};

export type FiatRatesBySymbol = Record<string, number | undefined>;

export interface AccountBalanceHistory {
	time: number;
	txs: number;
	received: string;
	sent: string;
	sentToSelf?: string; // should always be there for blockbook >= 0.3.3
	rates: FiatRatesBySymbol;
}

export interface Transaction {
	type: "sent" | "recv" | "self" | "joint" | "contract" | "failed" | "unknown";
	txid: string;
	hex?: string;
	blockTime?: number;
	blockHeight?: number;
	blockHash?: string;
	lockTime?: number;
	amount: string;
	fee: string;
	targets: Target[];
	tokens: TokenTransfer[];
	rbf?: boolean;
	ethereumSpecific?: {
		status: number;
		nonce: number;
		gasLimit: string;
		gasUsed?: string;
		gasPrice?: string;
		maxFeePerGas?: string;
		maxPriorityFeePerGas?: string;
		data?: string;
		parsedData?: {
			methodId: string;
			name: string;
			function?: string;
			inputs?: Array<{
				name: string;
				type: string;
				value: any;
			}>;
		};
	};
	internalTransfers: InternalTransfer[];
	cardanoSpecific?: {
		subtype?: "withdrawal" | "stake_delegation" | "stake_registration" | "stake_deregistration";
		withdrawal?: string;
		deposit?: string;
	};
	solanaSpecific?: {
		status: "confirmed";
		stakeOperation?: { type: StakeType; amount: string };
	};
	details: TransactionDetail;
	vsize?: number;
	feeRate?: string;
	rippleSpecific?: {
		destinationTag?: number;
	};
	stellarSpecific?: {
		memo?: string;
		feeSource: string; // who paid the fee for the transaction
	};
	tronSpecific?: {
		fee_limit?: number;
		permission_id?: number;
		result?: {
			result: boolean;
			message?: string;
		};
		contract_address?: string;
	};
}

/* Account */

export type AnonymitySet = Record<string, number | undefined>;

export interface Address {
	address: string;
	path: string;
	transfers: number;
	balance: string;
	sent: string;
	received: string;
}

export interface AccountAddresses {
	change: Address[];
	used: Address[];
	unused: Address[];
	// NOTE: anonymitySet currently is not calculated by blockchain-link
	// format: key -> address, value -> anonymityLevel
	anonymitySet?: AnonymitySet;
}

export interface Utxo {
	txid: string;
	vout: number;
	amount: string;
	blockHeight: number;
	address: string;
	path: string;
	confirmations: number;
	coinbase?: boolean;
	cardanoSpecific?: {
		unit: string;
	};
}

export interface TokenAccount {
	publicKey: string;
	balance: string;
}

export interface ContractInfo {
	type: string;
	contract: string;
	name?: string;
	symbol?: string;
}

export interface StakingPool {
	contract: string;
	name: string;
	symbol: string;
}

export interface AddressAlias {
	type: string;
	alias: string;
}

export interface SolanaStakingAccount {
	publicKey: string;
	balance: string;
	stakeAccount: string;
	validatorVoteAccount: string;
	state: "activating" | "active" | "deactivating" | "inactive";
}

export interface TokenInfo {
	/** @deprecated: Use type instead. */
	type: string; // token type: ERC20...
	standard: string; // token standard: ERC20...
	contract: string; // token address, token unit for ADA
	balance?: string; // token balance
	name?: string; // token name
	symbol?: string; // token symbol
	decimals: number; // token decimals or 0
	accounts?: TokenAccount[]; // token accounts for solana
	policyId?: string; // Cardano policy id
	fingerprint?: string; // Cardano starting with "asset"
	multiTokenValues?: MultiTokenValue[];
	ids?: string[];
	totalReceived?: string;
	totalSent?: string;
	// transfers: number, // total transactions?
}

export interface AccountInfo {
	descriptor: string;
	balance: string;
	availableBalance: string;
	empty: boolean;
	tokens?: TokenInfo[]; // ethereum and blockfrost tokens

	addresses?: AccountAddresses; // bitcoin and blockfrost addresses
	history: {
		total: number; // total transactions (unknown in ripple)
		tokens?: number; // tokens transactions
		unconfirmed: number; // unconfirmed transactions
		transactions?: Transaction[]; // list of transactions
		txids?: string[]; // not implemented
		addrTxCount?: number; // number of confirmed address/transaction pairs, only for bitcoin-like
	};
	misc?: {
		// EVM
		nonce?: string;
		contractInfo?: ContractInfo;
		stakingPools?: StakingPool[];
		addressAliases?: { [key: string]: AddressAlias };
		// XRP
		sequence?: number;
		// Stellar
		stellarSequence?: string;
		reserve?: string;
		// blockfrost
		rewards?: string;
		// ADA
		staking?: {
			address: string;
			isActive: boolean;
			rewards: string;
			poolId: string | null;
			drep?: {
				drep_id: string;
				hex: string;
				amount: string;
				active: boolean;
				active_epoch: number | null;
				has_script: boolean;
			} | null;
		};
		// SOL
		owner?: string; // The Solana program owning the account
		rent?: number; // The rent required for the account to opened
		solStakingAccounts?: SolanaStakingAccount[]; // Solana staking accounts
		solEpoch?: number; // Solana current epoch
		// TRON
		bandwidth?: number;
		energy?: number;
		tronResource?: {
			freeNetUsed: number;
			freeNetLimit: number;
			netUsed: number;
			netLimit: number;
			energyUsed: number;
			energyLimit: number;
		};
	};
	page?: {
		// blockbook and blockfrost
		index: number;
		size: number;
		total: number;
	};
	marker?: {
		// xrpl.js
		ledger: number;
		seq: number;
	};
	stellarCursor?: string; // stellar only, cursor for pagination
}

export interface SubscriptionAccountInfo {
	descriptor: string;
	addresses?: AccountAddresses; // bitcoin addresses
	subscriptionId?: number;
	tokens?: TokenInfo[]; // solana tokens
}

export type ChannelMessage<T> = T & { id: number };

// Worker-related types
export type SupportedBlockchain = "bitcoin" | "bitcoin-cash" | "litecoin" | "dogecoin" | "ethereum" | "ripple" | "stellar" | "solana" | "cardano" | "tron" | "blockbook" | "electrum";

export interface WorkerConfig {
	type: SupportedBlockchain;
	settings: BlockchainSettings;
}
