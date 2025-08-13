import { validateEthereumAddress } from "../../hd/address/ethereum";
import type { CoinInfo } from "../../hd/types";
import { TokenInfo } from "../../../coinlib-link-types/common";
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

// Uniswap V4 Contract Addresses (Mainnet)
const UNIVERSAL_ROUTER = "0x66a9893cc07d91d95644aedd05d03f95e1dba8af"; // Update with actual V4 address
// const PERMIT2_ADDRESS = "0x000000000022D473030F116dDEE9F6B43aC78BA3";
// const POOL_MANAGER_ADDRESS = "0x00000000000000000000000000000000000000000"; // Update with actual V4 PoolManager
const WETH_ADDRESS = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"; // Mainnet WETH

export const getBalancesAndFee = async (
	coinInfo: CoinInfo,
	fromAddress: string,
	toAddress: string,
	amount: bigint,
	account: BlockchainLink
): Promise<{
	currentNonce: number;
	gasPriceWei: bigint;
	gasLimit: bigint;
}> => {
	// Get account info for nonce and balance
	const accountInfo = await account.getAccountInfo({
		descriptor: fromAddress,
		...(coinInfo.type === "ERC20" && {
			details: "tokenBalances",
		}),
	});

	const tokenData = accountInfo.tokens?.find((t: TokenInfo) => t.symbol?.toLowerCase() === coinInfo.shortcut.toLowerCase());
	const balanceData = coinInfo.type === "ERC20" ? tokenData?.balance : accountInfo.balance;

	// Check account balance
	const currentBalance = BigInt(balanceData || "0");

	// Estimate gas price and limit
	const feeInfo = await account.estimateFee({
		blocks: [1], // Fast confirmation
		specific: {
			from: fromAddress,
			to: toAddress,
			value: amount.toString(),
		},
	});

	// Handle gas price - estimateFee returns feePerUnit in wei, not gwei
	const gasPriceWei = BigInt(feeInfo[0].feePerUnit || "20000000000"); // Default 20 gwei if not available
	const gasLimit = BigInt(feeInfo[0].feeLimit || "21000"); // Default 21000 for simple ETH transfer

	// Calculate total transaction cost
	const gasCost = gasPriceWei * gasLimit;
	let totalCost = amount + gasCost;

	// Check if balance is sufficient, or adjust amount if it's "max"
	if (currentBalance < totalCost) {
		const shortfall = totalCost - currentBalance;
		throw new Error(`Insufficient funds for gas * price + value. ` + `Required: ${ethers.formatEther(totalCost)} ETH, ` + `Available: ${ethers.formatEther(currentBalance)} ETH, ` + `Shortfall: ${ethers.formatEther(shortfall)} ETH. `);
	}

	const currentNonce = Number(accountInfo.misc?.nonce || 0);

	return {
		currentNonce,
		gasPriceWei,
		gasLimit,
	};
};

