import { validateEthereumAddress } from "../../../coinlib-hd/hd/address/ethereum";
import type { CoinInfo, Transaction } from "../../../coinlib-hd/hd/types";
import * as ethers from "ethers";
import BlockchainLink from "../../../coinlib-link";

/**
 * Ethereum transaction utilities for local signing without provider
 * Supports Uniswap V3 swaps with the following features:
 *
 * Supported Swap Types:
 * - ERC20 to ERC20: Direct token-to-token swaps
 * - ETH to ERC20: Native ETH to token swaps
 * - ERC20 to ETH: Token to native ETH swaps (with WETH unwrapping)
 *
 * Note: You need to broadcast the signed transactions to the network separately
 */

// Uniswap V3 Contract Addresses (Mainnet)
const UNIVERSAL_ROUTER = "0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD"; // Current Universal Router address
const PERMIT2_ADDRESS = "0x000000000022D473030F116dDEE9F6B43aC78BA3";

// Permit2 EIP-712 types
const PERMIT2_TYPES = {
	PermitSingle: [
		{ name: "details", type: "PermitDetails" },
		{ name: "spender", type: "address" },
		{ name: "sigDeadline", type: "uint256" },
	],
	PermitDetails: [
		{ name: "token", type: "address" },
		{ name: "amount", type: "uint160" },
		{ name: "expiration", type: "uint48" },
		{ name: "nonce", type: "uint48" },
	],
};

/**
 * Get Balance and Fees
 */
