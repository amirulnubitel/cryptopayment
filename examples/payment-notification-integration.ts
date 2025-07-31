#!/usr/bin/env node

/**
 * Transaction Notification Integration Example
 *
 * This example demonstrates how to integrate real-time transaction notifications
 * into your application using the coinlib-sdk balance monitor functionality.
 *
 * Features:
 * - Real-time payment monitoring across multiple cryptocurrencies
 * - Real-time new block notifications for supported networks
 * - Type-safe interfaces for payment and block notifications
 * - E-commerce integration examples
 * - Proper error handling and validation
 * - Event-driven architecture
 *
 * Security Notes:
 * - Never hardcode seeds in production - use environment variables
 * - Validate all inputs before processing
 * - Use secure random seed generation
 * - Consider rate limiting for payment processing
 */

import { CoinPayments, NetworkType, BalanceActivity, BalanceResult, PaymentsInterface, TransactionHistoryItem, TransactionHistoryResult, SupportedCoinPaymentsSymbol, GetTransactionHistoryOptions, TransactionStatus, FeeLevel, CoinSupportInfo, bip39 } from "../packages/coinlib/index.js";
import { EventEmitter } from "events";

// Payment interface for type safety
interface PaymentNotification {
	orderId?: string;
	coin: SupportedCoinPaymentsSymbol;
	address: string;
	amount: string;
	transactionId: string;
	confirmations: number;
	isConfirmed: boolean;
	timestamp: Date;
	extraId?: string;
	rawTransaction?: any;
}

// Block notification interface
interface BlockNotification {
	coin: SupportedCoinPaymentsSymbol;
	height: number;
	hash: string;
	timestamp: Date;
}

// Order information interface
interface OrderInfo {
	orderId: string;
	coin: SupportedCoinPaymentsSymbol;
	amount: string;
	address: string;
	status: "waiting_payment" | "payment_received" | "payment_confirmed" | "completed" | "expired";
	createdAt: Date;
	updatedAt?: Date;
	lastPayment?: PaymentNotification;
}

// Simple payment processor that listens for incoming transactions
class PaymentProcessor extends EventEmitter {
	private coinPayments: CoinPayments;
	private monitoredAddresses: Map<string, { coin: SupportedCoinPaymentsSymbol; address: string; orderId?: string }> = new Map();
	private balanceMonitors: Map<string, any> = new Map();
	private blockSubscriptions: Set<SupportedCoinPaymentsSymbol> = new Set();

	constructor(network: NetworkType, seed: string) {
		super();
		this.coinPayments = new CoinPayments({ network, seed });
	}

	/**
	 * Get CoinPayments instance for external use
	 */
	public getCoinPayments(): CoinPayments {
		return this.coinPayments;
	}

	/**
	 * Validate if a coin is supported
	 */
	public validateCoin(coin: SupportedCoinPaymentsSymbol): void {
		const supportedCoins = this.coinPayments.isNetworkConfigured(coin);
		if (!supportedCoins) {
			throw new Error(`Cannot validate address for unsupported coin: ${coin}`);
		}
	}

	/**
	 * Add an address to monitor for incoming payments
	 */
	async addPaymentAddress(coin: SupportedCoinPaymentsSymbol, address: string, orderId?: string): Promise<void> {
		try {
			// Validate coin
			this.validateCoin(coin);

			console.log(`🔍 Monitoring ${coin} address: ${address} ${orderId ? `(Order: ${orderId})` : ""}`);

			const key = `${coin}-${address}`;
			this.monitoredAddresses.set(key, { coin, address, orderId });

			// Check if we already have a monitor for this coin
			if (!this.balanceMonitors.has(coin)) {
				const payments = this.coinPayments.forNetwork(coin);

				// Get the payments factory for this coin
				const factory = CoinPayments.getFactory(coin);

				// Check if balance monitor is supported
				if (!factory.hasBalanceMonitor) {
					throw new Error(`${coin} does not support real-time notifications`);
				}

				// Create balance monitor using the same config as payments
				const config = payments.getFullConfig();
				const balanceMonitor = factory.newBalanceMonitor(config);

				// Initialize the balance monitor
				await balanceMonitor.init();

				// Set up activity listener for this coin
				balanceMonitor.onBalanceActivity((activities: BalanceActivity[], rawTx?: any) => {
					this.handlePaymentActivity(coin, activities, rawTx);
				});

				this.balanceMonitors.set(coin, balanceMonitor);
			}

			// Subscribe to the address
			const monitor = this.balanceMonitors.get(coin);
			await monitor.subscribeAddresses([address]);
		} catch (error) {
			console.error(`❌ Failed to add payment address ${coin}:${address}`, error);
			throw error;
		}
	}