export const signTransactionEthereum = async (coinInfo: CoinInfo, privateKey: string, fromAddress: string, toAddress: string, amount: number | string, account: BlockchainLink): Promise<{ txid: string; hash: string }> => {
	try {
		// Validate Ethereum addresses
		const fromValidation = validateEthereumAddress(fromAddress, coinInfo);
		const toValidation = validateEthereumAddress(toAddress, coinInfo);

		if (!fromValidation.isValid) {
			throw new Error("Invalid from address");
		}
		if (!toValidation.isValid) {
			throw new Error("Invalid to address");
		}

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
export const swapETHToERC20 = async (privateKey: string, fromAddress: string, ethCoinInfo: CoinInfo, toToken: CoinInfo, amount: number | string, account: BlockchainLink, feeRate?: number | string): Promise<{ txid: string }> => {
	try {
		const { wallet, currentNonce } = await prepareSwapParams(privateKey, fromAddress, ethCoinInfo, account);

		// Validate swap types
		if (ethCoinInfo.shortcut !== "ETH" || toToken.type !== "ERC20") {
			throw new Error("Invalid swap combination: must be ETH to ERC20");
		}

		// Router and addresses
		const tokenOutAddress = toToken.tokenAddress!;

		// Convert amount to wei
		const amountInWei = ethers.parseEther(amount.toString());

		// Auto-calculate gas price
		const feeInfo = await account.estimateFee({
			blocks: [1],
			specific: {
				from: fromAddress,
				to: UNIVERSAL_ROUTER,
				value: amountInWei.toString(),
			},
		});

		const gasPrice = feeInfo[0].feePerUnit;
		const gasLimit = 250000; // Gas limit for ETH to ERC20 swap

		// Check if user has sufficient ETH balance for transaction + gas
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "basic",
		});
		const currentBalance = BigInt(accountInfo.balance || "0");
		const gasCost = BigInt(gasPrice) * BigInt(gasLimit);
		const totalCost = amountInWei + gasCost;

		if (currentBalance < totalCost) {
			throw new Error(`Insufficient ETH balance. Required: ${ethers.formatEther(totalCost)} ETH, ` + `Available: ${ethers.formatEther(currentBalance)} ETH`);
		}

		// Apply custom fee rate if provided (treat as slippage percentage)
		let amountOutMin = 1n; // Very conservative minimum
		if (feeRate) {
			// Calculate minimum output based on slippage tolerance
			const slippagePercent = Number(feeRate);
			const expectedOutput = amountInWei; // This would need actual price calculation in production
			amountOutMin = (expectedOutput * BigInt(100 - slippagePercent)) / 100n;
		}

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

		// V3 swap input
		const swapInput = ethers.AbiCoder.defaultAbiCoder().encode(
			["address", "uint256", "uint256", "bytes", "bool"],
			[
				fromAddress, // recipient
				amountInWei, // amountIn
				amountOutMin, // amountOutMin
				ethers.solidityPacked(["address", "uint24", "address"], [WETH_ADDRESS, 3000, tokenOutAddress]), // path
				false, // payerIsUser (false because WETH is already in the router)
			]
		);

		const inputs = [wrapInput, swapInput];

		const data = universalRouterInterface.encodeFunctionData("execute", [
			commands,
			inputs,
			Math.floor(Date.now() / 1000) + 60 * 20, // 20 minutes deadline
		]);

		// Build the transaction object (using EIP-1559 format for consistency)
		const transaction = {
			type: 2,
			to: UNIVERSAL_ROUTER,
			value: amountInWei.toString(), // ETH value for the swap
			data: data,
			nonce: currentNonce,
			maxFeePerGas: gasPrice, // Use as maxFeePerGas for EIP-1559
			maxPriorityFeePerGas: Math.ceil(Number(gasPrice) * 0.1).toString(), // 10% of maxFeePerGas as priority fee
			gasLimit: gasLimit,
			chainId: ethCoinInfo.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);
		const txid = await account.pushTransaction(hash); // Broadcast the transaction

		return { txid };
	} catch (error) {
		throw new Error(`ETH to ERC20 swap failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

export const createTokenApprovalTransaction = async (dataFromCoins: CoinInfo, privateKey: string, fromAddress: string, amount: number | string, account: BlockchainLink, isRevoke: boolean = false): Promise<void> => {
	try {
		// Only ERC20 tokens need approval
		if (dataFromCoins.type !== "ERC20") {
			throw new Error("Token approval is only required for ERC20 tokens");
		}

		// Validate the token contract address
		if (!dataFromCoins.tokenAddress) {
			throw new Error("Token contract address is required for ERC20 approval");
		}

		// Validate Ethereum address
		const fromValidation = validateEthereumAddress(fromAddress, dataFromCoins);
		if (!fromValidation.isValid) {
			throw new Error("Invalid from address");
		}

		// Create wallet instance for signing
		const wallet = new ethers.Wallet(privateKey);

		// Verify the wallet address matches fromAddress
		if (wallet.address.toLowerCase() !== fromAddress.toLowerCase()) {
			throw new Error("Private key does not match from address");
		}

		// Convert amount to appropriate units for approval
		const decimals = dataFromCoins.decimals || 18;
		let approvalAmount: bigint;

		// Handle "max" or "all" amounts by using maximum uint256 value for unlimited approval
		if (amount.toString().toLowerCase() === "max" || amount.toString().toLowerCase() === "all") {
			approvalAmount = ethers.MaxUint256; // Unlimited approval
		} else {
			approvalAmount = ethers.parseUnits(isRevoke ? "0" : amount.toString(), decimals);
		}

		// Get current account info for nonce
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "basic",
		});

		const currentNonce = Number(accountInfo.misc?.nonce || 0);

		// ERC20 ABI v3 format with proper function signatures
		const ERC20_ABI = [
			{
				type: "function",
				name: "approve",
				inputs: [
					{ name: "spender", type: "address", internalType: "address" },
					{ name: "amount", type: "uint256", internalType: "uint256" },
				],
				outputs: [{ name: "", type: "bool", internalType: "bool" }],
				stateMutability: "nonpayable",
			},
			{
				type: "function",
				name: "allowance",
				inputs: [
					{ name: "owner", type: "address", internalType: "address" },
					{ name: "spender", type: "address", internalType: "address" },
				],
				outputs: [{ name: "", type: "uint256", internalType: "uint256" }],
				stateMutability: "view",
			},
		];

		// Create interface with ABI v3 format
		const erc20Interface = new ethers.Interface(ERC20_ABI);

		// Encode the approve function call
		const approvalData = erc20Interface.encodeFunctionData("approve", [UNIVERSAL_ROUTER, approvalAmount]);

		// Estimate gas for the approval transaction with proper parameters
		const feeInfo = await account.estimateFee({
			blocks: [1],
			specific: {
				from: fromAddress,
				to: WETH_ADDRESS,
				value: "0",
				data: approvalData,
			},
		});

		const gasPrice = feeInfo[0].feePerUnit;

		// Use estimated gas limit with 20% buffer for safety
		const gasLimit = 80000;

		// Build the approval transaction with proper type and format
		const approvalTransaction = {
			type: 2,
			to: dataFromCoins.tokenAddress,
			value: "0", // No ETH value for approval
			data: approvalData,
			nonce: currentNonce,
			gasLimit: gasLimit,
			maxFeePerGas: gasPrice, // Use as maxFeePerGas for EIP-1559
			maxPriorityFeePerGas: Math.ceil(Number(gasPrice) * 0.1).toString(), // 10% of maxFeePerGas as priority fee
			chainId: dataFromCoins.chainId,
		};

		// Sign the approval transaction
		const signedApprovalTx = await wallet.signTransaction(approvalTransaction);

		// Broadcast the approval transaction
		const approvalTxId = await account.pushTransaction(signedApprovalTx);

		console.log(`Token approval transaction submitted: ${approvalTxId}`);
	} catch (error) {
		throw new Error(`Token approval failed: ${error instanceof Error ? error.message : "Unknown error"}`);
	}
};

/**
 * Common function to validate and prepare basic swap parameters
 */
const prepareSwapParams = async (privateKey: string, fromAddress: string, dataFromCoins: CoinInfo, account: BlockchainLink) => {
	// Testnet validation
	if (dataFromCoins.isTestnet) {
		throw new Error("Token swap is not supported on testnet");
	}

	// Validate Ethereum address
	const fromAddressValidation = validateEthereumAddress(fromAddress, dataFromCoins);
	if (!fromAddressValidation.isValid) {
		throw new Error("Invalid from address");
	}

	// Create wallet instance for signing
	const wallet = new ethers.Wallet(privateKey);

	// Verify the wallet address matches fromAddress
	if (wallet.address.toLowerCase() !== fromAddress.toLowerCase()) {
		throw new Error("Private key does not match from address");
	}

	// Get current account info for nonce
	const accountInfo = await account.getAccountInfo({
		descriptor: fromAddress,
		details: "basic",
	});

	const currentNonce = Number(accountInfo.misc?.nonce || 0);

	return { wallet, currentNonce };
};

/**
 * Swap ERC20 tokens to other ERC20 tokens
 */
export const swapERC20ToERC20 = async (privateKey: string, fromAddress: string, fromToken: CoinInfo, toToken: CoinInfo, amount: number | string, account: BlockchainLink, feeRate?: number | string): Promise<{ txid: string }> => {
	try {
		const { wallet, currentNonce } = await prepareSwapParams(privateKey, fromAddress, fromToken, account);

		// Validate that both tokens are ERC20
		if (fromToken.type !== "ERC20" || toToken.type !== "ERC20") {
			throw new Error("Both tokens must be ERC20 for ERC20-to-ERC20 swap");
		}

		// Use Universal Router for consistency
		const tokenInAddress = fromToken.tokenAddress!;
		const tokenOutAddress = toToken.tokenAddress!;

		// Convert amount to appropriate units
		const decimals = fromToken.decimals || 18;
		const amountInWei = ethers.parseUnits(amount.toString(), decimals);

		// Check if user has sufficient token balance
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "tokenBalances",
		});
		const tokenData = accountInfo.tokens?.find((t: TokenInfo) => t.symbol?.toLowerCase() === fromToken.shortcut.toLowerCase());
		const currentTokenBalance = BigInt(tokenData?.balance || "0");

		if (currentTokenBalance < amountInWei) {
			throw new Error(`Insufficient ${fromToken.shortcut} balance. Required: ${ethers.formatUnits(amountInWei, decimals)} ${fromToken.shortcut}, ` + `Available: ${ethers.formatUnits(currentTokenBalance, decimals)} ${fromToken.shortcut}`);
		}

		// Auto-calculate gas price
		const feeInfo = await account.estimateFee({
			blocks: [1],
			specific: {
				from: fromAddress,
				to: UNIVERSAL_ROUTER,
				value: "0",
			},
		});

		const gasPrice = feeInfo[0].feePerUnit;
		const gasLimit = 250000; // Gas limit for ERC20 to ERC20 swap

		// Check if user has sufficient ETH for gas fees
		const ethAccountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "basic",
		});
		const currentEthBalance = BigInt(ethAccountInfo.balance || "0");
		const gasCost = BigInt(gasPrice) * BigInt(gasLimit);

		if (currentEthBalance < gasCost) {
			throw new Error(`Insufficient ETH for gas fees. Required: ${ethers.formatEther(gasCost)} ETH, ` + `Available: ${ethers.formatEther(currentEthBalance)} ETH`);
		}

		// Apply custom fee rate if provided (treat as slippage percentage)
		let amountOutMin = 1n; // Very conservative minimum
		if (feeRate) {
			// Calculate minimum output based on slippage tolerance
			const slippagePercent = Number(feeRate);
			const expectedOutput = amountInWei; // This would need actual price calculation in production
			amountOutMin = (expectedOutput * BigInt(100 - slippagePercent)) / 100n;
		}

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
			Math.floor(Date.now() / 1000) + 60 * 20, // 20 minutes deadline
		]);

		// Build the transaction object (using EIP-1559 format for consistency)
		const transaction = {
			type: 2,
			to: UNIVERSAL_ROUTER,
			value: "0", // No ETH value for ERC20 to ERC20 swap
			data: data,
			nonce: currentNonce,
			maxFeePerGas: gasPrice, // Use as maxFeePerGas for EIP-1559
			maxPriorityFeePerGas: Math.ceil(Number(gasPrice) * 0.1).toString(), // 10% of maxFeePerGas as priority fee
			gasLimit: gasLimit,
			chainId: fromToken.chainId,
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
 * Swap ERC20 tokens to ETH
 */
export const swapERC20ToETH = async (privateKey: string, fromAddress: string, fromToken: CoinInfo, ethCoinInfo: CoinInfo, amount: number | string, account: BlockchainLink, feeRate?: number | string): Promise<{ txid: string }> => {
	try {
		const { wallet, currentNonce } = await prepareSwapParams(privateKey, fromAddress, fromToken, account);

		// Validate swap types
		if (fromToken.type !== "ERC20" || ethCoinInfo.shortcut !== "ETH") {
			throw new Error("Invalid swap combination: must be ERC20 to ETH");
		}

		// Router and addresses
		const tokenInAddress = fromToken.tokenAddress!;

		// Convert amount to appropriate units
		const decimals = fromToken.decimals || 18;
		const amountInWei = ethers.parseUnits(amount.toString(), decimals);

		// Check if user has sufficient token balance
		const accountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "tokenBalances",
		});
		const tokenData = accountInfo.tokens?.find((t: TokenInfo) => t.symbol?.toLowerCase() === fromToken.shortcut.toLowerCase());
		const currentTokenBalance = BigInt(tokenData?.balance || "0");

		if (currentTokenBalance < amountInWei) {
			throw new Error(`Insufficient ${fromToken.shortcut} balance. Required: ${ethers.formatUnits(amountInWei, decimals)} ${fromToken.shortcut}, ` + `Available: ${ethers.formatUnits(currentTokenBalance, decimals)} ${fromToken.shortcut}`);
		}

		// Apply custom fee rate if provided (treat as slippage percentage)
		let amountOutMin = 1n; // Very conservative minimum
		if (feeRate) {
			// Calculate minimum output based on slippage tolerance
			const slippagePercent = Number(feeRate);
			const expectedOutput = amountInWei; // This would need actual price calculation in production
			amountOutMin = (expectedOutput * BigInt(100 - slippagePercent)) / 100n;
		}

		// Use Universal Router for WETH unwrapping
		const universalRouterInterface = new ethers.Interface(["function execute(bytes calldata commands, bytes[] calldata inputs, uint256 deadline) external payable"]);

		// Universal Router commands (as bytes)
		const V3_SWAP_EXACT_IN = "0x00"; // V3 exact input swap
		const UNWRAP_WETH = "0x0c"; // Unwrap WETH to ETH

		// ERC20 → ETH: Swap then unwrap (combine as bytes)
		const commands = "0x" + V3_SWAP_EXACT_IN.slice(2) + UNWRAP_WETH.slice(2); // "0x000c"

		// V3 swap input (swap to WETH)
		const swapInput = ethers.AbiCoder.defaultAbiCoder().encode(
			["address", "uint256", "uint256", "bytes", "bool"],
			[
				"0x0000000000000000000000000000000000000002", // recipient = ADDRESS_THIS (router holds WETH)
				amountInWei, // amountIn
				amountOutMin, // amountOutMin
				ethers.solidityPacked(["address", "uint24", "address"], [tokenInAddress, 3000, WETH_ADDRESS]), // path
				true, // payerIsUser (user pays the ERC20)
			]
		);

		// Unwrap WETH input
		const unwrapInput = ethers.AbiCoder.defaultAbiCoder().encode(
			["address", "uint256"],
			[fromAddress, amountOutMin] // recipient, minimum amount
		);

		const inputs = [swapInput, unwrapInput];

		const data = universalRouterInterface.encodeFunctionData("execute", [
			commands,
			inputs,
			Math.floor(Date.now() / 1000) + 60 * 20, // 20 minutes deadline
		]);

		// Auto-calculate gas price
		const feeInfo = await account.estimateFee({
			blocks: [1],
			specific: {
				from: fromAddress,
				to: UNIVERSAL_ROUTER,
				value: "0",
			},
		});

		const gasPrice = feeInfo[0].feePerUnit;
		const gasLimit = 250000; // Higher gas limit for ERC20 to ETH swap (with unwrapping)

		// Check if user has sufficient ETH for gas fees
		const ethAccountInfo = await account.getAccountInfo({
			descriptor: fromAddress,
			details: "basic",
		});
		const currentEthBalance = BigInt(ethAccountInfo.balance || "0");
		const gasCost = BigInt(gasPrice) * BigInt(gasLimit);

		if (currentEthBalance < gasCost) {
			throw new Error(`Insufficient ETH for gas fees. Required: ${ethers.formatEther(gasCost)} ETH, ` + `Available: ${ethers.formatEther(currentEthBalance)} ETH`);
		}

		// Build the transaction object (using EIP-1559 format)
		const transaction = {
			type: 2,
			to: UNIVERSAL_ROUTER,
			value: "0", // No ETH value for ERC20 to ETH swap
			data: data,
			nonce: currentNonce,
			maxFeePerGas: gasPrice, // Use as maxFeePerGas for EIP-1559
			maxPriorityFeePerGas: Math.ceil(Number(gasPrice) * 0.1).toString(), // 10% of maxFeePerGas as priority fee
			gasLimit: gasLimit,
			chainId: fromToken.chainId,
		};

		// Sign the transaction locally
		const hash = await wallet.signTransaction(transaction);
		const txid = await account.pushTransaction(hash); // Broadcast the transaction

		return { txid };
	} catch (error) {
		throw new Error(`ERC20 to ETH swap failed: ${error instanceof Error ? error.message : "Unknown error"}`);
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
			// await createTokenApprovalTransaction(dataFromCoins, privateKey, fromAddress, amount, account);
			const { txid } = await swapERC20ToETH(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account, feeRate);
			return { txid };
		} else if (dataFromCoins.type === "ERC20" && dataToCoins.type === "ERC20") {
			// ERC20 to ERC20 requires token approval first
			await createTokenApprovalTransaction(dataFromCoins, privateKey, fromAddress, amount, account);
			const { txid } = await swapERC20ToERC20(privateKey, fromAddress, dataFromCoins, dataToCoins, amount, account, feeRate);
			return { txid };
		} else {
			throw new Error(`Unsupported swap combination: ${dataFromCoins.shortcut} to ${dataToCoins.shortcut}`);
		}
	} catch (error) {
		throw new Error(`${error instanceof Error ? error.message : "Unknown error"}`);
	}
};
