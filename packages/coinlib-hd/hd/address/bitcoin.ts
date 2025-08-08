import { getPubkeyToPayment, BIP32_PURPOSES } from "../../../coinlib-utxo-lib";
import type { BIP32Interface, Network, PaymentType } from "../../../coinlib-utxo-lib";
import type { CoinInfo } from "../../hd/types";

/**
 * Get Bitcoin family network
 */
export const getBitcoinNetwork = (coinInfo: CoinInfo): Network => {
	// Define network configurations based on coin info
	const baseNetwork: Network = {
		messagePrefix: `${coinInfo.name} Signed Message:\n`,
		bech32: coinInfo.bech32Prefix || "",
		bip32: {
			public: coinInfo.xpubMagic || (coinInfo.isTestnet ? 0x043587cf : 0x0488b21e),
			private: coinInfo.xprvMagic || (coinInfo.isTestnet ? 0x04358394 : 0x0488ade4),
		},
		pubKeyHash: coinInfo.addressPrefix ?? (coinInfo.isTestnet ? 0x6f : 0x00),
		scriptHash: coinInfo.scriptPrefix ?? (coinInfo.isTestnet ? 0xc4 : 0x05),
		wif: coinInfo.wifPrefix ?? (coinInfo.isTestnet ? 0xef : 0x80),
	};

	return baseNetwork;
};

/**
 * Get derivation path for coin
 */
export const getDerivationPathBitcoin = (coinInfo: CoinInfo, accountIndex: number, change: number, addressIndex: number, paymentType: PaymentType): string => {
	return `m/${BIP32_PURPOSES[paymentType]}/${coinInfo.slip44}'/${accountIndex}'/${change}/${addressIndex}`;
};

/**
 * Generate Bitcoin family address
 */
export const generateBitcoinAddress = (coinInfo: CoinInfo, node: BIP32Interface, paymentType: PaymentType): { address: string | undefined; publicKey: string; privateKey: string; xpub: string; xprv: string } => {
	const network = getBitcoinNetwork(coinInfo);
	const payment = getPubkeyToPayment(paymentType, network);

	return {
		address: payment(node.publicKey).address,
		publicKey: node.publicKey.toString("hex"),
		privateKey: node.toWIF(),
		xpub: node.neutered().toBase58(),
		xprv: node.toBase58(),
	};
};
