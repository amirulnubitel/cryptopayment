import { validateSolanaAddress, createKeypairFromPrivateKey } from "../../../coinlib-hd/hd/address/solana";
import type { CoinInfo } from "../../../coinlib-hd/hd/types";
import BlockchainLink from "../../../coinlib-link";
import { Connection, PublicKey, SystemProgram, Transaction, LAMPORTS_PER_SOL } from "@solana/web3.js";

export const signTransactionSolana = async (coinInfo: CoinInfo, privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate: number | string, account: BlockchainLink): Promise<{ txid: string; hash: string }> => {
	try {
		// Validate addresses
		const fromAddressValid = validateSolanaAddress(fromAddress).isValid;
		if (!fromAddressValid) {
			throw new Error("Invalid from address");
		}

		const toAddressValid = validateSolanaAddress(toAddress).isValid;
		if (!toAddressValid) {
			throw new Error("Invalid to address");
		}

		// Create keypair from private key
		let keyPair;
		try {
			keyPair = createKeypairFromPrivateKey(privateKey);
		} catch (error) {
			throw new Error("Invalid private key format for Solana");
		}

		// Verify that the keypair public key matches the fromAddress
		if (keyPair.publicKey.toBase58() !== fromAddress) {
			throw new Error("Private key does not match from address");
		}

		// Get account info to check balance
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "basic",
		});

		if (accountInfo.empty) {
			throw new Error("Account not found or has no SOL balance");
		}

		// Convert amount to lamports (1 SOL = 1,000,000,000 lamports)
		let amountInLamports: bigint;

		if (amount.toString().toLowerCase() === "max" || amount.toString().toLowerCase() === "all") {
			// Calculate maximum sendable amount
			const totalBalance = BigInt(accountInfo.balance);
			const feeInLamports = BigInt(Math.floor((Number(feeRate) || 0.000005) * LAMPORTS_PER_SOL)); // Default 0.000005 SOL fee

			const maxSendable = totalBalance - feeInLamports;
			if (maxSendable <= 0n) {
				throw new Error(`Insufficient funds. Balance: ${Number(totalBalance) / LAMPORTS_PER_SOL} SOL, Fee: ${Number(feeInLamports) / LAMPORTS_PER_SOL} SOL`);
			}

			amountInLamports = maxSendable;
		} else {
			// Convert SOL amount to lamports
			amountInLamports = BigInt(Math.floor(Number(amount) * LAMPORTS_PER_SOL));
		}

		// Check if we have sufficient balance
		const totalBalance = BigInt(accountInfo.balance);
		const feeInLamports = BigInt(Math.floor((Number(feeRate) || 0.000005) * LAMPORTS_PER_SOL));
		const totalRequired = amountInLamports + feeInLamports;

		if (totalRequired > totalBalance) {
			throw new Error(`Insufficient funds. Required: ${Number(totalRequired) / LAMPORTS_PER_SOL} SOL, ` + `Available: ${Number(totalBalance) / LAMPORTS_PER_SOL} SOL`);
		}

		const connection = new Connection(coinInfo.blockchain_link.url[0], "confirmed");

		// Get recent blockhash
		const { blockhash } = await connection.getLatestBlockhash("confirmed");

		// Create transaction using the new constructor pattern
		const transaction = new Transaction();
		transaction.recentBlockhash = blockhash;
		transaction.feePayer = keyPair.publicKey;

		// Add transfer instruction
		const transferInstruction = SystemProgram.transfer({
			fromPubkey: new PublicKey(fromAddress),
			toPubkey: new PublicKey(toAddress),
			lamports: Number(amountInLamports),
		});

		transaction.add(transferInstruction);

		// Sign the transaction (without broadcasting)
		transaction.sign(keyPair);

		// Get transaction signature
		const signature = transaction.signature;
		if (!signature) {
			throw new Error("Failed to sign transaction");
		}

		const txid = signature.toString("base64");

		return {
			txid,
			hash: txid,
		};
	} catch (error) {
		throw new Error(`Solana transaction failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
