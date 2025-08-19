import { BIP32Interface } from "../../../coinlib-utxo-lib/bip32";
import { CoinInfo, DerivedAccountInfo, AccountOptions, AddressValidation } from "../../../coinlib-hd/hd/types";

// Address generation functions
import { getDerivationPathBitcoin, generateBitcoinAddress, validateBitcoinAddress } from "../../../coinlib-hd/hd/address/bitcoin";
import { getDerivationPathEthereum, generateEthereumAddress, validateEthereumAddress } from "../../../coinlib-hd/hd/address/ethereum";
import { getDerivationPathSolana, generateSolanaAddress, validateSolanaAddress } from "../../../coinlib-hd/hd/address/solana";
import { getDerivationPathCardano, generateCardanoAddress, validateCardanoAddress } from "../../../coinlib-hd/hd/address/cardano";
import { getDerivationPathRipple, generateRippleAddress, validateRippleAddress } from "../../../coinlib-hd/hd/address/ripple";
import { getDerivationPathStellar, generateStellarAddress, validateStellarAddress } from "../../../coinlib-hd/hd/address/stellar";

export const generateAddress = (coinInfo: CoinInfo, masterNode: BIP32Interface, seed: Buffer, entropy: string, accountIndex: number, addressIndex: number, isChange: boolean, mnemonic: string, options: AccountOptions = {}): DerivedAccountInfo => {
	const buildAccountInfo = (
		derivationPath: string,
		addressResult: { address: string | undefined; publicKey: string; privateKey?: string; xpub: string; xprv?: string; destinationTag?: string },
		stakeData?: { enterpriseAddress: string; stakeAddress: string; stakePrivateKey: string; stakePublicKey: string; stakeXpub: string }
	): DerivedAccountInfo => {
		if (!addressResult.address) {
			throw new Error(`Failed to generate address for ${coinInfo.shortcut}`);
		}

		return {
			coin: coinInfo.shortcut,
			accountIndex,
			addressIndex,
			derivationPath,
			publicKey: addressResult.publicKey,
			privateKey: addressResult.privateKey,
			address: addressResult.address,
			xpub: addressResult.xpub,
			xprv: addressResult.xprv,
			...(addressResult.destinationTag && { destinationTag: addressResult.destinationTag }),
			...(stakeData && { stakeData }),
		};
	};

	switch (coinInfo.paymentType) {
		case "ripple": {
			const derivationPath = options.customPath || getDerivationPathRipple(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex);
			const node = masterNode.derivePath(derivationPath);
			const addressResult = generateRippleAddress(node, mnemonic, derivationPath);
			return buildAccountInfo(derivationPath, addressResult);
		}

		case "stellar": {
			const derivationPath = options.customPath || getDerivationPathStellar(coinInfo, accountIndex);
			const addressResult = generateStellarAddress(derivationPath, seed);
			return buildAccountInfo(derivationPath, addressResult);
		}

		case "solana": {
			const derivationPath = options.customPath || getDerivationPathSolana(coinInfo, accountIndex, addressIndex);
			const addressResult = generateSolanaAddress(derivationPath, seed);
			return buildAccountInfo(derivationPath, addressResult);
		}

		case "cardano": {
			const derivationPath = options.customPath || getDerivationPathCardano(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex);
			const entropyHex = Buffer.from(entropy, "hex");
			const addressResult = generateCardanoAddress(entropyHex, accountIndex, addressIndex, coinInfo.isTestnet ? "testnet" : "mainnet");
			return buildAccountInfo(derivationPath, addressResult, addressResult.stakeData);
		}

		case "ethereum": {
			const derivationPath = options.customPath || getDerivationPathEthereum(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex);
			const node = masterNode.derivePath(derivationPath);
			const addressResult = generateEthereumAddress(node);
			return buildAccountInfo(derivationPath, addressResult);
		}

		case "p2tr": {
			const derivationPath = options.customPath || getDerivationPathBitcoin(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex, "p2tr");
			const node = masterNode.derivePath(derivationPath);
			const addressResult = generateBitcoinAddress(coinInfo, node, "p2tr");
			return buildAccountInfo(derivationPath, addressResult);
		}

		case "p2sh": {
			const derivationPath = options.customPath || getDerivationPathBitcoin(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex, "p2wpkh");
			const node = masterNode.derivePath(derivationPath);
			const addressResult = generateBitcoinAddress(coinInfo, node, "p2sh");
			return buildAccountInfo(derivationPath, addressResult);
		}

		case "p2wpkh": {
			const derivationPath = options.customPath || getDerivationPathBitcoin(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex, "p2wpkh");
			const node = masterNode.derivePath(derivationPath);
			const addressResult = generateBitcoinAddress(coinInfo, node, "p2wpkh");
			return buildAccountInfo(derivationPath, addressResult);
		}

		default: {
			// Default to P2PKH for Bitcoin-like coins
			const derivationPath = options.customPath || getDerivationPathBitcoin(coinInfo, accountIndex, isChange ? 1 : 0, addressIndex, "p2pkh");
			const node = masterNode.derivePath(derivationPath);
			const addressResult = generateBitcoinAddress(coinInfo, node, "p2pkh");
			return buildAccountInfo(derivationPath, addressResult);
		}
	}
};

export const validateAddress = (coinInfo: CoinInfo, address: string): AddressValidation => {
	switch (coinInfo.paymentType) {
		case "ripple": {
			return validateRippleAddress(address);
		}

		case "stellar": {
			return validateStellarAddress(address);
		}

		case "solana": {
			return validateSolanaAddress(address);
		}

		case "cardano": {
			return validateCardanoAddress(address);
		}

		case "ethereum": {
			return validateEthereumAddress(address, coinInfo);
		}

		default:
			return validateBitcoinAddress(address, coinInfo);
	}
};
