import { validateRippleAddress } from "../../../coinlib-hd/hd/address/ripple";
import type { CoinInfo } from "../../../coinlib-hd/hd/types";
import { Client, Payment, Wallet, xrpToDrops, dropsToXrp } from "xrpl";
import BlockchainLink from "../../../coinlib-link";

export const signTransactionRipple = async (coinInfo: CoinInfo, privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate: number | string, account: BlockchainLink): Promise<{ txid: string; hash: string }> => {
	try {
		// Validate addresses
		const fromAddressValid = validateRippleAddress(fromAddress).isValid;
		if (!fromAddressValid) {
			throw new Error("Invalid from address");
		}

		const toAddressValid = validateRippleAddress(toAddress).isValid;
		if (!toAddressValid) {
			throw new Error("Invalid to address");
		}

		// Create wallet from private key
		const wallet = Wallet.fromSeed(privateKey);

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
		let amountInDrops: string;

		if (amount.toString().toLowerCase() === "max" || amount.toString().toLowerCase() === "all") {
			// Calculate maximum sendable amount
			const totalBalance = BigInt(accountInfo.balance);
			const reserve = BigInt(accountInfo.misc?.reserve || "10000000"); // 10 XRP default reserve
			const feeInDrops = BigInt(xrpToDrops(Number(feeRate) || 0.000012)); // Default 0.000012 XRP fee

			const maxSendable = totalBalance - reserve - feeInDrops;
			if (maxSendable <= 0n) {
				throw new Error(`Insufficient funds. Balance: ${dropsToXrp(accountInfo.balance)} XRP, Reserve: ${dropsToXrp(reserve.toString())} XRP`);
			}

			amountInDrops = maxSendable.toString();
		} else {
			// Convert XRP amount to drops
			amountInDrops = xrpToDrops(Number(amount));
		}

		// Check if we have sufficient balance
		const totalBalance = BigInt(accountInfo.balance);
		const amountToSend = BigInt(amountInDrops);
		const feeInDrops = BigInt(xrpToDrops(Number(feeRate) || 0.000012));
		const reserve = BigInt(accountInfo.misc?.reserve || "10000000");

		const totalRequired = amountToSend + feeInDrops;
		const availableBalance = totalBalance - reserve;

		if (totalRequired > availableBalance) {
			throw new Error(`Insufficient funds. Required: ${dropsToXrp(totalRequired.toString())} XRP, ` + `Available: ${dropsToXrp(availableBalance.toString())} XRP (excluding ${dropsToXrp(reserve.toString())} XRP reserve)`);
		}

		// Create the payment transaction
		const payment: Payment = {
			TransactionType: "Payment",
			Account: fromAddress,
			Amount: amountInDrops,
			Destination: toAddress,
			Fee: feeInDrops.toString(),
			Sequence: sequence,
		};

		// Get network info to determine if testnet
		const networkInfo = await account.getInfo();
		const isTestnet = coinInfo.isTestnet || networkInfo.testnet;

		// Connect to appropriate XRPL network to get the latest ledger info for LastLedgerSequence
		const serverUrl = isTestnet ? "wss://s.altnet.rippletest.net:51233" : "wss://xrplcluster.com";

		const client = new Client(serverUrl);
		await client.connect();

		try {
			// Get current ledger info for LastLedgerSequence
			const ledgerInfo = await client.getLedgerIndex();

			// Add LastLedgerSequence to prevent transaction from being stuck
			const completePreparedPayment: Payment = {
				...payment,
				LastLedgerSequence: ledgerInfo + 4, // Transaction expires in 4 ledgers (~12-20 seconds)
			};

			// Sign the transaction without submitting it
			const signedTransaction = wallet.sign(completePreparedPayment);

			await client.disconnect();

			return {
				txid: signedTransaction.hash,
				hash: signedTransaction.tx_blob, // The signed transaction blob ready for broadcast
			};
		} finally {
			await client.disconnect();
		}
	} catch (error) {
		throw new Error(`Ripple transaction failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
