import { validateSolanaAddress, createKeypairFromPrivateKey } from "../../../coinlib-hd/hd/address/solana";
import BlockchainLink from "../../../coinlib-link";
import { Connection, PublicKey, Keypair, SystemProgram, Authorized, Lockup, StakeProgram, Transaction, LAMPORTS_PER_SOL } from "@solana/web3.js";

export const signTransactionSolana = async (privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate: number | string, account: BlockchainLink): Promise<{ txid: string; hash: string }> => {
	try {
		// Validate addresses
		validateSolanaAddress(fromAddress);
		validateSolanaAddress(toAddress);

		// Create keypair from private key
		const keyPair = createKeypairFromPrivateKey(privateKey);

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
		// Check if we have sufficient balance
		const amountInLamports = Number(amount);
		const feeInLamports = Number(feeRate) || Math.floor(0.000005 * LAMPORTS_PER_SOL);
		const availableBalance = Number(accountInfo.balance);

		if (amountInLamports + feeInLamports > availableBalance) {
			throw new Error(`Insufficient funds. Max you can send: ${(availableBalance - feeInLamports) / LAMPORTS_PER_SOL} SOL`);
		}

		// Get recent blockhash
		const { blockHash } = await account.getInfo();

		// Create transaction using the new constructor pattern
		const transaction = new Transaction();
		transaction.recentBlockhash = blockHash;
		transaction.feePayer = keyPair.publicKey;

		transaction.add(
			SystemProgram.transfer({
				fromPubkey: new PublicKey(fromAddress),
				toPubkey: new PublicKey(toAddress),
				lamports: amountInLamports,
			})
		);

		// Sign the transaction (without broadcasting)
		transaction.sign(keyPair);

		// Get transaction signature
		if (!transaction.signature) {
			throw new Error("Signature invalid");
		}

		return {
			txid: Buffer.from(transaction.signature).toString("hex"),
			hash: Buffer.from(transaction.serialize()).toString("hex"), // Return hash in hex format
		};
	} catch (error) {
		throw new Error(`Solana transaction failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

export const stakeTransactionSolana = async (privateKey: string, fromAddress: string, amount: number | string, account: BlockchainLink, options?: { validatorAddress?: string }): Promise<{ txid: string; hash: string }> => {
	try {
		if (!options?.validatorAddress) {
			throw new Error("Please provide validator address");
		}

		// Validate addresses
		validateSolanaAddress(fromAddress);
		validateSolanaAddress(options?.validatorAddress);

		// Create keypair from private key
		const keyPair = createKeypairFromPrivateKey(privateKey);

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
		// Check if we have sufficient balance
		const amountInLamports = Number(amount);
		const availableBalance = Number(accountInfo.balance);

		if (amountInLamports > availableBalance) {
			throw new Error(`Insufficient funds. Max you can send: ${availableBalance / LAMPORTS_PER_SOL} SOL`);
		}

		// Get recent blockhash
		const { blockHash } = await account.getInfo();

		// Generate new stake account
		const stakeAccount = Keypair.generate();

		// Convert amount to lamports (include rent exemption)
		// const rentExemption = await connection.getMinimumBalanceForRentExemption(StakeProgram.space);

		// Create stake account instruction
		const createStakeAccountIx = StakeProgram.createAccount({
			fromPubkey: keyPair.publicKey,
			stakePubkey: stakeAccount.publicKey,
			authorized: new Authorized(keyPair.publicKey, keyPair.publicKey), // staker & withdrawer authority
			lamports: amountInLamports,
			lockup: new Lockup(0, 0, keyPair.publicKey),
		});

		// Delegate stake instruction
		const delegateStakeIx = StakeProgram.delegate({
			stakePubkey: stakeAccount.publicKey,
			authorizedPubkey: keyPair.publicKey,
			votePubkey: new PublicKey(options?.validatorAddress),
		});

		// Build transaction
		const transaction = new Transaction();
		transaction.recentBlockhash = blockHash;
		transaction.feePayer = keyPair.publicKey;
		transaction.add(createStakeAccountIx, delegateStakeIx);

		// Sign with both wallet and stake account
		transaction.sign(keyPair, stakeAccount);
		// stakeAccount: stakeAccount.publicKey.toBase58(),

		return {
			txid: transaction.signatures[0].signature?.toString("hex") || "",
			hash: Buffer.from(transaction.serialize()).toString("hex"), // Return hash in hex format
		};
	} catch (error) {
		throw new Error(`Solana stake transaction failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

export type StakeStatus = "active" | "activating" | "deactivating" | "inactive" | "unknown";

export const getStakeAccountStatus = async (connection: Connection, stakeAccount: string): Promise<{ status: StakeStatus; balance: number }> => {
	try {
		const stakePubkey = new PublicKey(stakeAccount);
		const accountInfo = await connection.getParsedAccountInfo(stakePubkey);

		if (!accountInfo.value) {
			return { status: "unknown", balance: 0 };
		}

		const parsed = accountInfo.value.data as any;

		if (!parsed.parsed) {
			return { status: "unknown", balance: 0 };
		}

		const state = parsed.parsed?.info?.stake?.delegation;
		// const meta = parsed.parsed?.info?.meta;

		// Get current balance
		const balance = await connection.getBalance(stakePubkey);

		if (!state) {
			// No delegation -> either never staked or fully withdrawn
			return { status: "inactive", balance };
		}

		// Check activation state
		const activation = await connection.getStakeActivation(stakePubkey);

		return { status: activation.state as StakeStatus, balance };
	} catch (error) {
		throw new Error(`Failed to fetch stake account status: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
