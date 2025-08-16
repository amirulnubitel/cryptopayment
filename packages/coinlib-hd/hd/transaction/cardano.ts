import { validateCardanoAddress } from "../../../coinlib-hd/hd/address/cardano";
import BlockchainLink from "../../../coinlib-link";
import * as CSL from "@emurgo/cardano-serialization-lib-nodejs";

export const signTransactionCardano = async (privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate: number | string, account: BlockchainLink): Promise<{ txid: string; hash: string }> => {
	try {
		// Validate addresses
		validateCardanoAddress(fromAddress);
		validateCardanoAddress(toAddress);

		// Create private key from hex
		let paymentPvtKey: CSL.PrivateKey;
		try {
			const privateKeyBytes = Buffer.from(privateKey, "hex");
			paymentPvtKey = CSL.PrivateKey.from_normal_bytes(privateKeyBytes);
		} catch (error) {
			throw new Error("Invalid private key format for Cardano");
		}

		// Verify that the private key matches the fromAddress
		const paymentPubKey = paymentPvtKey.to_public();
		const paymentCred = CSL.Credential.from_keyhash(paymentPubKey.hash());

		// Check if it's a mainnet or testnet address
		const fromAddr = CSL.Address.from_bech32(fromAddress);
		const networkId = fromAddr.network_id();

		// Create the correct address type based on the input address
		let derivedAddress: string;
		const fromAddrKind = fromAddr.kind();

		if (fromAddrKind === CSL.AddressKind.Base) {
			// For Base addresses, we need staking credentials too
			// This is simplified - in a real implementation, you'd need the staking key
			throw new Error("Base addresses require staking credentials. Use Enterprise addresses for simple transactions.");
		} else if (fromAddrKind === CSL.AddressKind.Enterprise) {
			// Enterprise address (payment only)
			derivedAddress = CSL.EnterpriseAddress.new(networkId, paymentCred).to_address().to_bech32();
		} else {
			throw new Error("Unsupported address type for transaction signing");
		}

		if (derivedAddress !== fromAddress) {
			throw new Error("Private key does not match from address");
		}

		// Get account info to check balance and UTXOs
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "basic",
		});

		if (accountInfo.empty) {
			throw new Error("Account not found or has no ADA balance");
		}

		// Get UTXOs for the account
		const utxos = await account.getAccountUtxo(fromAddress);

		if (!utxos || utxos.length === 0) {
			throw new Error("No UTXOs available for transaction");
		}

		// Convert amount to lovelace (1 ADA = 1,000,000 lovelace)
		let amountInLovelace: bigint;

		if (amount.toString().toLowerCase() === "max" || amount.toString().toLowerCase() === "all") {
			// Calculate maximum sendable amount
			const totalBalance = BigInt(accountInfo.balance);
			const feeInLovelace = BigInt(Math.floor((Number(feeRate) || 0.17) * 1_000_000)); // Default 0.17 ADA fee

			const maxSendable = totalBalance - feeInLovelace;
			if (maxSendable <= 0n) {
				throw new Error(`Insufficient funds. Balance: ${Number(totalBalance) / 1_000_000} ADA, Fee: ${Number(feeInLovelace) / 1_000_000} ADA`);
			}

			amountInLovelace = maxSendable;
		} else {
			// Convert ADA amount to lovelace
			amountInLovelace = BigInt(Math.floor(Number(amount) * 1_000_000));
		}

		// Check if we have sufficient balance
		const totalBalance = BigInt(accountInfo.balance);
		const feeInLovelace = BigInt(Math.floor((Number(feeRate) || 0.17) * 1_000_000));
		const totalRequired = amountInLovelace + feeInLovelace;

		if (totalRequired > totalBalance) {
			throw new Error(`Insufficient funds. Required: ${Number(totalRequired) / 1_000_000} ADA, ` + `Available: ${Number(totalBalance) / 1_000_000} ADA`);
		}

		// Build transaction
		const txBuilder = CSL.TransactionBuilder.new(
			CSL.TransactionBuilderConfigBuilder.new()
				.fee_algo(CSL.LinearFee.new(CSL.BigNum.from_str("44"), CSL.BigNum.from_str("155381")))
				.pool_deposit(CSL.BigNum.from_str("500000000"))
				.key_deposit(CSL.BigNum.from_str("2000000"))
				.coins_per_utxo_byte(CSL.BigNum.from_str("4310"))
				.max_value_size(5000)
				.max_tx_size(16384)
				.build()
		);

		// Add outputs
		const toAddr = CSL.Address.from_bech32(toAddress);
		const value = CSL.Value.new(CSL.BigNum.from_str(amountInLovelace.toString()));
		const output = CSL.TransactionOutput.new(toAddr, value);
		txBuilder.add_output(output);

		// Add inputs from UTXOs
		let addedValue = CSL.BigNum.from_str("0");
		const targetAmount = CSL.BigNum.from_str(totalRequired.toString());

		for (const utxo of utxos) {
			const txHash = CSL.TransactionHash.from_bytes(Buffer.from(utxo.txid, "hex"));
			const utxoValue = CSL.BigNum.from_str(utxo.amount);

			const input = CSL.TransactionInput.new(txHash, utxo.vout);
			const utxoAmount = CSL.Value.new(utxoValue);

			txBuilder.add_key_input(paymentPubKey.hash(), input, utxoAmount);
			addedValue = addedValue.checked_add(utxoValue);

			// Check if we have enough inputs
			if (addedValue.compare(targetAmount) >= 0) {
				break;
			}
		}

		// Set fee
		txBuilder.set_fee(CSL.BigNum.from_str(feeInLovelace.toString()));

		// Build transaction body
		const txBody = txBuilder.build();

		// Create witness set
		const witnessSet = CSL.TransactionWitnessSet.new();
		const vkeyWitnesses = CSL.Vkeywitnesses.new();

		// Sign transaction
		const signature = paymentPvtKey.sign(txBody.to_bytes());
		const vkeyWitness = CSL.Vkeywitness.new(CSL.Vkey.new(paymentPubKey), signature);

		vkeyWitnesses.add(vkeyWitness);
		witnessSet.set_vkeys(vkeyWitnesses);

		// Create final transaction
		const transaction = CSL.Transaction.new(txBody, witnessSet, undefined);

		// Get transaction hash and serialize
		const txid = Buffer.from(txBody.to_bytes()).toString("hex");
		const txBytes = transaction.to_bytes();
		const hash = Buffer.from(txBytes).toString("hex");

		return {
			txid,
			hash,
		};
	} catch (error) {
		throw new Error(`Cardano transaction failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Create a Cardano stake delegation transaction
 * @param paymentPrivateKeyHex Payment private key (hex)
 * @param stakePrivateKeyHex Stake private key (hex)
 * @param fromAddress Funding address (Enterprise or Base)
 * @param poolId Stake pool ID (bech32 or hex)
 * @param feeRate ADA fee (default 0.17)
 * @param account BlockchainLink instance for UTXOs
 */
export const stakeTransactionCardano = async (paymentPrivateKeyHex: string, stakePrivateKeyHex: string | undefined, fromAddress: string, poolId: string | undefined, feeRate: number | string, amount: number | string, account: BlockchainLink): Promise<{ txid: string; hash: string }> => {
	try {
		// Validate funding address
		validateCardanoAddress(fromAddress);

		if (!stakePrivateKeyHex) {
			throw new Error("Private key please provided");
		}

		if (!poolId) {
			throw new Error("Please provided pool id");
		}

		// Create private keys
		const paymentPvtKey = CSL.PrivateKey.from_normal_bytes(Buffer.from(paymentPrivateKeyHex, "hex"));
		const stakePvtKey = CSL.PrivateKey.from_normal_bytes(Buffer.from(stakePrivateKeyHex, "hex"));

		const paymentPubKey = paymentPvtKey.to_public();
		const stakePubKey = stakePvtKey.to_public();

		const paymentCred = CSL.Credential.from_keyhash(paymentPubKey.hash());
		const stakeCred = CSL.Credential.from_keyhash(stakePubKey.hash());

		const fromAddr = CSL.Address.from_bech32(fromAddress);
		const networkId = fromAddr.network_id();

		// Derive base address (payment + stake)
		const derivedBaseAddr = CSL.BaseAddress.new(networkId, paymentCred, stakeCred).to_address().to_bech32();

		if (derivedBaseAddr !== fromAddress) {
			throw new Error("Private key does not match from address");
		}

		// Get account info
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "basic",
		});

		if (accountInfo.empty) {
			throw new Error("Account not found or no ADA balance");
		}

		// Get UTXOs
		const utxos = await account.getAccountUtxo(fromAddress);
		if (!utxos || utxos.length === 0) {
			throw new Error("No UTXOs for funding stake transaction");
		}

		// Convert amount to lovelace (1 ADA = 1,000,000 lovelace)
		let amountInLovelace: bigint;

		if (amount.toString().toLowerCase() === "max" || amount.toString().toLowerCase() === "all") {
			// Calculate maximum sendable amount
			const totalBalance = BigInt(accountInfo.balance);
			const feeInLovelace = BigInt(Math.floor((Number(feeRate) || 0.17) * 1_000_000)); // Default 0.17 ADA fee

			const maxSendable = totalBalance - feeInLovelace;
			if (maxSendable <= 0n) {
				throw new Error(`Insufficient funds. Balance: ${Number(totalBalance) / 1_000_000} ADA, Fee: ${Number(feeInLovelace) / 1_000_000} ADA`);
			}

			amountInLovelace = maxSendable;
		} else {
			// Convert ADA amount to lovelace
			amountInLovelace = BigInt(Math.floor(Number(amount) * 1_000_000));
		}

		// Check if we have sufficient balance
		const totalBalance = BigInt(accountInfo.balance);
		const feeInLovelace = BigInt(Math.floor((Number(feeRate) || 0.17) * 1_000_000));
		const totalRequired = amountInLovelace + feeInLovelace;

		if (totalRequired > totalBalance) {
			throw new Error(`Insufficient funds. Required: ${Number(totalRequired) / 1_000_000} ADA, ` + `Available: ${Number(totalBalance) / 1_000_000} ADA`);
		}

		// Build transaction
		const txBuilder = CSL.TransactionBuilder.new(
			CSL.TransactionBuilderConfigBuilder.new()
				.fee_algo(CSL.LinearFee.new(CSL.BigNum.from_str("44"), CSL.BigNum.from_str("155381")))
				.pool_deposit(CSL.BigNum.from_str("500000000"))
				.key_deposit(CSL.BigNum.from_str("2000000"))
				.coins_per_utxo_byte(CSL.BigNum.from_str("4310"))
				.max_value_size(5000)
				.max_tx_size(16384)
				.build()
		);

		// Stake registration certificate
		// const stakeReg = CSL.StakeRegistration.new(CSL.Credential.from_keyhash(stakePubKey.hash()));

		// Stake delegation certificate
		// let stakePoolKeyHash: CSL.Ed25519KeyHash;
		// if (poolId.startsWith("pool")) {
		// 	stakePoolKeyHash = CSL.Ed25519KeyHash.from_bech32(poolId);
		// } else {
		// 	stakePoolKeyHash = CSL.Ed25519KeyHash.from_bytes(Buffer.from(poolId, "hex"));
		// }

		// const delegation = CSL.StakeDelegation.new(CSL.Credential.from_keyhash(stakePubKey.hash()), stakePoolKeyHash);

		const certs = CSL.Certificates.new();
		// certs.add(stakeReg);
		// certs.add(delegation);
		txBuilder.set_certs(certs);

		// Add UTXOs until enough for fee+deposit
		let addedValue = CSL.BigNum.from_str("0");
		const targetAmount = CSL.BigNum.from_str(totalRequired.toString());

		for (const utxo of utxos) {
			const txHash = CSL.TransactionHash.from_bytes(Buffer.from(utxo.txid, "hex"));
			const utxoValue = CSL.BigNum.from_str(utxo.amount);

			const input = CSL.TransactionInput.new(txHash, utxo.vout);
			const utxoAmount = CSL.Value.new(utxoValue);

			txBuilder.add_key_input(paymentPubKey.hash(), input, utxoAmount);
			addedValue = addedValue.checked_add(utxoValue);

			// Check if we have enough inputs
			if (addedValue.compare(targetAmount) >= 0) {
				break;
			}
		}

		// Set final fee
		txBuilder.set_fee(txBuilder.min_fee());

		// Build tx, sign with payment + stake key
		const txBody = txBuilder.build();

		// Witness set
		const witnessSet = CSL.TransactionWitnessSet.new();
		const vkeyWitnesses = CSL.Vkeywitnesses.new();

		// Sign with payment key
		const sigPayment = paymentPvtKey.sign(txBody.to_bytes());
		vkeyWitnesses.add(CSL.Vkeywitness.new(CSL.Vkey.new(paymentPubKey), sigPayment));

		// Sign with stake key
		const sigStake = stakePvtKey.sign(txBody.to_bytes());
		vkeyWitnesses.add(CSL.Vkeywitness.new(CSL.Vkey.new(stakePubKey), sigStake));

		witnessSet.set_vkeys(vkeyWitnesses);

		// Build final transaction
		const transaction = CSL.Transaction.new(txBody, witnessSet, undefined);

		// Get transaction hash and serialize
		const txid = Buffer.from(txBody.to_bytes()).toString("hex");
		const hash = Buffer.from(transaction.to_bytes()).toString("hex");

		return { txid, hash };
	} catch (error) {
		throw new Error(`Cardano stake transaction failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
