import { validateCardanoAddress } from "../../../coinlib-hd/hd/address/cardano";
import BlockchainLink from "../../../coinlib-link";
import * as CSL from "@emurgo/cardano-serialization-lib-nodejs";
import type { Utxo } from "../../../coinlib-link-types";
import { blake2b } from "blakejs";

export interface CardanoTransaction {
	txid: string;
	hash: string;
}

const hashTransaction = (txBody: CSL.TransactionBody): CSL.TransactionHash => {
	const bodyBytes = txBody.to_bytes();
	const hash = blake2b(bodyBytes, undefined, 32); // 32-byte Blake2b
	return CSL.TransactionHash.from_bytes(Buffer.from(hash));
};

export const signTransactionCardano = async (privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate: number | string, account: BlockchainLink, options?: { stakePrivateKey?: string; xpub?: string }): Promise<CardanoTransaction> => {
	try {
		// Validate addresses
		validateCardanoAddress(fromAddress);
		validateCardanoAddress(toAddress);

		if (!options?.stakePrivateKey) {
			throw new Error("Stake private key is required");
		}

		if (!options?.xpub) {
			throw new Error("Extended public key (xpub) is required");
		}

		// Create payment/stake private key from hex
		const paymentPvtKey = CSL.Bip32PrivateKey.from_hex(privateKey);
		const stakePvtKey = CSL.Bip32PrivateKey.from_hex(options?.stakePrivateKey);

		// Verify that the payment/stake private key matches the fromAddress
		const paymentPubKey = paymentPvtKey.to_public();
		const stakePubKey = stakePvtKey.to_public();

		// Create credentials
		const paymentCred = CSL.Credential.from_keyhash(paymentPubKey.to_raw_key().hash());
		const stakeCred = CSL.Credential.from_keyhash(stakePubKey.to_raw_key().hash());

		// Check if it's a mainnet or testnet address
		const fromAddr = CSL.Address.from_bech32(fromAddress);

		const networkId = fromAddr.network_id();

		// Create the correct address type based on the input address
		let derivedAddress: string;
		const fromAddrKind = fromAddr.kind();

		if (fromAddrKind === CSL.AddressKind.Base) {
			// For Base addresses, we need staking credentials too
			derivedAddress = CSL.BaseAddress.new(networkId, paymentCred, stakeCred).to_address().to_bech32();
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
			descriptor: options?.xpub,
			details: "basic",
		});

		if (accountInfo.empty) {
			throw new Error("Account not found or has no ADA balance");
		}

		// Get UTXOs for the account
		const utxos: Utxo[] = await account.getAccountUtxo(options?.xpub);
		if (!utxos || utxos.length === 0) throw new Error("No UTXOs available.");

		// Convert amount to lovelace (1 ADA = 1,000,000 lovelace)
		const amountInLovelace = amount.toString();

		// Check if we have sufficient balance
		const totalBalance = Number(accountInfo.balance);
		const feeInLovelace = Number(feeRate) ? feeRate.toString() : (0.2 * 1_000_000).toString(); // Default fee rate of 0.2 ADA
		const totalRequired = Number(amountInLovelace) + Number(feeInLovelace);

		const maxSendable = totalBalance - Number(feeInLovelace);

		if (totalRequired > totalBalance) {
			throw new Error(`Insufficient funds. Max you can send: ${maxSendable / 1_000_000} ADA, `);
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
		const target = CSL.BigNum.from_str(totalRequired.toString());
		let accumulated = CSL.BigNum.from_str("0");
		for (const u of utxos) {
			const input = CSL.TransactionInput.new(CSL.TransactionHash.from_bytes(Buffer.from(u.txid, "hex")), u.vout);

			const val = CSL.Value.new(CSL.BigNum.from_str(u.amount));
			txBuilder.add_key_input(paymentPubKey.to_raw_key().hash(), input, val);

			accumulated = accumulated.checked_add(CSL.BigNum.from_str(u.amount));

			// Heuristic break: stop when we have at least the amount; fee will be covered after add_change_if_needed
			if (accumulated.compare(target) >= 0) break;
		}

		// Change (this also computes and reserves min fee)
		txBuilder.add_change_if_needed(fromAddr);

		// Set fee auto if not have
		txBuilder.set_fee(Number(feeRate) ? CSL.BigNum.from_str(feeInLovelace.toString()) : txBuilder.min_fee());

		// Build transaction body
		const txBody = txBuilder.build();

		// Correct tx hash
		const txHash = hashTransaction(txBody);

		// Create witness set
		const witnessSet = CSL.TransactionWitnessSet.new();
		const vkeyWitnesses = CSL.Vkeywitnesses.new();

		// Sign with payment key
		const vkeyWitness = CSL.make_vkey_witness(txHash, paymentPvtKey.to_raw_key());
		vkeyWitnesses.add(vkeyWitness);
		witnessSet.set_vkeys(vkeyWitnesses);

		// Build final signed transaction
		const transaction = CSL.Transaction.new(txBody, witnessSet);

		// Extract txid + raw tx
		const txid = Buffer.from(txHash.to_bytes()).toString("hex");
		const hash = Buffer.from(transaction.to_bytes()).toString("hex");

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
export const stakeTransactionCardano = async (
	paymentPrivateKey: string,
	fromAddress: string,
	feeRate: number | string,
	amount: number | string,
	account: BlockchainLink,
	options?: {
		stakePrivateKey?: string;
		xpub?: string;
		poolId?: string;
	}
): Promise<CardanoTransaction> => {
	try {
		// Validate funding address
		validateCardanoAddress(fromAddress);

		if (!options?.stakePrivateKey) {
			throw new Error("Stake private key is required");
		}

		if (!options?.poolId) {
			throw new Error("Pool ID is required");
		}

		if (!options?.xpub) {
			throw new Error("xpub hex is required");
		}

		// Create payment/stake private key from hex
		const paymentPvtKey = CSL.Bip32PrivateKey.from_hex(paymentPrivateKey);
		const stakePvtKey = CSL.Bip32PrivateKey.from_hex(options?.stakePrivateKey);

		// Verify that the payment/stake private key matches the fromAddress
		const paymentPubKey = paymentPvtKey.to_public();
		const stakePubKey = stakePvtKey.to_public();

		// Create credentials
		const paymentCred = CSL.Credential.from_keyhash(paymentPubKey.to_raw_key().hash());
		const stakeCred = CSL.Credential.from_keyhash(stakePubKey.to_raw_key().hash());

		// Check if it's a mainnet or testnet address
		const fromAddr = CSL.Address.from_bech32(fromAddress);

		const networkId = fromAddr.network_id();

		// Create the correct address type based on the input address
		let derivedAddress: string;
		const fromAddrKind = fromAddr.kind();

		if (fromAddrKind === CSL.AddressKind.Base) {
			// For Base addresses, we need staking credentials too
			derivedAddress = CSL.BaseAddress.new(networkId, paymentCred, stakeCred).to_address().to_bech32();
		} else {
			throw new Error("Unsupported address type for transaction signing");
		}

		if (derivedAddress !== fromAddress) {
			throw new Error("Private key does not match from address");
		}

		// Get account info to check balance and UTXOs
		const accountInfo = await account.getAccountInfo({
			descriptor: options?.xpub,
			details: "basic",
		});

		if (accountInfo.empty) {
			throw new Error("Account not found or has no ADA balance");
		}

		// Get UTXOs for the account
		const utxos: Utxo[] = await account.getAccountUtxo(options?.xpub);
		if (!utxos || utxos.length === 0) throw new Error("No UTXOs available.");

		// Convert amount to lovelace (1 ADA = 1,000,000 lovelace)
		const amountInLovelace = amount.toString();

		// Check if we have sufficient balance
		const totalBalance = Number(accountInfo.balance);
		const feeInLovelace = Number(feeRate) ? feeRate.toString() : (0.2 * 1_000_000).toString(); // Default fee rate of 0.2 ADA
		const totalRequired = Number(amountInLovelace) + Number(feeInLovelace);

		const maxSendable = totalBalance - Number(feeInLovelace);

		if (totalRequired > totalBalance) {
			throw new Error(`Insufficient funds. Max you can send: ${maxSendable / 1_000_000} ADA, `);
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

		// Stake delegation certificate
		let stakePoolKeyHash: CSL.Ed25519KeyHash;
		if (options?.poolId.startsWith("pool")) {
			stakePoolKeyHash = CSL.Ed25519KeyHash.from_bech32(options?.poolId);
		} else {
			stakePoolKeyHash = CSL.Ed25519KeyHash.from_bytes(Buffer.from(options?.poolId, "hex"));
		}

		// Stake key registration
		const stakeReg = CSL.StakeRegistration.new(stakeCred);
		const certReg = CSL.Certificate.new_stake_registration(stakeReg);

		// Stake delegation
		const stakeDeleg = CSL.StakeDelegation.new(stakeCred, stakePoolKeyHash);
		const certDeleg = CSL.Certificate.new_stake_delegation(stakeDeleg);

		// Add to certs
		const certs = CSL.Certificates.new();
		certs.add(certReg);
		certs.add(certDeleg);

		txBuilder.set_certs(certs);

		// Add inputs from UTXOs
		const target = CSL.BigNum.from_str(totalRequired.toString());
		let accumulated = CSL.BigNum.from_str("0");
		for (const u of utxos) {
			const input = CSL.TransactionInput.new(CSL.TransactionHash.from_bytes(Buffer.from(u.txid, "hex")), u.vout);

			const val = CSL.Value.new(CSL.BigNum.from_str(u.amount));
			txBuilder.add_key_input(paymentPubKey.to_raw_key().hash(), input, val);

			accumulated = accumulated.checked_add(CSL.BigNum.from_str(u.amount));

			// Heuristic break: stop when we have at least the amount; fee will be covered after add_change_if_needed
			if (accumulated.compare(target) >= 0) break;
		}

		// Change (this also computes and reserves min fee)
		txBuilder.add_change_if_needed(fromAddr);

		// Set fee auto if not have
		txBuilder.set_fee(Number(feeRate) ? CSL.BigNum.from_str(feeInLovelace.toString()) : txBuilder.min_fee());

		// Build transaction body
		const txBody = txBuilder.build();

		// Correct tx hash
		const txHash = hashTransaction(txBody);

		// Create witness set
		const witnessSet = CSL.TransactionWitnessSet.new();
		const vkeyWitnesses = CSL.Vkeywitnesses.new();

		// Sign with payment/stake key
		vkeyWitnesses.add(CSL.make_vkey_witness(txHash, paymentPvtKey.to_raw_key()));
		vkeyWitnesses.add(CSL.make_vkey_witness(txHash, stakePvtKey.to_raw_key()));
		witnessSet.set_vkeys(vkeyWitnesses);

		// Build final signed transaction
		const transaction = CSL.Transaction.new(txBody, witnessSet);

		// Extract txid + raw tx
		const txid = Buffer.from(txHash.to_bytes()).toString("hex");
		const hash = Buffer.from(transaction.to_bytes()).toString("hex");

		return { txid, hash };
	} catch (error) {
		throw new Error(`Cardano stake transaction failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

// Withdraw Stake + send to self in one transaction
export const stakeWithdrawalTransactionCardano = async (
	paymentPrivateKey: string,
	paymentAddress: string, // normal address to receive rewards
	stakeAddress: string, // reward (stake) address
	amount: string | number, // in lovelace
	account: BlockchainLink,
	options?: { stakePrivateKey?: string; xpub?: string }
): Promise<CardanoTransaction> => {
	// Validate addresses
	validateCardanoAddress(paymentAddress);
	validateCardanoAddress(stakeAddress);

	if (!options?.stakePrivateKey) {
		throw new Error("Stake private key is required");
	}

	if (!options?.xpub) {
		throw new Error("Extended public key (xpub) is required");
	}

	// Create payment/stake private key from hex
	const paymentPvtKey = CSL.Bip32PrivateKey.from_hex(paymentPrivateKey);
	const stakePvtKey = CSL.Bip32PrivateKey.from_hex(options?.stakePrivateKey);

	// Get account info to check balance and UTXOs
	const accountInfo = await account.getAccountInfo({
		descriptor: options?.xpub,
		details: "basic",
	});

	if (accountInfo.empty) {
		throw new Error("Account not found or has no ADA balance");
	}

	// Get UTXOs for the account
	const utxos: Utxo[] = await account.getAccountUtxo(options?.xpub);
	if (!utxos || utxos.length === 0) throw new Error("No UTXOs available.");

	// Check if we have sufficient balance
	const rewardsAmount = Number(amount) || Number(accountInfo.misc?.rewards);

	// Builder config
	const cfg = CSL.TransactionBuilderConfigBuilder.new()
		.fee_algo(CSL.LinearFee.new(CSL.BigNum.from_str("44"), CSL.BigNum.from_str("155381")))
		.pool_deposit(CSL.BigNum.from_str("500000000"))
		.key_deposit(CSL.BigNum.from_str("2000000"))
		.coins_per_utxo_byte(CSL.BigNum.from_str("4310"))
		.max_value_size(5000)
		.max_tx_size(16384)
		.build();

	const txBuilder = CSL.TransactionBuilder.new(cfg);

	// Add withdrawals
	const withdrawals = CSL.Withdrawals.new();
	withdrawals.insert(CSL.RewardAddress.from_address(CSL.Address.from_bech32(stakeAddress))!, CSL.BigNum.from_str(rewardsAmount.toString()));
	txBuilder.set_withdrawals(withdrawals);

	// Add output: send rewards to payment address ---
	const outValue = CSL.Value.new(CSL.BigNum.from_str(rewardsAmount.toString()));
	txBuilder.add_output(CSL.TransactionOutput.new(CSL.Address.from_bech32(paymentAddress), outValue));

	// Add inputs (UTXOs) to cover fees ---
	for (const utxo of utxos) {
		const txHash = CSL.TransactionHash.from_bytes(Buffer.from(utxo.txid, "hex"));
		const input = CSL.TransactionInput.new(txHash, utxo.vout);
		const inputValue = CSL.Value.new(CSL.BigNum.from_str(utxo.amount));
		txBuilder.add_key_input(paymentPvtKey.to_raw_key().to_public().hash(), input, inputValue);
	}

	// Change (this also computes and reserves min fee)
	txBuilder.add_change_if_needed(CSL.Address.from_bech32(paymentAddress));

	// Build transaction body
	const txBody = txBuilder.build();

	// Correct tx hash
	const txHash = hashTransaction(txBody);

	//  Witnesses (must sign with BOTH payment + stake key)
	const witnessSet = CSL.TransactionWitnessSet.new();
	const vkeys = CSL.Vkeywitnesses.new();
	vkeys.add(CSL.make_vkey_witness(txHash, paymentPvtKey.to_raw_key()));
	vkeys.add(CSL.make_vkey_witness(txHash, stakePvtKey.to_raw_key())); // needed for withdrawal
	witnessSet.set_vkeys(vkeys);

	// Build full transaction
	const transaction = CSL.Transaction.new(txBody, witnessSet);

	return {
		txid: Buffer.from(txHash.to_bytes()).toString("hex"),
		hash: Buffer.from(transaction.to_bytes()).toString("hex"),
	};
};

// Stop Stake + pending amount remaining auto send to self in one transaction
export const stakeStopTransactionCardano = async (paymentPrivateKey: string, paymentAddress: string, stakeAddress: string, account: BlockchainLink, options?: { stakePrivateKey?: string; xpub?: string }): Promise<CardanoTransaction> => {
	// Validate addresses
	validateCardanoAddress(paymentAddress);
	validateCardanoAddress(stakeAddress);

	if (!options?.stakePrivateKey) {
		throw new Error("Stake private key is required");
	}

	if (!options?.xpub) {
		throw new Error("Extended public key (xpub) is required");
	}

	// Create payment/stake private key from hex
	const paymentPvtKey = CSL.Bip32PrivateKey.from_hex(paymentPrivateKey);
	const stakePvtKey = CSL.Bip32PrivateKey.from_hex(options?.stakePrivateKey);

	// Get account info to check balance and UTXOs
	const accountInfo = await account.getAccountInfo({
		descriptor: options?.xpub,
		details: "basic",
	});

	if (accountInfo.empty) {
		throw new Error("Account not found or has no ADA balance");
	}

	// Get UTXOs for the account
	const utxos: Utxo[] = await account.getAccountUtxo(options?.xpub);
	if (!utxos || utxos.length === 0) throw new Error("No UTXOs available.");

	// Check if we have sufficient balance
	const rewardsAmount = Number(accountInfo.misc?.rewards);

	// Builder config ---
	const cfg = CSL.TransactionBuilderConfigBuilder.new()
		.fee_algo(CSL.LinearFee.new(CSL.BigNum.from_str("44"), CSL.BigNum.from_str("155381")))
		.pool_deposit(CSL.BigNum.from_str("500000000"))
		.key_deposit(CSL.BigNum.from_str("2000000"))
		.coins_per_utxo_byte(CSL.BigNum.from_str("4310"))
		.max_value_size(5000)
		.max_tx_size(16384)
		.build();

	const txBuilder = CSL.TransactionBuilder.new(cfg);

	// Certificates
	const stakeCred = CSL.Credential.from_keyhash(stakePvtKey.to_raw_key().to_public().hash());

	// Deregistration cert
	const dereg = CSL.StakeDeregistration.new(stakeCred);
	const certDereg = CSL.Certificate.new_stake_deregistration(dereg);

	const certs = CSL.Certificates.new();
	certs.add(certDereg);
	txBuilder.set_certs(certs);

	// Withdraw rewards
	if (rewardsAmount > 0) {
		const withdrawals = CSL.Withdrawals.new();
		withdrawals.insert(CSL.RewardAddress.from_address(CSL.Address.from_bech32(stakeAddress))!, CSL.BigNum.from_str(rewardsAmount.toString()));
		txBuilder.set_withdrawals(withdrawals);
	}

	// Add inputs from UTXOs
	for (const utxo of utxos) {
		const txHash = CSL.TransactionHash.from_bytes(Buffer.from(utxo.txid, "hex"));
		const input = CSL.TransactionInput.new(txHash, utxo.vout);
		const inputValue = CSL.Value.new(CSL.BigNum.from_str(utxo.amount));
		txBuilder.add_key_input(paymentPvtKey.to_raw_key().to_public().hash(), input, inputValue);
	}

	// Change (this also computes and reserves min fee)
	txBuilder.add_change_if_needed(CSL.Address.from_bech32(paymentAddress));

	// Build transaction body
	const txBody = txBuilder.build();

	// Correct tx hash
	const txHash = hashTransaction(txBody);

	// Witnesses ---
	const witnessSet = CSL.TransactionWitnessSet.new();
	const vkeys = CSL.Vkeywitnesses.new();
	vkeys.add(CSL.make_vkey_witness(txHash, paymentPvtKey.to_raw_key()));
	vkeys.add(CSL.make_vkey_witness(txHash, stakePvtKey.to_raw_key())); // needed for cert + withdrawal
	witnessSet.set_vkeys(vkeys);

	//Final transaction ---
	const transaction = CSL.Transaction.new(txBody, witnessSet);

	return {
		txid: Buffer.from(txHash.to_bytes()).toString("hex"),
		hash: Buffer.from(transaction.to_bytes()).toString("hex"),
	};
};
