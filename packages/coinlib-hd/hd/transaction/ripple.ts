import { validateRippleAddress } from "../../../coinlib-hd/hd/address/ripple";
import { Payment, Wallet, xrpToDrops, dropsToXrp } from "xrpl";
import BlockchainLink from "../../../coinlib-link";
import crypto from "crypto";
import type { Transaction } from "../../../coinlib-hd/hd/types";

/** ---------- secp256k1 (ECDH) ---------- */
const secp256k1PrivateToPublicHex = (privBuf: Buffer) => {
	const ecdh = crypto.createECDH("secp256k1");
	ecdh.setPrivateKey(privBuf);
	// XRPL uses compressed public keys for secp256k1 (33 bytes, starts with 02/03)
	const pubCompressed = ecdh.getPublicKey(null, "compressed"); // Buffer
	return pubCompressed.toString("hex");
};

export const signTransactionRipple = async (privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate: number | string, account: BlockchainLink, destinationTag?: string): Promise<Transaction> => {
	try {
		// Validate addresses
		validateRippleAddress(fromAddress);
		validateRippleAddress(toAddress);

		if (!privateKey) {
			throw new Error("Private key must be provided");
		}

		// Strip leading "00" if present
		let raw = privateKey.startsWith("00") ? privateKey.slice(2).toLowerCase() : privateKey;

		const privateKeyss = Buffer.from(raw, "hex");
		if (privateKeyss.length !== 32) {
			throw new Error("Private key must be 32 bytes");
		}

		// Create wallet from private key
		const wallet = new Wallet(secp256k1PrivateToPublicHex(privateKeyss).toUpperCase(), privateKey);

		// Verify that the wallet address matches the fromAddress
		if (wallet.address !== fromAddress) {
			throw new Error("Private key does not match from address");
		}

		// Get account info to fetch sequence number and balance
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "basic",
		});

		if (accountInfo.empty) {
			throw new Error("Account not found or has no XRP balance");
		}

		const sequence = accountInfo.misc?.sequence;
		if (typeof sequence !== "number") {
			throw new Error("Unable to get account sequence number");
		}

		// Convert amount to drops (1 XRP = 1,000,000 drops)
		const amountInDrops = amount.toString();

		// Check if we have sufficient balance
		const totalBalance = accountInfo.balance;
		const feeInDrops = Number(feeRate) ? feeRate.toString() : xrpToDrops(0.000012);

		const reserve = accountInfo.misc?.reserve || xrpToDrops(10);

		const totalRequired = Number(amountInDrops) + Number(feeInDrops);
		const availableBalance = Number(totalBalance) - Number(reserve);

		const maxSendable = availableBalance - Number(feeInDrops);

		if (totalRequired > availableBalance) {
			throw new Error(`Insufficient funds. Max you can send: ${dropsToXrp(maxSendable.toString())} XRP`);
		}

		// Create the payment transaction
		const payment: Payment = {
			TransactionType: "Payment",
			Account: fromAddress,
			Amount: amountInDrops,
			Destination: toAddress,
			Fee: feeInDrops,
			Sequence: sequence,
			...(destinationTag ? { DestinationTag: Number(destinationTag) } : {}),
		};

		// Get current ledger info for LastLedgerSequence
		const { blockHeight } = await account.getInfo();

		// Add LastLedgerSequence to prevent transaction from being stuck
		const completePreparedPayment: Payment = {
			...payment,
			LastLedgerSequence: blockHeight + 4, // Transaction expires in 4 ledgers (~12-20 seconds)
		};

		// Sign the transaction without submitting it
		const signedTransaction = wallet.sign(completePreparedPayment);

		return {
			txid: signedTransaction.hash,
			hash: signedTransaction.tx_blob, // The signed transaction blob ready for broadcast
		};
	} catch (error) {
		throw new Error(`Ripple transaction failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
