import { validateStellarAddress } from "../../../coinlib-hd/hd/address/stellar";
import type { CoinInfo } from "../../../coinlib-hd/hd/types";
import BlockchainLink from "../../../coinlib-link";
import { Keypair, Account, TransactionBuilder, Operation, Asset, Networks } from "@stellar/stellar-sdk";
import { BigNumber } from "../../../coinlib-utils/bigNumber";

const toStroops = (value: string, decimals: number): BigNumber => {
	const multiplier = new BigNumber(10).pow(decimals);
	return new BigNumber(value).times(multiplier);
};

const fromStroops = (stroops: string, decimals: number): string => {
	const divisor = new BigNumber(10).pow(decimals);
	return new BigNumber(stroops).div(divisor).toString();
};

export const signTransactionStellar = async (coinInfo: CoinInfo, privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate: number | string, account: BlockchainLink): Promise<{ txid: string; hash: string }> => {
	try {
		// Validate addresses
		const fromAddressValid = validateStellarAddress(fromAddress).isValid;
		if (!fromAddressValid) {
			throw new Error("Invalid from address");
		}

		const toAddressValid = validateStellarAddress(toAddress).isValid;
		if (!toAddressValid) {
			throw new Error("Invalid to address");
		}

		// Create keypair from private key (seed)
		let sourceKeypair: Keypair;
		try {
			sourceKeypair = Keypair.fromSecret(privateKey);
		} catch (error) {
			throw new Error("Invalid private key format for Stellar");
		}

		// Verify that the keypair public key matches the fromAddress
		if (sourceKeypair.publicKey() !== fromAddress) {
			throw new Error("Private key does not match from address");
		}

		// Get account info to fetch sequence number, balance, and check if destination exists
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "basic",
		});

		if (accountInfo.empty) {
			throw new Error("Source account not found or has no XLM balance");
		}

		const sequence = accountInfo.misc?.stellarSequence;
		if (typeof sequence !== "string") {
			throw new Error("Unable to get account sequence number");
		}

		// Check if destination account exists
		let destinationExists = true;
		try {
			const destAccountInfo = await account.getAccountInfo({
				descriptor: toAddress,
				details: "basic",
			});
			destinationExists = !destAccountInfo.empty;
		} catch (error) {
			// If we can't get destination account info, assume it doesn't exist
			destinationExists = false;
		}

		// Calculate amount in stroops
		let amountInStroops: string;

		if (amount.toString().toLowerCase() === "max" || amount.toString().toLowerCase() === "all") {
			// Calculate maximum sendable amount
			const totalBalance = new BigNumber(accountInfo.balance);
			const reserve = new BigNumber(accountInfo.misc?.reserve || "10000000"); // Default 1 XLM reserve
			const feeInStroops = new BigNumber(feeRate.toString()).times(new BigNumber(10).pow(coinInfo.decimals));

			// For new accounts, we need to leave at least 1 XLM as starting balance
			const minimumForNewAccount = destinationExists ? new BigNumber(0) : new BigNumber("10000000"); // 1 XLM in stroops

			const maxSendable = totalBalance.minus(reserve).minus(feeInStroops).minus(minimumForNewAccount);
			if (maxSendable.lte(0)) {
				throw new Error(
					`Insufficient funds. Balance: ${fromStroops(accountInfo.balance, coinInfo.decimals)} XLM, ` +
						`Reserve: ${fromStroops(reserve.toString(), coinInfo.decimals)} XLM, ` +
						`Fee: ${fromStroops(feeInStroops.toString(), coinInfo.decimals)} XLM` +
						(minimumForNewAccount.gt(0) ? `, New account minimum: ${fromStroops(minimumForNewAccount.toString(), coinInfo.decimals)} XLM` : "")
				);
			}

			amountInStroops = maxSendable.toString();
		} else {
			// Convert XLM amount to stroops
			amountInStroops = toStroops(amount.toString(), coinInfo.decimals).toString();
		}

		// Check if we have sufficient balance
		const totalBalance = new BigNumber(accountInfo.balance);
		const amountToSend = new BigNumber(amountInStroops);
		const feeInStroops = new BigNumber(feeRate.toString()).times(new BigNumber(10).pow(coinInfo.decimals));
		const reserve = new BigNumber(accountInfo.misc?.reserve || "10000000");

		// For new accounts, minimum starting balance is 1 XLM
		const minimumForNewAccount = destinationExists ? new BigNumber(0) : new BigNumber("10000000");
		const totalRequired = amountToSend.plus(feeInStroops).plus(minimumForNewAccount);
		const availableBalance = totalBalance.minus(reserve);

		if (totalRequired.gt(availableBalance)) {
			throw new Error(
				`Insufficient funds. Required: ${fromStroops(totalRequired.toString(), coinInfo.decimals)} XLM, ` +
					`Available: ${fromStroops(availableBalance.toString(), coinInfo.decimals)} XLM ` +
					`(excluding ${fromStroops(reserve.toString(), coinInfo.decimals)} XLM reserve)` +
					(minimumForNewAccount.gt(0) ? `. Note: Creating new accounts requires minimum 1 XLM starting balance.` : "")
			);
		}

		// Determine network
		const networkPassphrase = coinInfo.isTestnet ? Networks.TESTNET : Networks.PUBLIC;

		// Create source account object
		const sourceAccount = new Account(fromAddress, sequence);

		// Create transaction builder
		const transactionBuilder = new TransactionBuilder(sourceAccount, {
			fee: feeInStroops.toString(),
			networkPassphrase,
		});

		// Set timeout for the transaction (valid for 5 minutes)
		transactionBuilder.setTimebounds(0, Math.floor(Date.now() / 1000) + 300);

		// Add operation based on destination account status
		if (destinationExists) {
			// Destination exists, use payment operation
			transactionBuilder.addOperation(
				Operation.payment({
					destination: toAddress,
					amount: fromStroops(amountInStroops, coinInfo.decimals),
					asset: Asset.native(),
				})
			);
		} else {
			// Destination doesn't exist, use create account operation
			// For createAccount, the amount is the starting balance
			transactionBuilder.addOperation(
				Operation.createAccount({
					destination: toAddress,
					startingBalance: fromStroops(amountInStroops, coinInfo.decimals), // Convert to XLM string
				})
			);
		}

		// Build the transaction
		const transaction = transactionBuilder.build();

		// Sign the transaction
		transaction.sign(sourceKeypair);

		// Get transaction hash and XDR
		const txid = transaction.hash().toString("hex");
		const signedXdr = transaction.toXDR();

		return {
			txid,
			hash: signedXdr, // Return the signed transaction XDR for broadcasting
		};
	} catch (error) {
		throw new Error(`Stellar transaction failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
