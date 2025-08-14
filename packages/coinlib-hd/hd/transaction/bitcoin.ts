import type { Network } from "../../../coinlib-utxo-lib";
import { getBitcoinNetwork, validateBitcoinAddress } from "../../../coinlib-hd/hd/address/bitcoin";
import type { CoinInfo } from "../../../coinlib-hd/hd/types";
import * as bitcoin from "bitcoinjs-lib";
import * as ecc from "@bitcoinerlab/secp256k1";
import { ECPairFactory, ECPairInterface } from "ecpair";
import BlockchainLink from "../../../coinlib-link";

// Initialize bitcoin-js with secp256k1
bitcoin.initEccLib(ecc);
const ECPair = ECPairFactory(ecc);

/**
 * Generate a Bitcoin wallet from WIF (Wallet Import Format) private key
 */
const generateWalletFromWif = (privateKey: string, network: Network) => {
	try {
		// Create ECPair from WIF
		const keyPair = ECPair.fromWIF(privateKey, network);
		// const keyPair = bip32.fromPrivateKey(Buffer.from(privateKey, "hex"), [] , network);

		// Validate that we have a private key
		if (!keyPair.privateKey) {
			throw new Error("Invalid WIF: No private key found");
		}

		// Convert Uint8Array to Buffer if needed
		const privateKeyBuffer = Buffer.from(keyPair.privateKey);
		const publicKeyBuffer = Buffer.from(keyPair.publicKey);

		// For WIF keys, we don't create a BIP32 interface since WIF is a single key
		// We'll return a simple object that can be used directly
		return {
			keyPair,
			privateKey: privateKeyBuffer,
			publicKey: publicKeyBuffer,
			isWif: true, // Flag to indicate this is a WIF-based wallet
			// Create a mock root object for compatibility
			root: {
				depth: 0,
				privateKey: privateKeyBuffer,
				publicKey: publicKeyBuffer,
			},
		};
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : String(error);
		throw new Error(`Invalid WIF private key: ${errorMessage}`);
	}
};

/**
 * Create a P2TR transaction
 */
