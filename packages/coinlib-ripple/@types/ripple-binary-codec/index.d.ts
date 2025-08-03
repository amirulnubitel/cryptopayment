declare module "ripple-binary-codec" {
	/**
	 * Transaction object for encoding
	 */
	export interface TransactionObject {
		[key: string]: any;
	}

	/**
	 * Encodes a transaction object for signing
	 * @param transaction The transaction object to encode
	 * @returns The encoded transaction as a hexadecimal string
	 */
	export function encodeForSigning(transaction: TransactionObject): string;

	/**
	 * Encodes a complete signed transaction
	 * @param transaction The signed transaction object to encode
	 * @returns The encoded transaction as a hexadecimal string
	 */
	export function encode(transaction: TransactionObject): string;

	/**
	 * Decodes a transaction from its encoded form
	 * @param encoded The encoded transaction string
	 * @returns The decoded transaction object
	 */
	export function decode(encoded: string): TransactionObject;

	/**
	 * Encodes a transaction for signing with multiple signatories
	 * @param transaction The transaction object to encode
	 * @param signingAccount The account address that will sign
	 * @returns The encoded transaction as a hexadecimal string
	 */
	export function encodeForMultisigning(transaction: TransactionObject, signingAccount: string): string;
}
