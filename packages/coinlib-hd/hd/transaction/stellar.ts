import { validateStellarAddress } from "../../../coinlib-hd/hd/address/stellar";
import type { CoinInfo } from "../../../coinlib-hd/hd/types";
import BlockchainLink from "../../../coinlib-link";
import { Keypair, Account, Memo, TransactionBuilder, Operation, Asset, Networks } from "@stellar/stellar-sdk";
import { BigNumber } from "../../../coinlib-utils/bigNumber";

const toStroops = (value: number | string, coinInfo: CoinInfo): BigNumber => {
	const multiplier = BigNumber(10).pow(coinInfo.decimals);
	return BigNumber(value.toString()).times(multiplier).integerValue(BigNumber.ROUND_FLOOR);
};

const fromStroops = (stroops: string, coinInfo: CoinInfo): string => {
	const divisor = new BigNumber(10).pow(coinInfo.decimals);
	return new BigNumber(stroops).div(divisor).toString();
};

export const signTransactionStellar = async (coinInfo: CoinInfo, privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate: number | string, account: BlockchainLink, destinationTag?: string): Promise<{ txid: string; hash: string }> => {
	try {
		// Validate addresses
		validateStellarAddress(fromAddress);
		validateStellarAddress(toAddress);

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

		// Check destination existence
		let destinationExists = true;
		try {
			const destInfo = await account.getAccountInfo({ descriptor: toAddress, details: "basic" });
			destinationExists = !destInfo.empty;
		} catch {
			destinationExists = false;
		}

		// Calculate amount in stroops
		const amountInStroops = fromStroops(toStroops(amount, coinInfo).toString(), coinInfo);

		// Check if we have sufficient balance
		const totalBalance = accountInfo.balance;
		const amountToSend = amountInStroops;
		const feeInStroops = toStroops(Number(feeRate) || 0.00001, coinInfo).toString();

		const reserve = accountInfo.misc?.reserve || toStroops(1, coinInfo).toString();

		// For new accounts, minimum starting balance is 1 XLM
		const totalRequired = Number(amountToSend) + Number(feeInStroops);
		const availableBalance = Number(totalBalance) - Number(reserve);
		const maxSendable = availableBalance - Number(feeInStroops);

		if (totalRequired > availableBalance) {
			throw new Error(`Insufficient funds. Max you can send: ${fromStroops(maxSendable.toString(), coinInfo)} XLM`);
		}

		// Determine network
		const networkPassphrase = coinInfo.isTestnet ? Networks.TESTNET : Networks.PUBLIC;

		// --- Create transaction ---
		const sourceAccount = new Account(fromAddress, sequence);
		const txBuilder = new TransactionBuilder(sourceAccount, {
			fee: feeInStroops.toString(),
			networkPassphrase,
		}).setTimeout(Math.floor(Date.now() / 1000) + 300); // valid for 5 minutes

		// add if have destination tag
		if (destinationTag) {
			txBuilder.addMemo(Memo.text(destinationTag));
		}

		// Add operation based on destination account status
		if (destinationExists) {
			// Destination exists, use payment operation
			txBuilder.addOperation(
				Operation.payment({
					destination: toAddress,
					amount: fromStroops(amountInStroops, coinInfo),
					asset: Asset.native(),
				})
			);
		} else {
			// Destination doesn't exist, use create account operation
			// For createAccount, the amount is the starting balance
			txBuilder.addOperation(
				Operation.createAccount({
					destination: toAddress,
					startingBalance: fromStroops(amountInStroops, coinInfo), // Convert to XLM string
				})
			);
		}

		// Build the transaction
		const transaction = txBuilder.build();

		// Sign the transaction
		transaction.sign(sourceKeypair);

		// Get transaction hash and XDR
		const txid = transaction.hash().toString("hex");
		const signedXdr = transaction.toXDR();

		// Convert to Buffer
		const xdrBuffer = Buffer.from(signedXdr, "base64");

		// Convert Buffer to hex string
		const xdrHex = xdrBuffer.toString("hex");

		return {
			txid,
			hash: xdrHex, // Return the signed transaction XDR for broadcasting
		};
	} catch (error) {
		throw new Error(`Stellar transaction failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
