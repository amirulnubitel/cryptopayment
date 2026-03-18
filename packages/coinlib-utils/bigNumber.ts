import BN from "bignumber.js";

export const BigNumber = BN.clone({
	// Set to the maximum value to avoid scientific notation
	EXPONENTIAL_AT: 1e9,
});

// eslint-disable-next-line @typescript-eslint/no-redeclare
export type BigNumber = BN;
export type BigNumberValue = BN.Value;