	/**
	 * Remove an address from monitoring
	 */
	async removePaymentAddress(coin: SupportedCoinPaymentsSymbol, address: string): Promise<void> {
		const key = `${coin}-${address}`;
		this.monitoredAddresses.delete(key);

		// Note: Most balance monitors don't support unsubscribing individual addresses
		// You may need to restart the monitor with the remaining addresses
		console.log(`🔕 Stopped monitoring ${coin} address: ${address}`);
	}

	/**
	 * Subscribe to new block notifications for a specific coin
	 */
	async subscribeNewBlock(coin: SupportedCoinPaymentsSymbol): Promise<void> {
		try {
			// Validate coin
			this.validateCoin(coin);

			// Check if already subscribed
			if (this.blockSubscriptions.has(coin)) {
				console.log(`📦 Already subscribed to ${coin} blocks`);
				return;
			}

			console.log(`🔗 Subscribing to ${coin} new block notifications...`);

			// Check if we already have a monitor for this coin
			if (!this.balanceMonitors.has(coin)) {
				const payments = this.coinPayments.forNetwork(coin);
				const factory = CoinPayments.getFactory(coin);

				// Check if balance monitor is supported
				if (!factory.hasBalanceMonitor) {
					throw new Error(`${coin} does not support real-time notifications`);
				}

				// Create balance monitor using the same config as payments
				const config = payments.getFullConfig();
				const balanceMonitor = factory.newBalanceMonitor(config);

				// Initialize the balance monitor
				await balanceMonitor.init();

				// Set up activity listener for this coin
				balanceMonitor.onBalanceActivity((activities: BalanceActivity[], rawTx?: any) => {
					this.handlePaymentActivity(coin, activities, rawTx);
				});

				this.balanceMonitors.set(coin, balanceMonitor);
			}

			const monitor = this.balanceMonitors.get(coin);

			// Check if the monitor supports block subscriptions
			if (typeof monitor.subscribeNewBlock !== "function") {
				throw new Error(`${coin} balance monitor does not support block subscriptions`);
			}

			// Subscribe to new blocks
			await monitor.subscribeNewBlock((blockInfo: { height: number; hash: string }) => {
				this.handleNewBlock(coin, blockInfo);
			});

			this.blockSubscriptions.add(coin);
			console.log(`✅ Successfully subscribed to ${coin} new block notifications`);
		} catch (error) {
			console.error(`❌ Failed to subscribe to ${coin} blocks:`, error);
			throw error;
		}
	}

	/**
	 * Unsubscribe from new block notifications for a specific coin
	 */
	async unsubscribeNewBlock(coin: SupportedCoinPaymentsSymbol): Promise<void> {
		if (this.blockSubscriptions.has(coin)) {
			this.blockSubscriptions.delete(coin);
			console.log(`🔕 Unsubscribed from ${coin} block notifications`);
		}
	}

	/**
	 * Handle incoming payment activity
	 */
	private handlePaymentActivity(coin: SupportedCoinPaymentsSymbol, activities: BalanceActivity[], rawTx?: any): void {
		for (const activity of activities) {
			const key = `${coin}-${activity.address}`;
			const paymentInfo = this.monitoredAddresses.get(key);

			if (!paymentInfo) {
				// This address is not being monitored (shouldn't happen)
				continue;
			}

			// Only process incoming payments
			if (activity.type === "in") {
				const payment: PaymentNotification = {
					orderId: paymentInfo.orderId,
					coin: coin,
					address: activity.address,
					amount: activity.amount,
					transactionId: activity.externalId,
					confirmations: activity.confirmations || 0,
					isConfirmed: (activity.confirmations || 0) > 0,
					timestamp: new Date(),
					extraId: activity.extraId || undefined, // For coins like XRP that use destination tags
					rawTransaction: rawTx,
				};

				console.log(`💰 Payment received!`);
				console.log(`   📦 Order: ${payment.orderId || "N/A"}`);
				console.log(`   🪙 Coin: ${payment.coin}`);
				console.log(`   💵 Amount: ${payment.amount}`);
				console.log(`   🆔 TX: ${payment.transactionId}`);
				console.log(`   🔢 Confirmations: ${payment.confirmations}`);

				// Emit payment event for application logic
				this.emit("payment", payment);

				// Emit confirmation event when payment is confirmed
				if (payment.isConfirmed) {
					this.emit("paymentConfirmed", payment);
				}
			}
		}
	}

	/**
	 * Handle new block notifications
	 */
	private handleNewBlock(coin: SupportedCoinPaymentsSymbol, blockInfo: { height: number; hash: string }): void {
		const blockNotification: BlockNotification = {
			coin: coin,
			height: blockInfo.height,
			hash: blockInfo.hash,
			timestamp: new Date(),
		};

		console.log(`📦 New ${coin} block!`);
		console.log(`🔢 Height: ${blockNotification.height}`);
		console.log(`🆔 Hash: ${blockNotification.hash}`);

		// Emit block event for application logic
		this.emit("newBlock", blockNotification);
	}

