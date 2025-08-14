import { validateEthereumAddress } from "../../hd/address/ethereum";
import type { CoinInfo } from "../../hd/types";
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
const WETH_ADDRESS = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"; // Mainnet WETH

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
	amount: bigint,
	account: BlockchainLink,
	dataSwap?: string
): Promise<{
	currentNonce: number;
	gasPriceWei: bigint;
	gasLimit: bigint;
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
		const currentBalance = BigInt(accountInfo.balance || "0");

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
					}),
				...(dataSwap && {
					data: dataSwap,
				}),
			},
		});

		// Handle gas price - estimateFee returns feePerUnit in wei, not gwei
		const gasPriceWei = BigInt(feeInfo[0].feePerUnit || "20000000000"); // Default 20 gwei if not available
		const gasLimit = dataSwap ? BigInt(250000) : BigInt(feeInfo[0].feeLimit || BigInt(21000)); // Default 21000 for simple ETH transfer

		// Calculate total transaction cost
		const gasCost = gasPriceWei * gasLimit;
		let totalCost = amount + gasCost;

		// Check if balance is sufficient
		if (currentBalance < totalCost) {
			throw new Error(`Insufficient ETH balance. Required: ${ethers.formatEther(totalCost)} ETH, ` + `Available: ${ethers.formatEther(currentBalance)} ETH`);
		}

		const currentNonce = Number(accountInfo.misc?.nonce || 0);

		return {
			currentNonce,
			gasPriceWei,
			gasLimit,
		};
	} catch (error) {
		throw new Error(`getBalanceAndFee :${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Sign Transaction
 */
export const signTransactionEthereum = async (coinInfo: CoinInfo, privateKey: string, fromAddress: string, toAddress: string, amount: number | string, account: BlockchainLink): Promise<{ txid: string; hash: string }> => {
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

		// Amount is already in wei (base units) from CoinPayments.toBaseUnit()
		const amountInWei = BigInt(amount.toString());

		const { currentNonce, gasPriceWei, gasLimit } = await getBalancesAndFee(coinInfo, fromAddress, toAddress, amountInWei, account);

		// Build the transaction object
		const transaction = {
			to: toAddress,
			value: amountInWei,
			gasLimit: gasLimit.toString(),
			gasPrice: gasPriceWei.toString(), // Use wei directly, not gwei conversion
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
export const swapETHToERC20 = async (privateKey: string, fromAddress: string, fromCoinInfo: CoinInfo, toCoinInfo: CoinInfo, amount: number | string, account: BlockchainLink, feeRate?: number | string): Promise<{ txid: string }> => {
	try {
		// Validate Ethereum addresses
		validateEthereumAddress(fromAddress, fromCoinInfo);

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey);

		// Verify the wallet address matches fromAddress
		if (wallet.address.toLowerCase() !== fromAddress.toLowerCase()) {
			throw new Error("Private key does not match from address");
		}

		// Amount is already in wei (base units) from CoinPayments.toBaseUnit()
		const amountInWei = BigInt(amount.toString());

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

		// Wrap ETH input (recipient is Universal Router, amount is msg.value)
		const wrapInput = ethers.AbiCoder.defaultAbiCoder().encode(
			["address", "uint256"],
			["0x0000000000000000000000000000000000000002", amountInWei] // ADDRESS_THIS = 0x02
		);

		// Use the most common 0.3% fee tier as default, but can be made smarter
		const feeTier = 3000;

		// V3 swap input
		const swapInput = ethers.AbiCoder.defaultAbiCoder().encode(
			["address", "uint256", "uint256", "bytes", "bool"],
			[
				fromAddress, // recipient
				amountInWei, // amountIn
				amountOutMin, // amountOutMin
				ethers.solidityPacked(["address", "uint24", "address"], [WETH_ADDRESS, feeTier, tokenOutAddress]), // path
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
		const { currentNonce, gasPriceWei, gasLimit } = await getBalancesAndFee(fromCoinInfo, fromAddress, fromAddress, amountInWei, account, data);

		// Build the transaction object (using EIP-1559 format for consistency)
		const transaction = {
			type: 2,
			to: UNIVERSAL_ROUTER,
			value: amountInWei.toString(), // ETH value for the swap
			data: data,
			nonce: currentNonce,
			maxFeePerGas: gasPriceWei.toString(), // Use as maxFeePerGas for EIP-1559
			maxPriorityFeePerGas: Math.ceil(Number(gasPriceWei) * 0.03).toString(), // 3% of maxFeePerGas as priority fee
			gasLimit: gasLimit.toString(),
			chainId: fromCoinInfo.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);
		const txid = await account.pushTransaction(hash); // Broadcast the transaction

		return { txid };
	} catch (error) {
		throw new Error(`ETH to ERC20 swap failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

// Public Ethereum RPC Provider endpoints
async function getProvider() {
	try {
		const provider = new ethers.JsonRpcProvider("https://1rpc.io/eth");
		return provider;
	} catch {
		try {
			const provider = new ethers.JsonRpcProvider("https://eth-mainnet.public.blastapi.io");
			return provider;
		} catch {
			const provider = new ethers.JsonRpcProvider("https://eth.llamarpc.com");
			return provider;
		}
	}
}

async function getPermit2Nonce(owner: string, token: string, spender: string, account: BlockchainLink) {
	const provider = await getProvider();
	const PERMIT2_ABI = ["function allowance(address owner, address token, address spender) view returns (uint160 amount, uint48 expiration, uint48 nonce)"];
	const permit2 = new ethers.Contract(PERMIT2_ADDRESS, PERMIT2_ABI, provider);
	const [amt, exp, nonce] = await permit2.allowance(owner, token, spender);
	return { nonce, isApproval: amt === 0n && exp === 0n && nonce === 0n, expired: exp, amountAllowance: amt };
}

/**
 * Swap ERC20 tokens to ETH
 */
export const swapERC20ToETH = async (privateKey: string, fromAddress: string, fromCoinInfo: CoinInfo, toCoinInfo: CoinInfo, amount: number | string, account: BlockchainLink, feeRate?: number | string): Promise<{ txid: string }> => {
	try {
		// Validate Ethereum addresses
		validateEthereumAddress(fromAddress, fromCoinInfo);

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey);

		// Amount is already in wei (base units) from CoinPayments.toBaseUnit()
		const amountInWei = BigInt(amount.toString());

		// Validate swap types
		if (fromCoinInfo.type !== "ERC20" || toCoinInfo.shortcut !== "ETH") {
			throw new Error("Invalid swap combination: must be ERC20 to ETH");
		}

		const tokenInAddress = fromCoinInfo.tokenAddress!;

		// Router and addresses
		const { nonce: nonces } = await getPermit2Nonce(fromAddress, tokenInAddress, UNIVERSAL_ROUTER, account);

		// First ensure we have proper Permit2 allowance
		// ---- Permit2 Approval ----
		// Step 1 — Build Permit2 signature offline
		const domain = {
			name: "Permit2",
			chainId: fromCoinInfo.chainId,
			verifyingContract: ethers.getAddress(PERMIT2_ADDRESS),
		};

		const expiration = Math.floor(Date.now() / 1000) + 60 * 10; // 10 minutes

		// ada isue dengan nonce start dari 0
		const nonce = nonces || 0n; // adjust if reusing Permit2
		const sigDeadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 5); // 5 minutes
		const permitMessage = {
			details: {
				token: ethers.getAddress(tokenInAddress),
				amount: amountInWei,
				expiration: BigInt(expiration),
				nonce: BigInt(nonce),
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

		const path = ethers.solidityPacked(["address", "uint24", "address"], [tokenInAddress, feeTier, WETH_ADDRESS]);
		const swapInput = ethers.AbiCoder.defaultAbiCoder().encode(["address", "uint256", "uint256", "bytes", "bool"], [UNIVERSAL_ROUTER, amountInWei, amountOutMin, path, true]);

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
		const { currentNonce, gasPriceWei, gasLimit } = await getBalancesAndFee(fromCoinInfo, fromAddress, fromAddress, amountInWei, account, data);

		// Build the transaction object (using EIP-1559 format)
		const transaction = {
			type: 2,
			to: UNIVERSAL_ROUTER,
			value: 0n, // No ETH value for ERC20 to ETH swap
			data,
			nonce: currentNonce,
			maxFeePerGas: gasPriceWei.toString(), // Use as maxFeePerGas for EIP-1559
			maxPriorityFeePerGas: Math.ceil(Number(gasPriceWei) * 0.03).toString(), // 3% of maxFeePerGas as priority fee
			gasLimit: gasLimit.toString(),
			chainId: fromCoinInfo.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);
		const txid = await account.pushTransaction(hash); // Broadcast the transaction

		return { txid };
	} catch (error) {
		throw new Error(`ERC20 to ETH swap failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

export const swapApproval = async (privateKey: string, fromAddress: string, fromCoinInfo: CoinInfo, account: BlockchainLink, isRevoke: boolean = false): Promise<string> => {
	try {
		validateEthereumAddress(fromAddress, fromCoinInfo);

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey);

		// Verify the wallet address matches fromAddress
		if (wallet.address.toLowerCase() !== fromAddress.toLowerCase()) {
			throw new Error("Private key does not match from address");
		}

		let data: string;
		let targetContract: string;
		let transactionValue = 0n;

		if (isRevoke) {
			// For revoking: Call Permit2.approve() to set allowance to 0
			console.log("Revoking Permit2 allowance...");
			const permit2Interface = new ethers.Interface(["function approve(address token, address spender, uint160 amount, uint48 expiration) external"]);

			data = permit2Interface.encodeFunctionData("approve", [
				fromCoinInfo.tokenAddress!, // token
				UNIVERSAL_ROUTER, // spender
				0, // amount (0 to revoke)
				0, // expiration (0 = immediate)
			]);
			targetContract = PERMIT2_ADDRESS;
		} else {
			// For approval: Call ERC20.approve() to allow Permit2 to spend tokens
			console.log("Approving tokens for Permit2...");
			const erc20Interface = new ethers.Interface(["function approve(address spender, uint256 amount) external returns (bool)"]);

			// Use maximum allowance for Permit2 (common practice)
			const maxAllowance = "115792089237316195423570985008687907853269984665640564039457584007913129639935"; // 2^256 - 1

			data = erc20Interface.encodeFunctionData("approve", [
				PERMIT2_ADDRESS, // spender (Permit2 contract)
				maxAllowance, // amount (max uint256)
			]);
			targetContract = fromCoinInfo.tokenAddress!;
		}

		// get balance,fee,nonce
		const { currentNonce, gasPriceWei, gasLimit } = await getBalancesAndFee(fromCoinInfo, fromAddress, fromAddress, transactionValue, account, data);

		// Build the approval transaction with proper type and format
		const approvalTransaction = {
			type: 2,
			to: targetContract,
			value: transactionValue,
			data: data,
			nonce: currentNonce,
			maxFeePerGas: gasPriceWei.toString(),
			maxPriorityFeePerGas: Math.ceil(Number(gasPriceWei) * 0.03).toString(),
			gasLimit: gasLimit.toString(),
			chainId: fromCoinInfo.chainId,
		};

		// Sign the approval transaction
		const signedApprovalTx = await wallet.signTransaction(approvalTransaction);

		// Broadcast the approval transaction
		const approvalTxId = await account.pushTransaction(signedApprovalTx);

		console.log(`${isRevoke ? "Revoke" : "Approval"} transaction submitted: ${approvalTxId}`);
		return approvalTxId;
	} catch (error) {
		throw new Error(`Token ${isRevoke ? "revoke" : "approval"} failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Swap ERC20 tokens to other ERC20 tokens
 */
export const swapERC20ToERC20 = async (privateKey: string, fromAddress: string, fromCoinInfo: CoinInfo, toCoinInfo: CoinInfo, amount: number | string, account: BlockchainLink, feeRate?: number | string): Promise<{ txid: string }> => {
	try {
		// Validate Ethereum addresses
		validateEthereumAddress(fromAddress, fromCoinInfo);

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey);

		// Amount is already in wei (base units) from CoinPayments.toBaseUnit()
		const amountInWei = BigInt(amount.toString());

		// Use Universal Router for consistency
		const tokenInAddress = fromCoinInfo.tokenAddress!;
		const tokenOutAddress = toCoinInfo.tokenAddress!;

		// Apply custom fee rate if provided (treat as slippage percentage)
		const amountOutMin = 1n; // Very conservative minimum

		// Use Universal Router for ERC20 to ERC20 swap
		const universalRouterInterface = new ethers.Interface(["function execute(bytes calldata commands, bytes[] calldata inputs, uint256 deadline) external payable"]);

		// Universal Router commands
		const V3_SWAP_EXACT_IN = "0x00"; // V3 exact input swap

		// V3 swap input for ERC20 to ERC20
		const swapInput = ethers.AbiCoder.defaultAbiCoder().encode(
			["address", "uint256", "uint256", "bytes", "bool"],
			[
				fromAddress, // recipient
				amountInWei, // amountIn
				amountOutMin, // amountOutMin
				ethers.solidityPacked(["address", "uint24", "address"], [tokenInAddress, 3000, tokenOutAddress]), // path
				true, // payerIsUser (user pays the input token)
			]
		);

		const data = universalRouterInterface.encodeFunctionData("execute", [
			V3_SWAP_EXACT_IN,
			[swapInput],
			Math.floor(Date.now() / 1000) + 60 * 5, // 5 minutes deadline (longer for better execution)
		]);

		// get balance,fee,nonce
		const { currentNonce, gasPriceWei, gasLimit } = await getBalancesAndFee(fromCoinInfo, fromAddress, fromAddress, amountInWei, account, data);

		// Build the transaction object (using EIP-1559 format for consistency)
		const transaction = {
			type: 2,
			to: UNIVERSAL_ROUTER,
			value: "0", // No ETH value for ERC20 to ERC20 swap
			data: data,
			nonce: currentNonce,
			maxFeePerGas: gasPriceWei.toString(), // Use as maxFeePerGas for EIP-1559
			maxPriorityFeePerGas: Math.ceil(Number(gasPriceWei) * 0.03).toString(), // 3% of maxFeePerGas as priority fee
			gasLimit: gasLimit.toString(),
			chainId: fromCoinInfo.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);
		const txid = await account.pushTransaction(hash); // Broadcast the transaction

		return { txid };
	} catch (error) {
		throw new Error(`ERC20 to ERC20 swap failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Generic swap function that routes to the appropriate specific swap function
 */
export const swapTransactionEthereum = async (privateKey: string, fromAddress: string, dataFromCoins: CoinInfo, dataToCoins: CoinInfo, amount: number | string, account: BlockchainLink, feeRate?: number | string): Promise<{ txid: string }> => {
	try {
		// Route to appropriate specific swap function
		if (dataFromCoins.shortcut === "ETH" && dataToCoins.type === "ERC20") {
			// ETH to ERC20 doesn't require token approval since we're sending native ETH
			const { txid } = await swapETHToERC20(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account, feeRate);
			return { txid };
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.shortcut === "ETH") {
			// ERC20 to ETH requires token approval first
			// await swapApproval(privateKey, fromAddress, dataFromCoins, account);
			const { txid } = await swapERC20ToETH(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account, feeRate);
			return { txid };
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.type === "ERC20") {
			// ERC20 to ERC20 requires token approval first
			// await swapApproval(dataFromCoins, privateKey, fromAddress, amount, account);
			const { txid } = await swapERC20ToERC20(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account, feeRate);
			return { txid };
		} else {
			throw new Error(`Unsupported swap combination: ${dataFromCoins.shortcut} to ${dataToCoins.shortcut}`);
		}
	} catch (error) {
		throw new Error(`${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
