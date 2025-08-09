import baseX from "base-x";
import { sha256, ripemd160 } from "../../../coinlib-utxo-lib/crypto";
import type { BIP32Interface, PaymentType } from "../../../coinlib-utxo-lib";
import type { CoinInfo } from "../../hd/types";

/**
 * Get derivation path for coin
 */
export const getDerivationPathRipple = (coinInfo: CoinInfo, accountIndex: number, change: number, addressIndex: number): string => {
	return `m/44'/${coinInfo.slip44}'/${accountIndex}'/${change}/${addressIndex}`;
};

/**
 * Generate Ripple family address
 */
export const generateRippleAddress = (node: BIP32Interface): { address: string | undefined; publicKey: string; privateKey: string; xpub: string; xprv: string } => {
	const hexKey = Buffer.from(node.publicKey).toString("hex").toUpperCase();
	const pubkeyBuffer = Buffer.from(hexKey, "hex");

	// // SHA256 + RIPEMD160
	const sha256s = sha256(pubkeyBuffer);
	const ripemd160s = ripemd160(sha256s);

	// // Add Ripple version prefix (0x00)
	const payload = Buffer.concat([Buffer.from([0x00]), ripemd160s]);

	// // Double SHA256 for checksum
	const checksum = sha256(sha256(payload)).slice(0, 4);
	const base58 = baseX("rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz");
	return {
		address: base58.encode(Buffer.concat([payload, checksum])),
		publicKey: node.publicKey.toString("hex"),
		privateKey: node.privateKey?.toString("hex") || "",
		xpub: node.neutered().toBase58(),
		xprv: node.toBase58(),
	};
};

export const validateRippleAddress = (address: string): { isValid: boolean; addressType?: string } => {
	try {
		if (!address || typeof address !== "string") {
			throw new Error("Invalid address cannot be empty or non-string");
		}

		const base58 = baseX("rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz");
		const decoded = base58.decode(address);
		if (decoded.length < 25 || decoded.length > 35) {
			throw new Error("Invalid address length");
		}

		const payload = decoded.slice(0, -4);
		const checksum = decoded.slice(-4);
		const expectedChecksum = sha256(sha256(payload)).slice(0, 4);

		if (!checksum.equals(expectedChecksum)) {
			throw new Error("Invalid address checksum");
		}

		const versionByte = payload[0];
		const bytes = Buffer.concat([payload, checksum]);

		// Classic mainnet: version byte = 0x00, length 25
		if (address.startsWith("r") && bytes.length === 25 && versionByte === 0x00) {
			return { isValid: true, addressType: "classic" };
		} else {
			return { isValid: true, addressType: "x-address" };
		}
	} catch (error) {
		throw new Error(`Failed to validate address: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