	/**
	 * Cleanup all monitors
	 */
	async cleanup(): Promise<void> {
		console.log("🔌 Cleaning up payment monitors...");

		for (const [coin, monitor] of this.balanceMonitors) {
			try {
				await monitor.destroy();
			} catch (error) {
				console.error(`Error cleaning up ${coin} monitor:`, error);
			}
		}

		this.balanceMonitors.clear();
		this.monitoredAddresses.clear();
		this.blockSubscriptions.clear();
	}

	/**
	 * Get status of all monitored addresses
	 */
	getMonitoringStatus(): Array<{ coin: SupportedCoinPaymentsSymbol; address: string; orderId?: string }> {
		return Array.from(this.monitoredAddresses.values());
	}

	/**
	 * Get status of block subscriptions
	 */
	getBlockSubscriptionStatus(): SupportedCoinPaymentsSymbol[] {
		return Array.from(this.blockSubscriptions);
	}
}

// Example usage
async function example() {
	console.log("💳 Payment Processor Example");
	console.log("═".repeat(40));

	// For production, use: PaymentUtils.generateSecureSeed() or load from secure environment
	const testSeed = "expand cotton side explain height property coil quality honey inhale demise now";

	// Validate seed before using (optional but recommended)
	if (!PaymentUtils.validateSeed(testSeed)) {
		throw new Error("Invalid BIP39 mnemonic seed");
	}

	// Initialize payment processor for testnet
	const processor = new PaymentProcessor(NetworkType.Mainnet, testSeed);

	// Set up event listeners
	processor.on("payment", (payment: PaymentNotification) => {
		console.log(`🔔 New payment notification:`, payment);

		// Your application logic here:
		// - Update order status
		// - Send email notification
		// - Update inventory
		// - Trigger webhooks
		handlePaymentReceived(payment);
	});

	processor.on("paymentConfirmed", (payment: PaymentNotification) => {
		console.log(`✅ Payment confirmed:`, payment);

		// Your application logic for confirmed payments:
		// - Release goods/services
		// - Update final payment status
		// - Send confirmation email
		handlePaymentConfirmed(payment);
	});

	processor.on("newBlock", (block: BlockNotification) => {
		console.log(`🆕 New block notification:`, block);

		// Your application logic for new blocks:
		// - Update confirmation counts for pending transactions
		// - Trigger reorg detection
		// - Update blockchain sync status
		// - Calculate network hash rate/difficulty changes
		handleNewBlock(block);
	});

	try {
		// Add some addresses to monitor
		// NOTE: These are example addresses for testnet - replace with actual addresses for production
		await processor.addPaymentAddress("BTC", "bc1qxmp757urg4tqxfrhcl9h3svnqpahdt9lw257ra", "ORDER-123");

		// Subscribe to new block notifications for Bitcoin
		await processor.subscribeNewBlock("BTC");

		console.log("🚀 Payment monitoring started!");
		console.log("� Block monitoring started!");
		console.log("�💡 Send transactions to the monitored addresses to see notifications");
		console.log("🔗 New blocks will trigger block notifications");

		// Monitor for 2 minutes
		// await new Promise((resolve) => setTimeout(resolve, 120000));
	} finally {
		// await processor.cleanup();
	}

	console.log("✅ Payment monitoring example completed!");
}

// Mock application handlers
function handlePaymentReceived(payment: PaymentNotification): void {
	// Simulate application logic
	console.log(`📝 Processing order ${payment.orderId}...`);

	// Example: Update database
	// await updateOrderStatus(payment.orderId, 'payment_received');

	// Example: Send notification
	// await sendPaymentNotification(payment);

	// Example: Log for audit
	// await logPaymentEvent(payment);
}

function handlePaymentConfirmed(payment: PaymentNotification): void {
	// Simulate confirmation logic
	console.log(`🎉 Order ${payment.orderId} payment confirmed!`);

	// Example: Fulfill order
	// await fulfillOrder(payment.orderId);

	// Example: Send confirmation
	// await sendConfirmationEmail(payment);
}

function handleNewBlock(block: BlockNotification): void {
	// Simulate block processing logic
	console.log(`🧱 Processing new ${block.coin} block ${block.height}...`);

	// Example: Update confirmation counts
	// await updatePendingTransactionConfirmations(block);

	// Example: Check for reorgs
	// await checkForReorganization(block);

	// Example: Update network stats
	// await updateNetworkStatistics(block);

	// Example: Trigger periodic tasks
	// if (block.height % 10 === 0) {
	//     await performPeriodicMaintenance();
	// }
}

