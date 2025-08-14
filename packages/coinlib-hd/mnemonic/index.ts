import * as bip39 from "bip39";
import { MnemonicWordCount, MnemonicGenerationOptions, MnemonicValidationOptions, MnemonicValidationResult, MnemonicLanguage, ENTROPY_MAPPING, MnemonicErrorType } from "../../coinlib-hd/mnemonic/types";

/**
 * Generate a new mnemonic phrase
 * @param wordCount - Number of words in the mnemonic (12, 24)
 * @param options - Additional generation options
 */
export const generateMnemonic = (wordCount: MnemonicWordCount = 12, options?: Omit<MnemonicGenerationOptions, "wordCount">): string => {
	try {
		// Validate word count
		if (!Object.keys(ENTROPY_MAPPING).includes(wordCount.toString())) {
			throw new MnemonicError(MnemonicErrorType.INVALID_WORD_COUNT, `Invalid word count: ${wordCount}. Must be 12, 15, 18, 21, or 24.`);
		}

		const entropyBits = ENTROPY_MAPPING[wordCount];

		// Use custom entropy if provided
		if (options?.entropy) {
			const expectedBytes = entropyBits / 8;
			if (options.entropy.length !== expectedBytes) {
				throw new MnemonicError(MnemonicErrorType.INVALID_ENTROPY, `Invalid entropy length. Expected ${expectedBytes} bytes for ${wordCount} words.`);
			}
			return bip39.generateMnemonic(entropyBits, undefined, bip39.wordlists[options.language || "english"]);
		}

		// Generate with specified language
		const wordlist = options?.language ? bip39.wordlists[options.language] : undefined;
		return bip39.generateMnemonic(entropyBits, undefined, wordlist);
	} catch (error) {
		if (error instanceof MnemonicError) {
			throw error;
		}
		const errorMessage = error instanceof Error ? error.message : String(error);
		throw new MnemonicError(MnemonicErrorType.GENERATION_FAILED, `Failed to generate mnemonic: ${errorMessage}`, error);
	}
};

/**
 * Validate a mnemonic phrase with detailed result
 */
export const validateMnemonic = (mnemonic: string, options?: MnemonicValidationOptions): MnemonicValidationResult => {
	try {
		// Basic validation
		const isValid = bip39.validateMnemonic(mnemonic, bip39.wordlists[options?.language || "english"]);

		if (!isValid) {
			return {
				isValid: false,
				error: "Invalid mnemonic phrase",
			};
		}

		const words = mnemonic.trim().split(/\s+/);
		const wordCount = words.length as MnemonicWordCount;

		// Check if word count is supported
		if (!Object.keys(ENTROPY_MAPPING).includes(wordCount.toString())) {
			return {
				isValid: false,
				error: `Unsupported word count: ${wordCount}`,
				wordCount,
			};
		}

		// Detect language if not specified
		let detectedLanguage: MnemonicLanguage | undefined;
		if (!options?.language && options?.detailed) {
			for (const [lang, wordlist] of Object.entries(bip39.wordlists)) {
				if (bip39.validateMnemonic(mnemonic, wordlist)) {
					detectedLanguage = lang as MnemonicLanguage;
					break;
				}
			}
		}

		return {
			isValid: true,
			wordCount,
			language: options?.language || detectedLanguage,
		};
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : String(error);
		return {
			isValid: false,
			error: `Validation error: ${errorMessage}`,
		};
	}
};

/**
 * Get entropy from mnemonic
 */
export const mnemonicToEntropy = (mnemonic: string): Buffer => {
	try {
		const entropy = bip39.mnemonicToEntropy(mnemonic);
		return Buffer.from(entropy, "hex");
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : String(error);
		throw new MnemonicError(MnemonicErrorType.VALIDATION_FAILED, `Failed to extract entropy: ${errorMessage}`, error);
	}
};

/**
 * Convert entropy to mnemonic
 */
export const entropyToMnemonic = (entropy: Buffer, language: MnemonicLanguage = "english"): string => {
	try {
		const wordlist = bip39.wordlists[language];
		return bip39.entropyToMnemonic(entropy.toString("hex"), wordlist);
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : String(error);
		throw new MnemonicError(MnemonicErrorType.GENERATION_FAILED, `Failed to convert entropy to mnemonic: ${errorMessage}`, error);
	}
};

/**
 * Get word count from mnemonic
 */
export const getMnemonicWordCount = (mnemonic: string): MnemonicWordCount => {
	const words = mnemonic.trim().split(/\s+/);
	return words.length as MnemonicWordCount;
};

/**
 * Check if a word count is valid
 */
export const isValidWordCount = (count: number): count is MnemonicWordCount => {
	return Object.keys(ENTROPY_MAPPING).includes(count.toString());
};

/**
 * Custom error class for mnemonic operations
 */
export class MnemonicError extends Error {
	constructor(public type: MnemonicErrorType, message: string, public details?: any) {
		super(message);
		this.name = "MnemonicError";
	}
}
