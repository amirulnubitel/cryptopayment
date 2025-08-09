import { bip32, payments, composeTx, Transaction } from "../../../coinlib-utxo-lib";
import type { BIP32Interface, Network } from "../../../coinlib-utxo-lib";
import { AccountInfoParams, Utxo } from "../../../coinlib-link-types";
import type { ComposeInput, ComposeOutput, ComposeResult, ComposeOutputPayment, ComposeChangeAddress, TransactionInputOutputSortingStrategy } from "../../../coinlib-utxo-lib/types";
import type { CoinShortcut, AddressType, CoinInfo, NetworkType } from "../../hd/types";
import * as wif from "wif";
import { HDWallet } from "../../hd";
import { getBitcoinNetwork } from "../../hd/address/bitcoin";

/**
 * Compose a transaction for Bitcoin family coins
 * @param coin - Coin shortcut
 * @param network - Network type ('mainnet' or 'testnet')
 * @param privateKey - Private key in WIF format
 * @param fromAddress - Sender address
 * @param toAddress - Recipient address
 * @param amount - Amount to send in satoshis
 * @param feeRate - Fee rate in sats/byte (optional, defaults to 10)
 * @param utxos - Array of UTXOs to spend
 * @param changeAddress - Change address (optional, defaults to fromAddress)
 * @returns Transaction composition result with inputs, outputs, and metadata
 */
export const signTransactionBitcoinFamily = async (
	coin: CoinShortcut,
	network: NetworkType,
	privateKey: string,
	fromAddress: string,
	toAddress: string,
	amount: number,
	feeRate: number = 10,
	utxos: Utxo[],
	changeAddress?: string
): Promise<{
	success: boolean;
	composition?: {
		inputs: ComposeInput[];
		outputs: Array<{ type: string; address?: string; amount: string }>;
		fee: string;
		totalSpent: string;
		feePerByte: string;
		bytes: number;
	};
	signingData?: {
		keyPair: BIP32Interface;
		network: Network;
		addressType: string;
	};
	error?: string;
}> => {
	try {
		const wallet = new HDWallet();
		const coinInfo = wallet.getCoinInfo(coin, { network });
		const bitcoinNetwork = getBitcoinNetwork(coinInfo);

		// Decode WIF to get private key and create key pair
		const decodedWif = wif.decode(privateKey, bitcoinNetwork.wif);
		const keyPair = bip32.fromPrivateKey(Buffer.from(decodedWif.privateKey), Buffer.alloc(32), bitcoinNetwork);

		// Validate inputs
		if (!utxos || utxos.length === 0) {
			throw new Error("UTXOs are required for transaction composition");
		}

		if (amount <= 0) {
			throw new Error("Amount must be greater than 0");
		}

		// Prepare inputs for composeTx
		const inputs: ComposeInput[] = utxos.map((utxo) => ({
			txid: utxo.txid,
			vout: utxo.vout,
			amount: utxo.amount,
			confirmations: utxo.confirmations || 1,
			coinbase: utxo.coinbase || false,
			own: true,
		}));

		// Prepare outputs
		const outputs: ComposeOutput[] = [
			{
				type: "payment",
				address: toAddress,
				amount: amount.toString(),
			} as ComposeOutputPayment,
		];

		// Prepare change address
		const change: ComposeChangeAddress = {
			address: changeAddress || fromAddress,
		};

		// Compose the transaction
		const composeRequest = {
			utxos: inputs,
			outputs,
			feeRate: feeRate.toString(),
			network: bitcoinNetwork,
			changeAddress: change,
			dustThreshold: 546, // Standard dust threshold
			sortingStrategy: "bip69" as TransactionInputOutputSortingStrategy,
		};

		const composedResult: ComposeResult<ComposeInput, ComposeOutput, ComposeChangeAddress> = composeTx(composeRequest);

		if ("error" in composedResult) {
			throw new Error(`Transaction composition failed: ${composedResult.error}`);
		}

		if (composedResult.type !== "final") {
			return {
				success: false,
				error: "Unable to compose final transaction - insufficient funds or invalid parameters",
			};
		}

		// Determine address type from the sender address
		const addressType = getScriptTypeFromAddress(fromAddress, coinInfo);

		return {
			success: true,
			composition: {
				inputs: composedResult.inputs,
				outputs: composedResult.outputs.map((output) => ({
					type: output.type || "payment",
					address: "address" in output ? output.address : undefined,
					amount: output.amount || "0",
				})),
				fee: composedResult.fee,
				totalSpent: composedResult.totalSpent,
				feePerByte: composedResult.feePerByte,
				bytes: composedResult.bytes,
			},
			signingData: {
				keyPair,
				network: bitcoinNetwork,
				addressType: addressType as string,
			},
		};
	} catch (error) {
		return {
			success: false,
			error: `Transaction composition failed: ${error instanceof Error ? error.message : String(error)}`,
		};
	}
};

/**
 * Create a raw transaction hex (for external signing)
 * This creates an unsigned transaction that can be signed with external tools
 */
