import type { ServerInfo, Transaction, AccountInfo, Utxo, Address, AccountAddresses, Target, TokenTransfer, InternalTransfer, TransactionDetail, EnhancedVinVout } from "../types";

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

// Transform Blockbook transaction to our format
export function transformTransaction(tx: any, addressesOrDescriptor?: string | AccountAddresses): Transaction {
	const addresses = typeof addressesOrDescriptor === "string" ? [addressesOrDescriptor] : addressesOrDescriptor ? [...addressesOrDescriptor.used, ...addressesOrDescriptor.unused, ...addressesOrDescriptor.change].map((a) => a.address) : [];

	// Determine transaction type
	let type: Transaction["type"] = "unknown";
	let amount = "0";
	const targets: Target[] = [];
	const tokens: TokenTransfer[] = [];
	const internalTransfers: InternalTransfer[] = [];

	// Transform VIN/VOUT
	const vin: EnhancedVinVout[] = (tx.vin || []).map((input: any) => ({
		...input,
		isAccountOwned: addresses.some((addr) => input.addresses?.includes(addr)),
	}));

	const vout: EnhancedVinVout[] = (tx.vout || []).map((output: any, index: number) => ({
		...output,
		isAccountOwned: addresses.some((addr) => output.addresses?.includes(addr)),
	}));

	// Calculate amounts and determine type
	const inputAmount = vin.filter((v) => v.isAccountOwned).reduce((sum, v) => sum + parseFloat(v.value || "0"), 0);
	const outputAmount = vout.filter((v) => v.isAccountOwned).reduce((sum, v) => sum + parseFloat(v.value || "0"), 0);

	if (inputAmount > 0 && outputAmount > 0) {
		type = "self";
		amount = Math.abs(inputAmount - outputAmount).toString();
	} else if (inputAmount > 0) {
		type = "sent";
		amount = inputAmount.toString();
	} else if (outputAmount > 0) {
		type = "recv";
		amount = outputAmount.toString();
	}

	// Transform targets
	vout.forEach((output, index) => {
		targets.push({
			n: index,
			addresses: output.addresses,
			isAddress: Boolean(output.addresses?.length),
			amount: output.value,
			coinbase: output.coinbase,
			isAccountTarget: output.isAccountOwned,
		});
	});

	// Transform token transfers
	if (tx.tokenTransfers) {
		tx.tokenTransfers.forEach((transfer: any) => {
			tokens.push({
				type: transfer.type || "unknown",
				standard: transfer.standard,
				amount: transfer.value || transfer.amount || "0",
				contract: transfer.token || transfer.contract || "",
				name: transfer.name,
				symbol: transfer.symbol,
				decimals: transfer.decimals || 0,
				from: transfer.from,
				to: transfer.to,
			});
		});
	}

	// Transform internal transfers
	if (tx.internalTransfers) {
		tx.internalTransfers.forEach((transfer: any) => {
			internalTransfers.push({
				type: transfer.type || "unknown",
				amount: transfer.value || transfer.amount || "0",
				from: transfer.from || "",
				to: transfer.to || "",
			});
		});
	}

	const details: TransactionDetail = {
		vin,
		vout,
		size: tx.size || 0,
		totalInput: tx.value || "0",
		totalOutput: tx.value || "0",
	};

	return {
		type,
		txid: tx.txid || tx.hash,
		hex: tx.hex,
		blockTime: tx.blockTime,
		blockHeight: tx.blockHeight,
		blockHash: tx.blockHash,
		lockTime: tx.lockTime,
		amount,
		fee: tx.fees || tx.fee || "0",
		targets,
		tokens,
		rbf: tx.rbf,
		ethereumSpecific: tx.ethereumSpecific,
		internalTransfers,
		cardanoSpecific: tx.cardanoSpecific,
		solanaSpecific: tx.solanaSpecific,
		details,
		vsize: tx.vsize,
		feeRate: tx.feeRate,
		rippleSpecific: tx.rippleSpecific,
		stellarSpecific: tx.stellarSpecific,
	};
}

// Transform Blockbook AccountInfo to our format
export function transformAccountInfo(info: any): AccountInfo {
	const addresses: AccountAddresses = {
		change: (info.addresses?.change || []).map(transformAddress),
		used: (info.addresses?.used || []).map(transformAddress),
		unused: (info.addresses?.unused || []).map(transformAddress),
	};

	return {
		descriptor: info.descriptor || info.address || "",
		balance: info.balance || "0",
		availableBalance: info.availableBalance || info.balance || "0",
		empty: !info.txs || info.txs === 0,
		tokens: info.tokens?.map(transformTokenInfo),
		addresses: info.addresses ? addresses : undefined,
		history: {
			total: info.txs || 0,
			tokens: info.tokenTxs,
			unconfirmed: info.unconfirmedTxs || 0,
			transactions: info.transactions?.map((tx: any) => transformTransaction(tx, addresses)),
			txids: info.txids,
			addrTxCount: info.addrTxCount,
		},
		misc: {
			nonce: info.nonce,
			sequence: info.sequence,
			stellarSequence: info.stellarSequence,
			reserve: info.reserve,
			rewards: info.rewards,
			staking: info.staking,
			owner: info.owner,
			rent: info.rent,
		},
		page: info.page
			? {
					index: info.page.index || 0,
					size: info.page.size || 0,
					total: info.page.total || 0,
			  }
			: undefined,
		marker: info.marker,
		stellarCursor: info.stellarCursor,
	};
}

// Transform Blockbook Address to our format
function transformAddress(addr: any): Address {
	return {
		address: addr.address || "",
		path: addr.path || "",
		transfers: addr.transfers || 0,
		balance: addr.balance || "0",
		sent: addr.sent || "0",
		received: addr.received || "0",
	};
}

// Transform Blockbook TokenInfo to our format
function transformTokenInfo(token: any): any {
	return {
		type: token.type || "ERC20",
		standard: token.standard || token.type || "ERC20",
		contract: token.contract || token.address || "",
		balance: token.balance,
		name: token.name,
		symbol: token.symbol,
		decimals: token.decimals || 0,
		accounts: token.accounts,
		policyId: token.policyId,
		fingerprint: token.fingerprint,
		totalReceived: token.totalReceived,
		totalSent: token.totalSent,
	};
}

// Transform Blockbook UTXO to our format
export function transformAccountUtxo(utxos: any[]): Utxo[] {
	return utxos.map((utxo) => ({
		txid: utxo.txid || "",
		vout: utxo.vout || 0,
		amount: utxo.value || utxo.amount || "0",
		blockHeight: utxo.height || utxo.blockHeight || 0,
		address: utxo.address || "",
		path: utxo.path || "",
		confirmations: utxo.confirmations || 0,
		coinbase: utxo.coinbase,
		cardanoSpecific: utxo.cardanoSpecific,
	}));
}