export const signTransactionBitcoin = async (coinInfo: CoinInfo, privateKey: string, fromAddress: string, toAddress: string, amount: number | string, feeRate: number | string, account: BlockchainLink): Promise<{ txid: string; hash: string }> => {
	const defaultUtxos = await account.getAccountUtxo(fromAddress);
	const utxos = (
		await Promise.all(
			defaultUtxos.map(async (u) => {
				const tx = await account.getTransaction(u.txid);
				return { ...u, hex: tx.hex, value: u.amount };
			})
		)
	).filter((utxo): utxo is typeof utxo & { hex: string } => utxo.hex !== undefined);

	const bitcoinNetwork = getBitcoinNetwork(coinInfo);

	const addressType = validateBitcoinAddress(fromAddress, coinInfo).addressType || "p2pkh";

	// Generate wallet
	const wallet = generateWalletFromWif(privateKey, bitcoinNetwork);

	// Create transaction builder
	const psbt = new bitcoin.Psbt({ network: bitcoinNetwork });

	// For WIF-based wallets, use the key directly without derivation
	let keys: {
		keyPair: ECPairInterface;
		xOnlyPubkey: Buffer;
		publicKey: Buffer;
		privateKey: Buffer;
		tweakedPrivateKey: Buffer;
		tweakedKeyPair: ECPairInterface;
	};

	if (wallet.isWif) {
		// This is a WIF-based wallet (single key, no derivation needed)
		const keyPair = wallet.keyPair;

		// Get x-only public key (32 bytes) for Taproot
		const point = ecc.pointFromScalar(wallet.privateKey);
		if (!point) {
			throw new Error("Failed to generate point from private key");
		}
		const xOnlyPubkey = ecc.xOnlyPointFromPoint(point);
		const xOnlyPubkeyBuffer = Buffer.from(xOnlyPubkey);

		// For Taproot, we need to tweak the private key with the taproot tweak
		const tapTweak = bitcoin.crypto.taggedHash("TapTweak", xOnlyPubkeyBuffer);
		const tweakedPrivateKey = ecc.privateAdd(wallet.privateKey, tapTweak);
		if (!tweakedPrivateKey) {
			throw new Error("Failed to create tweaked private key");
		}

		// Create tweaked key pair
		const tweakedKeyPair = ECPair.fromPrivateKey(Buffer.from(tweakedPrivateKey), { network: bitcoinNetwork });

		keys = {
			keyPair,
			xOnlyPubkey: Buffer.from(xOnlyPubkey),
			privateKey: Buffer.from(wallet.privateKey),
			publicKey: Buffer.from(wallet.publicKey),
			tweakedPrivateKey: Buffer.from(tweakedPrivateKey),
			tweakedKeyPair,
		};
	} else {
		throw new Error("Only WIF-based wallets are currently supported");
	}

	// Add inputs
	utxos.forEach((input) => {
		if (addressType === "p2pkh") {
			psbt.addInput({
				hash: input.txid,
				index: input.vout,
				nonWitnessUtxo: Buffer.from(input.hex, "hex"),
			});
		} else if (addressType === "p2sh") {
			const p2wpkh = bitcoin.payments.p2wpkh({ pubkey: Buffer.from(keys.keyPair.publicKey), network: bitcoinNetwork });
			const p2sh = bitcoin.payments.p2sh({ redeem: p2wpkh, network: bitcoinNetwork });
			psbt.addInput({
				hash: input.txid,
				index: input.vout,
				witnessUtxo: { script: p2sh.output!, value: Number(input.amount) },
				redeemScript: p2sh.redeem?.output,
			});
		} else if (addressType === "p2wpkh") {
			const p2wpkh = bitcoin.payments.p2wpkh({ pubkey: Buffer.from(keys.keyPair.publicKey), network: bitcoinNetwork });
			psbt.addInput({
				hash: input.txid,
				index: input.vout,
				witnessUtxo: { script: p2wpkh.output!, value: Number(input.amount) },
			});
		} else if (addressType === "p2tr") {
			// Create P2TR payment for witness script
			const p2tr = bitcoin.payments.p2tr({
				internalPubkey: keys.xOnlyPubkey,
				network: bitcoinNetwork,
			});

			// Add input to PSBT
			psbt.addInput({
				hash: input.txid,
				index: input.vout,
				witnessUtxo: {
					script: p2tr.output!,
					value: Number(input.amount),
				},
				tapInternalKey: keys.xOnlyPubkey,
			});
		}
	});

	// Add outputs
	psbt.addOutput({
		address: toAddress,
		value: Number(amount), // Convert amount to number if it's a string
	});

	// Change address for transaction fee
	const totalIn = utxos.reduce((sum, u) => sum + Number(u.amount), 0);
	const change = totalIn - Number(amount) - Number(feeRate);
	if (change > 0) {
		psbt.addOutput({ address: fromAddress, value: change });
	} else {
		throw new Error(`Insufficient funds for address ${fromAddress} and current balance is ${totalIn}. At least must have ${Number(amount) + Number(feeRate)}.`);
	}

	utxos.forEach((_, idx) => {
		const tweakedPoint = ecc.pointFromScalar(keys.tweakedPrivateKey);
		if (!tweakedPoint) {
			throw new Error("Failed to generate tweaked point");
		}
		const tweakedXOnlyPubkey = Buffer.from(ecc.xOnlyPointFromPoint(tweakedPoint));
		if (addressType === "p2tr") {
			psbt.signInput(idx, {
				publicKey: tweakedXOnlyPubkey,
				sign: (hash: Buffer) => Buffer.from(ecc.sign(hash, keys.tweakedPrivateKey)),
				signSchnorr: (hash: Buffer) => Buffer.from(ecc.signSchnorr(hash, keys.tweakedPrivateKey)),
			});
		} else {
			psbt.signInput(idx, {
				publicKey: keys.publicKey,
				sign: (hash: Buffer) => Buffer.from(ecc.sign(hash, keys.privateKey)),
			});
		}
		// console.log(`✅ Signed input ${idx}`);
	});

	// Finalize all inputs
	psbt.finalizeAllInputs();

	// Extract transaction
	const transaction = psbt.extractTransaction();
	const hash = transaction.toHex();
	const txid = transaction.getId();
	return {
		txid,
		hash,
	};
};
