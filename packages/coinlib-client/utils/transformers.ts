import type { ServerInfo, Transaction, BlockbookUtxo, BlockbookTransaction, BlockbookAccountInfo, AccountInfo, Utxo, Address, AccountAddresses, Target, TokenTransfer, InternalTransfer, TransactionDetail, EnhancedVinVout } from "../types";

// Transform Blockbook ServerInfo to our format
export function transformServerInfo(info: any): Omit<ServerInfo, "url"> {
	return {
		name: info.name || "Unknown",
		shortcut: info.shortcut || info.coin || "UNKNOWN",
		testnet: info.testnet || false,
		version: info.version || "0.0.0",
		decimals: info.decimals || 8,
		blockHeight: info.bestHeight || info.blockHeight || 0,
		blockHash: info.bestHash || info.blockHash || "",
		consensusBranchId: info.consensusBranchId,
		network: info.network || info.shortcut || "unknown",
	};
}

/**
 * Transform Blockbook transaction to standardized format
 */
export function transformTransaction(tx: BlockbookTransaction, addresses?: string | string[]): Transaction {
	const addressList = Array.isArray(addresses) ? addresses : addresses ? [addresses] : [];

	// Calculate transaction type based on inputs/outputs and known addresses
	const type = getTransactionType(tx, addressList);

	// Calculate amounts
	const { amount, fee } = calculateTransactionAmounts(tx, addressList, type);

	return {
		type,
		txid: tx.txid,
		hex: tx.hex,
		blockTime: tx.blockTime,
		blockHeight: tx.blockHeight || 0,
		blockHash: tx.blockHash,
		lockTime: tx.lockTime,
		amount,
		fee: tx.fees || "0",
		targets: transformTargets(tx.vout, addressList),
		tokens:
			tx.tokenTransfers?.map((transfer) => ({
				type: transfer.type as any,
				amount: transfer.value || "0",
				contract: transfer.contract || "",
				name: transfer.name || "",
				symbol: transfer.symbol || "",
				decimals: transfer.decimals || 0,
				from: transfer.from || "",
				to: transfer.to || "",
			})) || [],
		internalTransfers:
			tx.internalTransfers?.map((transfer) => ({
				type: transfer.type as any,
				amount: transfer.value || "0",
				from: transfer.from || "",
				to: transfer.to || "",
			})) || [],
		details: {
			vin: tx.vin.map((vin) => ({
				...vin,
				isAccountOwned: isAddressOwned(vin.addresses?.[0], addressList),
			})),
			vout: tx.vout.map((vout) => ({
				...vout,
				isAccountOwned: isAddressOwned(vout.addresses?.[0], addressList),
			})),
			size: tx.size || 0,
			totalInput: tx.valueIn || "0",
			totalOutput: tx.value || "0",
		},
		ethereumSpecific: tx.ethereumSpecific
			? {
					status: tx.ethereumSpecific.status || 0,
					nonce: tx.ethereumSpecific.nonce || 0,
					gasLimit: (tx.ethereumSpecific.gasLimit || 0).toString(),
					gasUsed: (tx.ethereumSpecific.gasUsed || 0).toString(),
					gasPrice: tx.ethereumSpecific.gasPrice || "0",
					data: tx.ethereumSpecific.data || "0x",
			  }
			: undefined,
		vsize: tx.vsize,
		feeRate: tx.fees && tx.size ? (parseInt(tx.fees) / tx.size).toString() : undefined,
	};
}

/**
 * Transform Blockbook account info to standardized format
 */