// E-commerce integration example
class ECommercePaymentMonitor {
	private processor: PaymentProcessor;
	private orders: Map<string, OrderInfo> = new Map();

	constructor(network: NetworkType) {
		this.processor = new PaymentProcessor(network, process.env.PAYMENT_SEED || "test-seed");

		// Set up block monitoring to update confirmation counts
		this.processor.on("newBlock", (block: BlockNotification) => {
			this.handleNewBlock(block);
		});
	}

	/**
	 * Create a new payment order
	 */
	async createPaymentOrder(orderId: string, coin: SupportedCoinPaymentsSymbol, amount: string): Promise<{ address: string; qrCode?: string }> {
		try {
			// Validate inputs
			if (!orderId || !coin || !amount) {
				throw new Error("Missing required parameters: orderId, coin, or amount");
			}

			if (this.orders.has(orderId)) {
				throw new Error(`Order ${orderId} already exists`);
			}

			// Validate coin using the processor's validation
			this.processor.validateCoin(coin);

			// Generate a payment address for this order
			const coinPayments = this.processor.getCoinPayments();
			const payments = coinPayments.forNetwork(coin);
			const payport = await payments.getPayport(0); // Use index 0 for simplicity

			const order: OrderInfo = {
				orderId,
				coin,
				amount,
				address: payport.address,
				status: "waiting_payment",
				createdAt: new Date(),
			};

			this.orders.set(orderId, order);

			// Start monitoring this address
			await this.processor.addPaymentAddress(coin, payport.address, orderId);

			// Set up payment handlers
			this.processor.on("payment", (payment: PaymentNotification) => {
				if (payment.orderId === orderId) {
					this.updateOrderStatus(orderId, "payment_received", payment);
				}
			});

			this.processor.on("paymentConfirmed", (payment: PaymentNotification) => {
				if (payment.orderId === orderId) {
					this.updateOrderStatus(orderId, "payment_confirmed", payment);
				}
			});

			return {
				address: payport.address,
				// qrCode: generateQRCode(payport.address, amount, coin)
			};
		} catch (error) {
			console.error(`❌ Failed to create payment order ${orderId}:`, error);
			throw error;
		}
	}

	private updateOrderStatus(orderId: string, status: OrderInfo["status"], payment?: PaymentNotification): void {
		const order = this.orders.get(orderId);
		if (order) {
			order.status = status;
			order.lastPayment = payment;
			order.updatedAt = new Date();

			console.log(`📋 Order ${orderId} status updated: ${status}`);

			// Trigger business logic based on status
			switch (status) {
				case "payment_received":
					this.handlePaymentReceived(order);
					break;
				case "payment_confirmed":
					this.handlePaymentConfirmed(order);
					break;
			}
		}
	}

	private handlePaymentReceived(order: OrderInfo): void {
		console.log(`💰 Payment received for order ${order.orderId}`);
		// Send email to customer
		// Update inventory
		// Notify fulfillment team
	}

	private handlePaymentConfirmed(order: OrderInfo): void {
		console.log(`✅ Payment confirmed for order ${order.orderId}`);
		// Process shipment
		// Send tracking information
		// Update accounting system
	}

	private handleNewBlock(block: BlockNotification): void {
		console.log(`📦 New ${block.coin} block ${block.height} - updating order confirmations`);

		// Update confirmation counts for all pending orders using this coin
		for (const [orderId, order] of this.orders) {
			if (order.coin === block.coin && order.lastPayment && !order.lastPayment.isConfirmed) {
				// In a real implementation, you would fetch the current confirmation count
				// from the blockchain and update the order accordingly
				console.log(`🔄 Checking confirmations for order ${orderId} payment ${order.lastPayment.transactionId}`);
			}
		}
	}

	async cleanup(): Promise<void> {
		await this.processor.cleanup();
	}
}

// Utility functions for secure payment processing
class PaymentUtils {
	/**
	 * Generate a secure BIP39 mnemonic seed
	 */
	static generateSecureSeed(): string {
		return bip39.generateMnemonic(256); // 24-word mnemonic for maximum security
	}

	/**
	 * Validate a BIP39 mnemonic
	 */
	static validateSeed(mnemonic: string): boolean {
		return bip39.validateMnemonic(mnemonic);
	}

	/**
	 * Generate a unique order ID
	 */
	static generateOrderId(prefix: string = "ORDER"): string {
		const timestamp = Date.now();
		const random = Math.random().toString(36).substring(2, 8);
		return `${prefix}-${timestamp}-${random}`.toUpperCase();
	}
}

// Run example if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
	example().catch((error) => {
		console.error("❌ Example failed:", error);
		process.exit(1);
	});
}

export { PaymentProcessor, ECommercePaymentMonitor, PaymentUtils, PaymentNotification, BlockNotification, OrderInfo };
