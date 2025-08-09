import type { CoinInfo, NetworkType } from "../../hd/types";
import * as CSL from "@emurgo/cardano-serialization-lib-nodejs";

/**
 * Cardano network configuration
 */
interface CardanoNetworkConfig {
	networkId: number;
	protocolMagic: number;
	addressPrefix: string;
}

/**
 * Get Cardano network configuration based on network type
 */
const getCardanoNetwork = (network: NetworkType): CardanoNetworkConfig => {
	if (network === "mainnet") {
		return {
			networkId: CSL.NetworkInfo.mainnet().network_id(),
			protocolMagic: CSL.NetworkInfo.mainnet().protocol_magic(),
			addressPrefix: "addr",
		};
	} else {
		return {
			networkId: CSL.NetworkInfo.testnet_preview().network_id(),
			protocolMagic: CSL.NetworkInfo.testnet_preview().protocol_magic(),
			addressPrefix: "addr_test",
		};
	}
};

/**
 * Get derivation path for Cardano CIP-1852 standard
 * CIP-1852: m/1852'/1815'/account'/role/address_index
 * role: 0 = external (payment), 1 = internal (change), 2 = staking
 */
export const getDerivationPathCardano = (coinInfo: CoinInfo, accountIndex: number, change: number, addressIndex: number): string => {
	// Validate slip44 is for Cardano (1815)
	if (coinInfo.slip44 !== 1815) {
		throw new Error(`Invalid slip44 for Cardano: expected 1815, got ${coinInfo.slip44}`);
	}
	return `m/1852'/${coinInfo.slip44}'/${accountIndex}'/${change}/${addressIndex}`;
};

/**
 * Generate Cardano address using cardano-serialization-lib following CIP-1852
 * Generates a Base Address (payment + staking credentials)
 *
 * @param entropy - BIP39 entropy buffer
 * @param accountIndex - Account index (typically 0)
 * @param addressIndex - Address index (typically 0)
 * @param network - Network type (mainnet or testnet)
 * @returns Object containing address, keys, and extended keys
 */
