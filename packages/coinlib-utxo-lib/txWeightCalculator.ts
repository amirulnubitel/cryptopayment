import { OUTPUT_SCRIPT_LENGTH } from "../coinlib-utxo-lib/coinselect/coinselectUtils";

// transaction header size: 4 byte version
const _TXSIZE_HEADER = 4;
// transaction footer size: 4 byte lock time
const _TXSIZE_FOOTER = 4;
// transaction segwit overhead 2 (marker, flag)
const _TXSIZE_SEGWIT_OVERHEAD = 2;

// transaction input size (without script): 32 prevhash, 4 idx, 4 sequence
const _TXSIZE_INPUT = 40;
// transaction output size (without script): 8 amount
const _TXSIZE_OUTPUT = 8;
// size of a pubkey
const _TXSIZE_PUBKEY = 33;
// average size of a DER signature (3 type bytes, 3 len bytes, 33 R, 32 S, 1 sighash)
const _TXSIZE_DER_SIGNATURE = 72;
// size of a Schnorr signature (32 R, 32 S, no sighash)
const _TXSIZE_SCHNORR_SIGNATURE = 64;
// size of a multiscript without pubkey (1 M, 1 N, 1 checksig)
const _TXSIZE_MULTISIGSCRIPT = 3;
// size of a p2wpkh script (1 version, 1 push, 20 hash)
const _TXSIZE_WITNESSPKHASH = 22;
// size of a p2wsh script (1 version, 1 push, 32 hash)
const _TXSIZE_WITNESSSCRIPT = 34;

const SCRIPT_TYPES = {
	p2pkh: "SPENDADDRESS",
	p2sh: "SPENDP2SHWITNESS",
	p2tr: "SPENDTAPROOT",
	p2wpkh: "SPENDWITNESS",
};

const SEGWIT_INPUT_SCRIPT_TYPES = new Set(["SPENDP2SHWITNESS", "SPENDWITNESS", "SPENDTAPROOT"]);
const NONSEGWIT_INPUT_SCRIPT_TYPES = new Set(["SPENDADDRESS", "SPENDMULTISIG"]);

function getVarIntSize(length: number) {
	if (length < 253) return 1;
	if (length < 65536) return 3;

	return 5;
}

function getOpPushSize(length: number) {
	if (length < 76) return 1;
	if (length < 256) return 2;
	if (length < 65536) return 3;

	return 5;
}

// protobuf.TxInputType
type Input = {
	script_type: string;
	multisig?: {
		// protobuf.MultisigRedeemScriptType
		nodes?: any[];
		pubkeys: any[];
		m: number;
	};
	witness?: Buffer[];
	ownership_proof?: any;
};

export class TxWeightCalculator {
	inputs_count = 0;
	outputs_count = 0;
	counter = 4 * (_TXSIZE_HEADER + _TXSIZE_FOOTER);
	segwit_inputs_count = 0;
	inputs: { length: number }[] = [];

	addInputByKey(type: keyof typeof SCRIPT_TYPES) {
		this.addInput({ script_type: SCRIPT_TYPES[type] });
	}

	private calculateMultisigScriptSize(input: Input): number {
		if (input.script_type === "SPENDTAPROOT") {
			throw new Error("Multisig not supported for Taproot yet");
		}
		const multisig = input.multisig!;
		const n = multisig.nodes ? multisig.nodes.length : multisig.pubkeys.length;
		const base_size = _TXSIZE_MULTISIGSCRIPT + n * (1 + _TXSIZE_PUBKEY);
		if (SEGWIT_INPUT_SCRIPT_TYPES.has(input.script_type)) {
			// For segwit multisig the script size is encoded in the witness; no non-witness script contribution.
			return 0;
		}
		const script_size = base_size + getOpPushSize(base_size);
		return 1 + multisig.m * (1 + _TXSIZE_DER_SIGNATURE) + script_size; // 1 = OP_FALSE bug
	}

	private calculateInputScriptSize(input: Input): number {
		if (input.multisig) {
			return this.calculateMultisigScriptSize(input);
		}
		if (input.script_type === "SPENDTAPROOT") {
			return 1 + _TXSIZE_SCHNORR_SIGNATURE;
		}
		return 1 + _TXSIZE_DER_SIGNATURE + 1 + _TXSIZE_PUBKEY;
	}

	private addSegwitCounters(input: Input, input_script_size: number): void {
		this.segwit_inputs_count += 1;
		if (input.script_type === "SPENDP2SHWITNESS") {
			// add script_sig size
			const p2sh_script = input.multisig ? _TXSIZE_WITNESSSCRIPT : _TXSIZE_WITNESSPKHASH;
			this.counter += 4 * (2 + p2sh_script);
		} else {
			this.counter += 4; // empty script_sig (1 byte)
		}
		this.counter += 1 + input_script_size; // discounted witness
	}

	private addExternalCounters(): void {
		// ownership_proof / script_sig / witness parsing is not yet implemented;
		// sizes default to 0 (unspendable external inputs are excluded from fee estimation).
		const witness_size = 0;
		const script_sig_size = 0;
		this.counter += 4 * (getVarIntSize(script_sig_size) + script_sig_size);
		this.counter += witness_size;
	}

	addInput(input: Input) {
		this.inputs_count += 1;
		const input_script_size = this.calculateInputScriptSize(input);

		this.counter += 4 * _TXSIZE_INPUT;

		if (NONSEGWIT_INPUT_SCRIPT_TYPES.has(input.script_type)) {
			const total_script_size = input_script_size + getVarIntSize(input_script_size);
			this.counter += 4 * total_script_size;
		} else if (SEGWIT_INPUT_SCRIPT_TYPES.has(input.script_type)) {
			this.addSegwitCounters(input, input_script_size);
		} else if (input.script_type === "EXTERNAL") {
			this.addExternalCounters();
		} else {
			throw new Error("unknown input script_type");
		}

		this.inputs.push({ length: input_script_size });
	}

	addOutputByKey(key: keyof typeof OUTPUT_SCRIPT_LENGTH) {
		this.addOutput({ length: OUTPUT_SCRIPT_LENGTH[key] });
	}

	addOutput(script: { length: number }) {
		this.outputs_count += 1;
		const script_size = getVarIntSize(script.length) + script.length;
		this.counter += 4 * (_TXSIZE_OUTPUT + script_size);
	}

	getTotal() {
		let total = this.counter;
		total += 4 * getVarIntSize(this.inputs_count);
		total += 4 * getVarIntSize(this.outputs_count);
		if (this.segwit_inputs_count) {
			total += _TXSIZE_SEGWIT_OVERHEAD;
			// add one byte of witness stack item count per non-segwit input
			total += this.inputs_count - this.segwit_inputs_count;
		}

		return total;
	}

	getVirtualBytes() {
		return Math.ceil(this.getTotal() / 4);
	}
}
