import { formatTokenAmount } from "./token.utils.js";

/**
 * Maximum number of inputs (UTXOs) a single MNEE transfer transaction may spend.
 */
export const MAX_UTXOS_PER_TX = 250;

export interface TooManyUtxosDetails {
  /** Total tokens the transaction must spend, including the fee (satoshi units) */
  amountNeeded: number;
  /** Total tokens held by the source address (satoshi units) */
  totalAvailable: number;
  /** Number of spendable UTXOs held by the source address */
  utxoCount: number;
  /** Most the address can spend in one tx using its largest UTXOs (satoshi units) */
  maxSpendable: number;
  /** Most the recipient can receive in one tx when the sender pays the fee on top (satoshi units) */
  maxNetToRecipient: number;
  /** Most the recipient can receive in one tx when the fee is deducted from the amount (satoshi units) */
  maxGrossToRecipient: number;
  /** The per-transaction input limit */
  maxInputs: number;
}

/**
 * Thrown when the funds are sufficient overall, but cannot be spent in a single
 * transaction because that would need more than MAX_UTXOS_PER_TX inputs.
 * Amounts in `details` are in satoshi-like units (5 decimals).
 */
export class TooManyUtxosError extends Error {
  public readonly details: TooManyUtxosDetails;

  constructor(details: TooManyUtxosDetails) {
    super(TooManyUtxosError.buildMessage(details));
    this.name = "TooManyUtxosError";
    this.details = details;
  }

  private static buildMessage(d: TooManyUtxosDetails): string {
    return (
      `Cannot send ${formatTokenAmount(d.amountNeeded)} (including fee) in a single transaction. ` +
      `The source address holds ${formatTokenAmount(d.totalAvailable)} across ${d.utxoCount} UTXOs, ` +
      `but a transaction can spend at most ${d.maxInputs} UTXOs, which covers ` +
      `${formatTokenAmount(d.maxSpendable)} at most. ` +
      `The most the recipient can receive in one transaction is ` +
      `${formatTokenAmount(d.maxNetToRecipient)} (fee paid on top) or ` +
      `${formatTokenAmount(d.maxGrossToRecipient)} (fee deducted from the amount). ` +
      `Send a smaller amount, or split the transfer into several transactions of that size or less.`
    );
  }
}
