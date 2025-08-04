/**
 * Supported mnemonic word counts
 */
export type MnemonicWordCount = 12 | 15 | 18 | 21 | 24;

/**
 * Entropy bits mapping for each word count
 */
export type EntropyBits = 128 | 160 | 192 | 224 | 256;

/**
 * Mnemonic generation options
 */
export interface MnemonicGenerationOptions {
	/** Number of words in the mnemonic phrase */
	wordCount?: MnemonicWordCount;
	/** Custom entropy (optional) */
	entropy?: Buffer;
	/** Language for the mnemonic words */
	language?: MnemonicLanguage;
}

/**
 * Supported BIP39 languages
 */
export type MnemonicLanguage = "english" | "japanese" | "chinese_simplified" | "chinese_traditional" | "french" | "italian" | "korean" | "spanish";

/**
 * Mnemonic validation result
 */
export interface MnemonicValidationResult {
	/** Whether the mnemonic is valid */
	isValid: boolean;
	/** Error message if validation failed */
	error?: string;
	/** Word count of the mnemonic */
	wordCount?: number;
	/** Detected language (if valid) */
	language?: MnemonicLanguage;
}

/**
 * Extended mnemonic validation options
 */
export interface MnemonicValidationOptions {
	/** Specific language to validate against */
	language?: MnemonicLanguage;
	/** Whether to return detailed validation result */
	detailed?: boolean;
	/** Whether to check word list validity */
	checkWordList?: boolean;
}

/**
 * Mnemonic entropy mapping
 */
export const ENTROPY_MAPPING: Record<MnemonicWordCount, EntropyBits> = {
	12: 128,
	15: 160,
	18: 192,
	21: 224,
	24: 256,
} as const;

/**
 * Reverse mapping from entropy to word count
 */
export const WORD_COUNT_MAPPING: Record<EntropyBits, MnemonicWordCount> = {
	128: 12,
	160: 15,
	192: 18,
	224: 21,
	256: 24,
} as const;

/**
 * Mnemonic generation error types
 */
export enum MnemonicErrorType {
	INVALID_WORD_COUNT = "INVALID_WORD_COUNT",
	INVALID_ENTROPY = "INVALID_ENTROPY",
	INVALID_LANGUAGE = "INVALID_LANGUAGE",
	GENERATION_FAILED = "GENERATION_FAILED",
	VALIDATION_FAILED = "VALIDATION_FAILED",
}

/**
 * Custom error class for mnemonic operations
 */
export class MnemonicError extends Error {
	constructor(public type: MnemonicErrorType, message: string, public details?: any) {
		super(message);
		this.name = "MnemonicError";
	}
}