export const createRawTransaction = (inputs: Array<{ txid: string; vout: number }>, outputs: Array<{ address: string; amount: string }>, network: Network, coinInfo: CoinInfo): string => {
	try {
		// Create a basic transaction structure
		const tx = new Transaction({ network });

		// Add inputs (unsigned)
		inputs.forEach((input) => {
			tx.ins.push({
				hash: Buffer.from(input.txid, "hex").reverse(), // Reverse for little-endian
				index: input.vout,
				script: Buffer.alloc(0), // Empty script for unsigned transaction
				sequence: 0xffffffff,
				witness: [],
			});
		});

		// Add outputs
		outputs.forEach((output) => {
			const amount = parseInt(output.amount);
			const script = createOutputScript(output.address, network, getScriptTypeFromAddress(output.address, coinInfo));

			tx.outs.push({
				value: amount.toString(),
				script,
			});
		});

		return tx.toHex();
	} catch (error) {
		throw new Error(`Failed to create raw transaction: ${error instanceof Error ? error.message : String(error)}`);
	}
};

/**
 * Create output script for an address
 */
export const createOutputScript = (address: string, network: Network, addressType: AddressType): Buffer => {
	try {
		// Try to determine address type and create appropriate script
		if (addressType === "p2pkh" || address.startsWith("1") || address.startsWith("m") || address.startsWith("n")) {
			// P2PKH address
			const payment = payments.p2pkh({ address, network });
			return payment.output!;
		} else if (address.startsWith("3") || address.startsWith("2")) {
			// P2SH address
			const payment = payments.p2sh({ address, network });
			return payment.output!;
		} else if (address.startsWith("bc1q") || address.startsWith("tb1q")) {
			// P2WPKH address
			const payment = payments.p2wpkh({ address, network });
			return payment.output!;
		} else if (address.startsWith("bc1p") || address.startsWith("tb1p")) {
			// P2TR address
			const payment = payments.p2tr({ address, network });
			return payment.output!;
		} else {
			// Fallback to P2PKH
			const payment = payments.p2pkh({ address, network });
			return payment.output!;
		}
	} catch (error) {
		throw new Error(`Failed to create output script for address ${address}: ${error instanceof Error ? error.message : String(error)}`);
	}
};

/**
 * Determine script type from address format
 */
export const getScriptTypeFromAddress = (address: string, coinInfo: CoinInfo): AddressType => {
	// BCH cashAddr format
	if (coinInfo.cashAddrPrefix && address.toLowerCase().startsWith(`${coinInfo.cashAddrPrefix}:`)) {
		return "p2pkh"; // could be p2sh but BCH P2SH is rare
	}

	// Bech32 native segwit
	if (coinInfo.bech32Prefix && address.toLowerCase().startsWith(`${coinInfo.bech32Prefix}1q`)) {
		return "p2wpkh";
	}
	if (coinInfo.bech32Prefix && address.toLowerCase().startsWith(`${coinInfo.bech32Prefix}1p`)) {
		return "p2tr";
	}

	// Base58 legacy
	if (/^[123mn]/.test(address)) {
		if (address.startsWith("1") || address.startsWith("m") || address.startsWith("n")) {
			return "p2pkh";
		}
		if (address.startsWith("3") || address.startsWith("2")) {
			return "p2sh";
		}
	}

	// Default
	return "p2pkh";
};

/**
 * Create a key pair from WIF private key
 */
export const createKeyPairFromWIF = (privateKeyWIF: string, network: Network): BIP32Interface => {
	const decoded = wif.decode(privateKeyWIF, network.wif);
	return bip32.fromPrivateKey(Buffer.from(decoded.privateKey), Buffer.alloc(32), network);
};

/**
 * Estimate transaction fee
 */
export const estimateTransactionFee = (coin: CoinShortcut, network: NetworkType, inputs: number, outputs: number, feeRate: number = 10, addressType: AddressType = "p2pkh"): number => {
	// Estimate transaction size based on input/output types
	let txSize = 10; // Base transaction overhead

	// Input sizes (approximate)
	switch (addressType) {
		case "p2pkh":
			txSize += inputs * 148; // Legacy input size
			break;
		case "p2sh":
			txSize += inputs * 91; // P2SH-P2WPKH input size
			break;
		case "p2wpkh":
			txSize += inputs * 68; // Native SegWit input size
			break;
		case "p2tr":
			txSize += inputs * 57; // Taproot input size
			break;
		default:
			txSize += inputs * 148;
	}

	// Output sizes (approximate)
	txSize += outputs * 34; // Standard output size

	// Calculate fee
	return Math.ceil(txSize * feeRate);
};

/**
 * Get UTXO value in satoshis
 */
export const getUtxoValue = (utxos: Array<{ amount: string }>): number => {
	return utxos.reduce((total, utxo) => total + parseInt(utxo.amount), 0);
};

/**
 * Validate transaction parameters
 */
export const validateTransactionParams = (fromAddress: string, toAddress: string, amount: number, utxos: Array<{ amount: string }>, feeRate: number): { valid: boolean; error?: string } => {
	if (!fromAddress || !toAddress) {
		return { valid: false, error: "From and to addresses are required" };
	}

	if (amount <= 0) {
		return { valid: false, error: "Amount must be greater than 0" };
	}

	if (feeRate <= 0) {
		return { valid: false, error: "Fee rate must be greater than 0" };
	}

	const totalUtxoValue = getUtxoValue(utxos);
	if (totalUtxoValue <= amount) {
		return { valid: false, error: "Insufficient UTXO value to cover amount and fees" };
	}

	return { valid: true };
};