export function transformAccountInfo(info: BlockbookAccountInfo, addresses?: string | string[]): AccountInfo {
	const addressList = Array.isArray(addresses) ? addresses : addresses ? [addresses] : [];
	const accountAddresses: AccountAddresses = {
		used: addressList.map((addr) => ({
			address: addr,
			path: "",
			transfers: 0,
			balance: "0",
			sent: "0",
			received: "0",
		})),
		unused: [],
		change: [],
	};

	return {
		descriptor: info.address || (Array.isArray(addresses) ? addresses[0] : addresses) || "",
		balance: info.balance || "0",
		availableBalance: info.balance || "0",
		empty: !info.balance || info.balance === "0",
		history: {
			total: info.txs || 0,
			unconfirmed: info.unconfirmedTxs || 0,
			transactions: info.transactions?.map((tx) => transformTransaction(tx, addressList)) || [],
		},
		tokens:
			info.tokens?.map((token) => ({
				type: token.type as "ERC20" | "ERC721" | "ERC1155",
				standard: token.type,
				contract: token.contract || "",
				balance: token.balance || "0",
				name: token.name || "",
				symbol: token.symbol || "",
				decimals: token.decimals || 0,
			})) || [],
		addresses: {
			change: [],
			used: addressList.map((addr) => ({
				address: addr,
				path: "",
				transfers: 0,
				balance: "0",
				sent: "0",
				received: "0",
			})),
			unused: [],
		},
		page: info.page
			? {
					index: info.page,
					size: info.itemsOnPage || 0,
					total: info.totalPages || 0,
			  }
			: undefined,
	};
}

/**
 * Transform Blockbook UTXOs to standardized format
 */
export function transformAccountUtxo(utxos: BlockbookUtxo[]): Utxo[] {
	return utxos.map((utxo) => ({
		txid: utxo.txid,
		vout: utxo.vout,
		amount: utxo.value,
		blockHeight: utxo.height || 0,
		address: utxo.address || "",
		path: utxo.path || "",
		confirmations: utxo.confirmations || 0,
		coinbase: utxo.coinbase || false,
	}));
}

/**
 * Determine transaction type based on inputs and outputs
 */
function getTransactionType(tx: BlockbookTransaction, addresses: string[]): "sent" | "recv" | "self" | "unknown" {
	if (!addresses.length) return "unknown";

	const inputAddresses = tx.vin.flatMap((vin) => vin.addresses || []);
	const outputAddresses = tx.vout.flatMap((vout) => vout.addresses || []);

	const hasOwnInputs = inputAddresses.some((addr) => addresses.includes(addr));
	const hasOwnOutputs = outputAddresses.some((addr) => addresses.includes(addr));

	if (hasOwnInputs && hasOwnOutputs) {
		// Check if all inputs and outputs are owned (self transaction)
		const allInputsOwned = inputAddresses.every((addr) => addresses.includes(addr));
		const allOutputsOwned = outputAddresses.every((addr) => addresses.includes(addr));

		if (allInputsOwned && allOutputsOwned) {
			return "self";
		}
		return "sent"; // Mixed - treat as sent
	} else if (hasOwnInputs) {
		return "sent";
	} else if (hasOwnOutputs) {
		return "recv";
	}

	return "unknown";
}

/**
 * Calculate transaction amounts based on type and owned addresses
 */
function calculateTransactionAmounts(tx: BlockbookTransaction, addresses: string[], type: "sent" | "recv" | "self" | "unknown"): { amount: string; fee: string } {
	if (!addresses.length) {
		return { amount: tx.value || "0", fee: tx.fees || "0" };
	}

	let amount = "0";
	const fee = tx.fees || "0";

	if (type === "recv") {
		// Sum all outputs to owned addresses
		amount = tx.vout.filter((vout) => vout.addresses?.some((addr: string) => addresses.includes(addr))).reduce((sum, vout) => (BigInt(sum) + BigInt(vout.value || "0")).toString(), "0");
	} else if (type === "sent") {
		// Sum all outputs to non-owned addresses
		amount = tx.vout.filter((vout) => !vout.addresses?.some((addr: string) => addresses.includes(addr))).reduce((sum, vout) => (BigInt(sum) + BigInt(vout.value || "0")).toString(), "0");
	} else if (type === "self") {
		// For self transactions, amount is typically the fee
		amount = fee;
	} else {
		amount = tx.value || "0";
	}

	return { amount, fee };
}

/**
 * Transform targets from transaction outputs
 */
function transformTargets(vouts: any[], addresses: string[]) {
	return vouts.map((vout, index) => ({
		n: index,
		addresses: vout.addresses || [],
		isAddress: !!vout.addresses?.length,
		amount: vout.value || "0",
		isAccountTarget: vout.addresses?.some((addr: string) => addresses.includes(addr)) || false,
	}));
}

/**
 * Check if an address is owned by the account
 */
function isAddressOwned(address: string | undefined, addresses: string[]): boolean {
	return !!address && addresses.includes(address);
}