export const getBalancesAndFee = async (
	fromCoinInfo: CoinInfo,
	fromAddress: string,
	toAddress: string,
	amount: string | number,
	account: BlockchainLink,
	dataSwap?: string
): Promise<{
	currentNonce: number;
	gasLimit: number;
	maxPriorityFeePerGas: number;
	maxFeePerGas: number;
}> => {
	try {
		// Get account info for nonce and balance
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			...(fromCoinInfo.type === "ERC20" && {
				details: "tokenBalances",
				contractFilter: fromCoinInfo.tokenAddress,
			}),
		});

		// Check account balance
		const currentBalance = Number(accountInfo.balance) || 0;

		// Estimate gas price and limit
		const feeInfo = await account.estimateFee({
			blocks: [1], // Fast confirmation
			specific: {
				from: fromAddress,
				to: toAddress,
				value: amount.toString(),
				...(dataSwap &&
					fromCoinInfo.type === "ERC20" && {
						value: "0",
						data: dataSwap,
					}),
			},
		});

		// Handle gas price - estimateFee returns feePerUnit in wei
		// const maxFeePerGas = Number(feeInfo[0].feePerUnit) || 317000000; // in wei
		// const gasLimit = fromCoinInfo.tokenAddress ? 250000 : Math.floor(Number(feeInfo[0].feeLimit || 21000) * 1.2); // in wei

		const gasLimit = 250000;
		// Calculate total transaction cost
		// const feePerTx = maxFeePerGas * gasLimit;
		// const totalCost = Number(amount) + feePerTx;

		// modern fee using EIP-1559
		const fee = Number(feeInfo[0]?.eip1559?.baseFeePerGas) + Number(feeInfo[0]?.eip1559?.medium?.maxPriorityFeePerGas);
		const feePerTx = fee * gasLimit;
		const totalCost = Number(amount) + feePerTx;
		const maxPriorityFeePerGas = Number(feeInfo[0]?.eip1559?.medium?.maxPriorityFeePerGas);
		const maxFeePerGas = Number(feeInfo[0]?.eip1559?.baseFeePerGas) + maxPriorityFeePerGas;

		// Check if balance is sufficient
		if (totalCost > currentBalance) {
			throw new Error(`Insufficient ETH balance. Required: ${ethers.formatEther(totalCost)} ETH, ` + `Available: ${ethers.formatEther(currentBalance)} ETH`);
		}

		const currentNonce = Number(accountInfo.misc?.nonce || 0);

		return {
			currentNonce,
			maxFeePerGas,
			gasLimit,
			maxPriorityFeePerGas,
		};
	} catch (error) {
		throw new Error(`getBalanceAndFee :${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Check if a token is approved for spending
 * @param ownerAddress - The address of the token owner
 * @param tokenAddress - The address of the ERC20 token contract
 * @param spenderAddress - The address of the spender (default: PERMIT2_ADDRESS)
 * @param requiredAmount - The minimum required allowance amount (default: 0 for any approval)
 * @returns Promise<boolean> - true if approved with sufficient allowance, false otherwise
 */
export const checkTokenApproval = async (fromAddress: string, coinInfo: CoinInfo, account: BlockchainLink, spenderAddress: string = PERMIT2_ADDRESS, requiredAmount: bigint = 0n): Promise<{ isApproved: boolean; nonce: number }> => {
	try {
		// Standard ERC20 allowance check using RPC encoding
		const ERC20_ABI = ["function allowance(address owner, address spender) view returns (uint256)"];
		const erc20Interface = new ethers.Interface(ERC20_ABI);

		// Encode the allowance function call
		const encodedAllowanceData = erc20Interface.encodeFunctionData("allowance", [
			fromAddress, // owner
			spenderAddress, // spender
		]);

		// Make RPC call to get allowance
		const { data: allowanceResult } = await account.rpcCall({
			from: fromAddress,
			to: coinInfo?.tokenAddress!,
			data: encodedAllowanceData,
		});

		// Decode the result
		const [currentAllowance] = erc20Interface.decodeFunctionResult("allowance", allowanceResult);
		// Check if allowance is sufficient
		// If requiredAmount is 0, we just check if there's any approval (> 0)
		const isApproved = requiredAmount === 0n ? currentAllowance > 0n : currentAllowance >= requiredAmount;

		// Encode the allowance function call data
		const PERMIT2_ABI = ["function allowance(address owner, address token, address spender) view returns (uint160 amount, uint48 expiration, uint48 nonce)"];
		const permit2Interface = new ethers.Interface(PERMIT2_ABI);
		const encodedData = permit2Interface.encodeFunctionData("allowance", [
			fromAddress, // owner
			coinInfo?.tokenAddress!, // token
			UNIVERSAL_ROUTER, // spender
		]);

		const { data: dataPermit2 } = await account.rpcCall({
			from: fromAddress,
			to: spenderAddress, // Call the Permit2 contract, not the token contract
			data: encodedData,
		});
		const [_amt, _exp, nonce] = permit2Interface.decodeFunctionResult("allowance", dataPermit2);

		return { isApproved, nonce };
	} catch (error) {
		throw new Error(`Token checking failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

export const tokenRevoke = async (fromAddress: string, fromCoinInfo: CoinInfo, account: BlockchainLink, privateKey?: string, spenderAddress: string = PERMIT2_ADDRESS): Promise<Transaction> => {
	try {
		validateEthereumAddress(fromAddress, fromCoinInfo);

		// Validate that this is an ERC20 token
		if (fromCoinInfo.type !== "ERC20" || !fromCoinInfo.tokenAddress) {
			throw new Error("Token revoke only supported for ERC20 tokens");
		}

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey!);

		// Verify the wallet address matches fromAddress
		if (wallet.address.toLowerCase() !== fromAddress.toLowerCase()) {
			throw new Error("Private key does not match from address");
		}

		let data: string;
		let targetContract: string;

		// For revoking: Call ERC20.approve() to set allowance to 0
		console.log(`Revoking token allowance for spender: ${spenderAddress}...`);
		const erc20Interface = new ethers.Interface(["function approve(address spender, uint256 amount) external returns (bool)"]);

		data = erc20Interface.encodeFunctionData("approve", [
			spenderAddress, // spender (PERMIT2_ADDRESS or custom spender)
			0, // amount (0 to revoke)
		]);
		targetContract = fromCoinInfo.tokenAddress; // Target the token contract, not user address

		// get balance,fee,nonce
		const { currentNonce, maxPriorityFeePerGas, maxFeePerGas, gasLimit } = await getBalancesAndFee(fromCoinInfo, fromAddress, targetContract, 0, account, data);

		// Build the revoke transaction with proper type and format
		const revokeTransaction = {
			type: 2,
			to: targetContract,
			value: 0n,
			data,
			nonce: currentNonce,
			maxFeePerGas: maxFeePerGas.toString(),
			maxPriorityFeePerGas: maxPriorityFeePerGas.toString(),
			gasLimit: gasLimit.toString(),
			chainId: fromCoinInfo.chainId,
		};

		// Sign the revoke transaction
		const hash = await wallet.signTransaction(revokeTransaction);
		// Calculate transaction hash
		const txid = ethers.keccak256(hash);
		return { txid, hash };
	} catch (error) {
		throw new Error(`Token revoke failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

export const tokenApproval = async (fromAddress: string, fromCoinInfo: CoinInfo, account: BlockchainLink, privateKey?: string): Promise<Transaction> => {
	try {
		validateEthereumAddress(fromAddress, fromCoinInfo);

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey!);

		// Verify the wallet address matches fromAddress
		if (wallet.address.toLowerCase() !== fromAddress.toLowerCase()) {
			throw new Error("Private key does not match from address");
		}

		let data: string;
		let targetContract: string;

		// For approval: Call ERC20.approve() to allow Permit2 to spend tokens
		console.log("Approving tokens for Permit2...");
		const erc20Interface = new ethers.Interface(["function approve(address spender, uint256 amount) external returns (bool)"]);

		// Use maximum allowance for Permit2 (common practice) or custom amount max set
		const maxAllowance = ethers.MaxUint256; // 2^256 - 1

		data = erc20Interface.encodeFunctionData("approve", [
			PERMIT2_ADDRESS, // spender (Permit2 contract)
			maxAllowance, // amount (max uint256)
		]);
		targetContract = fromCoinInfo.tokenAddress!;

		// get balance,fee,nonce
		const { currentNonce, maxPriorityFeePerGas, maxFeePerGas, gasLimit } = await getBalancesAndFee(fromCoinInfo, fromAddress, fromAddress, 0, account, data);

		// Build the approval transaction with proper type and format
		const approvalTransaction = {
			type: 2,
			to: targetContract,
			value: 0n,
			data,
			nonce: currentNonce,
			maxFeePerGas: maxFeePerGas.toString(),
			maxPriorityFeePerGas: maxPriorityFeePerGas.toString(),
			gasLimit: gasLimit.toString(),
			chainId: fromCoinInfo.chainId,
		};

		// Sign the approval transaction
		const hash = await wallet.signTransaction(approvalTransaction);

		// Calculate transaction hash
		const txid = ethers.keccak256(hash);
		return { txid, hash };
	} catch (error) {
		throw new Error(`Token approval failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Sign Transaction
 */
export const signTransactionEthereum = async (coinInfo: CoinInfo, privateKey: string, fromAddress: string, toAddress: string, amount: number | string, account: BlockchainLink): Promise<Transaction> => {
	try {
		// Validate Ethereum addresses
		validateEthereumAddress(fromAddress, coinInfo);
		validateEthereumAddress(toAddress, coinInfo);

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey);

		// Verify the wallet address matches fromAddress
		if (wallet.address.toLowerCase() !== fromAddress.toLowerCase()) {
			throw new Error("Private key does not match from address");
		}

		const { currentNonce, maxPriorityFeePerGas, maxFeePerGas, gasLimit } = await getBalancesAndFee(coinInfo, fromAddress, toAddress, amount.toString(), account);

		// Build the transaction object
		const transaction = {
			type: 2,
			to: toAddress,
			value: amount.toString(),
			maxFeePerGas: maxFeePerGas.toString(), // Use as maxFeePerGas for EIP-1559
			maxPriorityFeePerGas: maxPriorityFeePerGas.toString(), // 3% of maxFeePerGas as priority fee
			gasLimit: gasLimit.toString(),
			nonce: currentNonce,
			chainId: coinInfo.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);

		// Calculate transaction hash
		const txid = ethers.keccak256(hash);

		return {
			txid,
			hash,
		};
	} catch (error) {
		throw new Error(`${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Swap ETH to ERC20 tokens
 */
export const swapETHToERC20 = async (privateKey: string, fromAddress: string, fromCoinInfo: CoinInfo, toCoinInfo: CoinInfo, amount: number | string, account: BlockchainLink): Promise<Transaction> => {
	try {
		// Validate Ethereum addresses
		validateEthereumAddress(fromAddress, fromCoinInfo);

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey);

		// Verify the wallet address matches fromAddress
		if (wallet.address.toLowerCase() !== fromAddress.toLowerCase()) {
			throw new Error("Private key does not match from address");
		}

		// Validate swap types
		if (fromCoinInfo.shortcut !== "ETH" || toCoinInfo.type !== "ERC20") {
			throw new Error("Invalid swap combination: must be ETH to ERC20");
		}

		// Router and addresses
		const tokenOutAddress = toCoinInfo.tokenAddress!;

		// Calculate minimum output
		const amountOutMin = 1n;

		// Use Universal Router for proper ETH handling
		const universalRouterInterface = new ethers.Interface(["function execute(bytes calldata commands, bytes[] calldata inputs, uint256 deadline) external payable"]);

		// Universal Router commands (as bytes)
		const WRAP_ETH = "0x0b"; // Wrap ETH to WETH
		const V3_SWAP_EXACT_IN = "0x00"; // V3 exact input swap

		// ETH → ERC20: Wrap ETH then swap (combine as bytes)
		const commands = "0x" + WRAP_ETH.slice(2) + V3_SWAP_EXACT_IN.slice(2); // "0x0b00"

		// Wrap ETH input
		const wrapInput = ethers.AbiCoder.defaultAbiCoder().encode(
			["address", "uint256"],
			["0x0000000000000000000000000000000000000002", amount.toString()] // ADDRESS_THIS = 0x02
		);

		// Use the most common 0.3% fee tier as default, but can be made smarter
		const feeTier = 3000;

		// V3 swap input
		const swapInput = ethers.AbiCoder.defaultAbiCoder().encode(
			["address", "uint256", "uint256", "bytes", "bool"],
			[
				fromAddress, // recipient
				amount.toString(), // amountIn
				amountOutMin, // amountOutMin
				ethers.solidityPacked(["address", "uint24", "address"], [fromCoinInfo.tokenAddress, feeTier, tokenOutAddress]), // path
				false, // payerIsUser (false because WETH is already in the router)
			]
		);

		const inputs = [wrapInput, swapInput];

		const data = universalRouterInterface.encodeFunctionData("execute", [
			commands,
			inputs,
			Math.floor(Date.now() / 1000) + 60 * 5, // 5 minutes deadline (longer for better execution)
		]);

		// get balance,fee,nonce
		const { currentNonce, maxPriorityFeePerGas, maxFeePerGas, gasLimit } = await getBalancesAndFee(fromCoinInfo, fromAddress, fromAddress, amount.toString(), account, data);

		// Build the transaction object (using EIP-1559 format for consistency)
		const transaction = {
			type: 2,
			to: UNIVERSAL_ROUTER,
			value: amount.toString(), // ETH value for the swap
			data,
			nonce: currentNonce,
			maxFeePerGas: maxFeePerGas.toString(), // Use as maxFeePerGas for EIP-1559
			maxPriorityFeePerGas: maxPriorityFeePerGas.toString(), // 3% of maxFeePerGas as priority fee
			gasLimit: gasLimit.toString(),
			chainId: fromCoinInfo.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);

		// Calculate transaction hash
		const txid = ethers.keccak256(hash);
		return { txid, hash };
	} catch (error) {
		throw new Error(`ETH to ERC20 swap failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Swap ERC20 tokens to ETH
 */
export const swapERC20ToETH = async (privateKey: string, fromAddress: string, fromCoinInfo: CoinInfo, toCoinInfo: CoinInfo, amount: number | string, account: BlockchainLink): Promise<Transaction> => {
	try {
		// Validate Ethereum addresses
		validateEthereumAddress(fromAddress, fromCoinInfo);

		const { isApproved, nonce: nonces } = await checkTokenApproval(fromAddress, fromCoinInfo, account);
		if (!isApproved) {
			throw new Error(`Swap not authorized for ${fromCoinInfo.shortcut} token. Please create approval one-time token first to give permission, then can swap normally.`);
		}

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey);

		// Validate swap types
		if (fromCoinInfo.type !== "ERC20" || toCoinInfo.shortcut !== "ETH") {
			throw new Error("Invalid swap combination: must be ERC20 to ETH");
		}

		const tokenInAddress = fromCoinInfo.tokenAddress!;

		// First ensure we have proper Permit2 allowance
		// ---- Permit2 Approval ----
		// Step 1 — Build Permit2 signature offline
		const domain = {
			name: "Permit2",
			chainId: fromCoinInfo.chainId,
			verifyingContract: ethers.getAddress(PERMIT2_ADDRESS),
		};

		const nonce = nonces || 0n;
		const expiration = BigInt(Math.floor(Date.now() / 1000) + 60 * 10); // 10 minutes
		const sigDeadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 5); // 5 minutes

		const permitMessage = {
			details: {
				token: ethers.getAddress(tokenInAddress),
				amount: amount.toString(),
				expiration,
				nonce,
			},
			spender: ethers.getAddress(UNIVERSAL_ROUTER),
			sigDeadline,
		};

		const signature = await wallet.signTypedData(domain, PERMIT2_TYPES as any, permitMessage);

		const permitInput = ethers.AbiCoder.defaultAbiCoder().encode(["tuple(tuple(address token, uint160 amount, uint48 expiration, uint48 nonce) details, address spender, uint256 sigDeadline)", "bytes"], [permitMessage, signature]);

		// Step 2 — V3 swap exact in (ERC20 -> WETH)
		// Use the most common 0.3% fee tier as default, but can be made smarter
		const feeTier = 3000;
		const amountOutMin = 1n; // TODO: calculate slippage offline

		const path = ethers.solidityPacked(["address", "uint24", "address"], [tokenInAddress, feeTier, toCoinInfo.tokenAddress]);
		const swapInput = ethers.AbiCoder.defaultAbiCoder().encode(["address", "uint256", "uint256", "bytes", "bool"], [UNIVERSAL_ROUTER, amount.toString(), amountOutMin, path, true]);

		// Step 3 — Unwrap WETH -> ETH
		const unwrapInput = ethers.AbiCoder.defaultAbiCoder().encode(["address", "uint256"], [fromAddress, 0]);

		// Universal Router command bytes

		const PERMIT2_PERMIT = "0x0a";
		const V3_SWAP_EXACT_IN = "0x00";
		const UNWRAP_WETH = "0x0c";

		// Step 4 — Build commands & inputs
		const commands = "0x" + PERMIT2_PERMIT.slice(2) + V3_SWAP_EXACT_IN.slice(2) + UNWRAP_WETH.slice(2);
		const inputs = [permitInput, swapInput, unwrapInput];

		// Step 5 — Encode Universal Router call
		const universalRouterInterface = new ethers.Interface(["function execute(bytes commands, bytes[] inputs, uint256 deadline) external payable"]);
		const deadline = Math.floor(Date.now() / 1000) + 60 * 5; // 5 minutes deadline (longer for better execution)
		const data = universalRouterInterface.encodeFunctionData("execute", [commands, inputs, deadline]);

		// get balance,fee,nonce
		const { currentNonce, maxPriorityFeePerGas, maxFeePerGas, gasLimit } = await getBalancesAndFee(fromCoinInfo, fromAddress, fromAddress, amount.toString(), account, data);

		// Build the transaction object (using EIP-1559 format)
		const transaction = {
			type: 2,
			to: UNIVERSAL_ROUTER,
			value: 0n, // No ETH value for ERC20 to ETH swap
			data,
			nonce: currentNonce,
			maxFeePerGas: maxFeePerGas.toString(), // Use as maxFeePerGas for EIP-1559
			maxPriorityFeePerGas: maxPriorityFeePerGas.toString(), // 3% of maxFeePerGas as priority fee
			gasLimit: gasLimit.toString(),
			chainId: fromCoinInfo.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);

		return { txid: "", hash };
	} catch (error) {
		throw new Error(`ERC20 to ETH swap failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Swap ERC20 tokens to other ERC20 tokens
 */
export const swapERC20ToERC20 = async (privateKey: string, fromAddress: string, fromCoinInfo: CoinInfo, toCoinInfo: CoinInfo, amount: number | string, account: BlockchainLink): Promise<Transaction> => {
	try {
		// Validate input
		validateEthereumAddress(fromAddress, fromCoinInfo);

		// Check if token is approved for Permit2
		const { isApproved, nonce: nonces } = await checkTokenApproval(fromAddress, fromCoinInfo, account);
		if (!isApproved) {
			throw new Error(`Swap not authorized for ${fromCoinInfo.shortcut} token. Please create approval one-time token first to give permission, then can swap normally.`);
		}

		const wallet = new ethers.Wallet(privateKey);

		if (fromCoinInfo.type !== "ERC20" || toCoinInfo.type !== "ERC20") {
			throw new Error("Invalid swap combination: must be ERC20 → ERC20");
		}

		const tokenInAddress = fromCoinInfo.tokenAddress!;
		const tokenOutAddress = toCoinInfo.tokenAddress!;

		// --- Permit2 signature ---
		const domain = {
			name: "Permit2",
			chainId: fromCoinInfo.chainId,
			verifyingContract: ethers.getAddress(PERMIT2_ADDRESS),
		};

		const nonce = nonces || 0n;
		const expiration = BigInt(Math.floor(Date.now() / 1000) + 60 * 10);
		const sigDeadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 5);

		const permitMessage = {
			details: {
				token: ethers.getAddress(tokenInAddress),
				amount: amount.toString(),
				expiration,
				nonce,
			},
			spender: ethers.getAddress(UNIVERSAL_ROUTER),
			sigDeadline,
		};

		const signature = await wallet.signTypedData(domain, PERMIT2_TYPES as any, permitMessage);
		const permitInput = ethers.AbiCoder.defaultAbiCoder().encode(["tuple(tuple(address token, uint160 amount, uint48 expiration, uint48 nonce) details, address spender, uint256 sigDeadline)", "bytes"], [permitMessage, signature]);

		// --- Swap input ---
		const feeTier = 3000; // default fee tier
		const amountOutMin = 1n; // TODO: use slippage calc
		const path = ethers.solidityPacked(["address", "uint24", "address"], [tokenInAddress, feeTier, tokenOutAddress]);

		const swapInput = ethers.AbiCoder.defaultAbiCoder().encode(
			["address", "uint256", "uint256", "bytes", "bool"],
			[fromAddress, amount.toString(), amountOutMin, path, true] // recipient=fromAddress, payerIsUser=true
		);

		// --- Universal Router commands ---
		const PERMIT2_PERMIT = "0x0a";
		const V3_SWAP_EXACT_IN = "0x00";

		const commands = "0x" + PERMIT2_PERMIT.slice(2) + V3_SWAP_EXACT_IN.slice(2);
		const inputs = [permitInput, swapInput];

		// --- Encode Universal Router call ---
		const universalRouterInterface = new ethers.Interface(["function execute(bytes commands, bytes[] inputs, uint256 deadline) external payable"]);
		const deadline = Math.floor(Date.now() / 1000) + 60 * 5;
		const data = universalRouterInterface.encodeFunctionData("execute", [commands, inputs, deadline]);

		// --- Gas & transaction build ---
		const { currentNonce, maxPriorityFeePerGas, maxFeePerGas, gasLimit } = await getBalancesAndFee(fromCoinInfo, fromAddress, fromAddress, amount.toString(), account, data);

		const transaction = {
			type: 2,
			to: UNIVERSAL_ROUTER,
			value: 0n, // no ETH sent
			data,
			nonce: currentNonce,
			maxFeePerGas: maxFeePerGas.toString(),
			maxPriorityFeePerGas: maxPriorityFeePerGas.toString(),
			gasLimit: gasLimit.toString(),
			chainId: fromCoinInfo.chainId,
		};

		const hash = await wallet.signTransaction(transaction);

		// Calculate transaction hash
		const txid = ethers.keccak256(hash);
		return { txid, hash };
	} catch (error) {
		throw new Error(`ERC20 → ERC20 swap failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Generic swap function that routes to the appropriate specific swap function
 */
export const swapTransactionEthereum = async (privateKey: string, fromAddress: string, dataFromCoins: CoinInfo, dataToCoins: CoinInfo, amount: number | string, account: BlockchainLink): Promise<Transaction> => {
	try {
		// Route to appropriate specific swap function
		if (dataFromCoins.shortcut === "ETH" && dataToCoins.type === "ERC20") {
			// ETH to ERC20 doesn't require token approval since we're sending native ETH
			const data = await swapETHToERC20(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account);
			return data;
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.shortcut === "ETH") {
			// ERC20 to ETH requires token approval first
			const data = await swapERC20ToETH(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account);
			return data;
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.type === "ERC20") {
			// ERC20 to ERC20 requires token approval first
			const data = await swapERC20ToERC20(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account);
			return data;
		} else {
			throw new Error(`Unsupported swap combination: ${dataFromCoins.shortcut} to ${dataToCoins.shortcut}`);
		}
	} catch (error) {
		throw new Error(`${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

export async function tokenTransactionEthereum(type: "check-approval" | "approval" | "revoke", fromAddress: string, coinInfo: CoinInfo, account: BlockchainLink, privateKey?: string): Promise<Transaction | { isApproved: boolean; nonce: number }> {
	if (type === "check-approval") {
		const data = await checkTokenApproval(fromAddress, coinInfo, account);
		return data;
	} else if (type === "approval") {
		if (!privateKey) {
			throw new Error("Private key is required for token approval");
		}
		const data = await tokenApproval(fromAddress, coinInfo, account, privateKey);
		return data;
	} else if (type === "revoke") {
		if (!privateKey) {
			throw new Error("Private key is required for token revoke");
		}
		const data = await tokenRevoke(fromAddress, coinInfo, account, privateKey);
		return data;
	}

	throw new Error(`Unsupported operation type: ${type}`);
}