export const generateCardanoAddress = (
	entropy: Buffer,
	accountIndex: number,
	addressIndex: number,
	network: NetworkType
): {
	address: string | undefined;
	publicKey: string;
	privateKey: string;
	xpub: string;
	xprv: string;
	rewardAddress: string;
	stakingPublicKey: string;
	stakingPrivateKey: string;
	accountXpub: string;
	paymentXpub: string;
	stakingXpub: string;
} => {
	try {
		// Validate input parameters
		if (!entropy || entropy.length === 0) {
			throw new Error("Invalid entropy provided");
		}
		if (accountIndex < 0 || addressIndex < 0) {
			throw new Error("Account and address indices must be non-negative");
		}

		// Get network configuration
		const networkConfig = getCardanoNetwork(network);

		// Generate root key from entropy
		const root = CSL.Bip32PrivateKey.from_bip39_entropy(entropy, Buffer.from(""));

		// Derive account key: m/1852'/1815'/account'
		const acct = root
			.derive(0x80000000 + 1852) // Purpose: 1852' (CIP-1852)
			.derive(0x80000000 + 1815) // Coin type: 1815' (Cardano)
			.derive(0x80000000 + accountIndex); // Account: account'

		// Derive Payment keypair: m/1852'/1815'/account'/0/address_index
		const paymentKey = acct.derive(0).derive(addressIndex); // External chain (role 0)
		const paymentPvtKey = paymentKey.to_raw_key();
		const paymentPubKey = paymentPvtKey.to_public();

		// Derive Staking keypair: m/1852'/1815'/account'/2/address_index
		const stakeKey = acct.derive(2).derive(addressIndex); // Staking chain (role 2)
		const stakePvtKey = stakeKey.to_raw_key();
		const stakePubKey = stakePvtKey.to_public();

		// Create credentials
		const paymentCred = CSL.Credential.from_keyhash(paymentPubKey.hash());
		const stakeCred = CSL.Credential.from_keyhash(stakePubKey.hash());

		// Generate addresses
		const rewardAddress = CSL.RewardAddress.new(networkConfig.networkId, stakeCred).to_address().to_bech32();

		const address = CSL.BaseAddress.new(networkConfig.networkId, paymentCred, stakeCred).to_address().to_bech32();

		// Generate extended keys
		const accountXpubHex = Buffer.from(acct.to_public().as_bytes()).toString("hex");
		const accountXprvHex = Buffer.from(acct.to_raw_key().as_bytes()).toString("hex");
		return {
			address,
			rewardAddress,
			xpub: accountXpubHex, // Account extended public key
			xprv: accountXprvHex, // Account extended private key
			privateKey: Buffer.from(paymentPvtKey.as_bytes()).toString("hex"),
			publicKey: Buffer.from(paymentPubKey.as_bytes()).toString("hex"),
			stakingPrivateKey: Buffer.from(stakePvtKey.as_bytes()).toString("hex"),
			stakingPublicKey: Buffer.from(stakePubKey.as_bytes()).toString("hex"),
			accountXpub: acct.to_public().to_bech32(),
			paymentXpub: acct.derive(0).to_public().to_bech32(),
			stakingXpub: acct.derive(2).to_public().to_bech32(),
		};
	} catch (error) {
		throw new Error(`Failed to generate Cardano address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Generate Enterprise Address (payment credentials only, no staking)
 * Useful for exchanges or applications that don't need staking
 */
export const generateCardanoEnterpriseAddress = (
	entropy: Buffer,
	accountIndex: number,
	addressIndex: number,
	network: NetworkType
): {
	address: string;
	publicKey: string;
	privateKey: string;
	xpub: string;
} => {
	try {
		const networkConfig = getCardanoNetwork(network);
		const root = CSL.Bip32PrivateKey.from_bip39_entropy(entropy, Buffer.from(""));

		const acct = root
			.derive(0x80000000 + 1852)
			.derive(0x80000000 + 1815)
			.derive(0x80000000 + accountIndex);

		const paymentKey = acct.derive(0).derive(addressIndex);
		const paymentPvtKey = paymentKey.to_raw_key();
		const paymentPubKey = paymentPvtKey.to_public();

		const paymentCred = CSL.Credential.from_keyhash(paymentPubKey.hash());
		const enterpriseAddress = CSL.EnterpriseAddress.new(networkConfig.networkId, paymentCred).to_address().to_bech32();

		return {
			address: enterpriseAddress,
			publicKey: Buffer.from(paymentPubKey.as_bytes()).toString("hex"),
			privateKey: Buffer.from(paymentPvtKey.as_bytes()).toString("hex"),
			xpub: acct.derive(0).to_public().to_bech32(),
		};
	} catch (error) {
		throw new Error(`Failed to generate Cardano enterprise address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

export interface CardanoAddressValidation {
	/** Whether the address is valid */
	isValid: boolean;
	/** Type of address if valid */
	addressType?: string;
}

/**
 * Validate Cardano address format
 */
export const validateCardanoAddress = (address: string): CardanoAddressValidation => {
	try {
		if (!address || typeof address !== "string") {
			throw new Error("Invalid address cannot be empty or non-string");
		}

		const addressType = getCardanoAddressType(address);
		if (!addressType) {
			throw new Error("Unknown address type");
		}

		return { isValid: true, addressType };
	} catch (error) {
		throw new Error(`Failed to validate address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Get address type from Cardano address
 */
export const getCardanoAddressType = (address: string): string => {
	try {
		const addr = CSL.Address.from_bech32(address);
		const kind = addr.kind();

		switch (kind) {
			case CSL.AddressKind.Base:
				return "Base";
			case CSL.AddressKind.Enterprise:
				return "Enterprise";
			case CSL.AddressKind.Pointer:
				return "Pointer";
			case CSL.AddressKind.Reward:
				return "Reward";
			case CSL.AddressKind.Byron:
				return "Byron";
			default:
				return "Unknown";
		}
	} catch {
		throw new Error("Invalid Cardano address format");
	}
};
