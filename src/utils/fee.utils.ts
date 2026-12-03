export interface FeeTier {
  min: number;
  max: number;
  fee: number;
}

/**
 * Largest amount the recipient can receive in one transaction when the transaction
 * can spend at most `cap` in total (all amounts in satoshi-like units).
 *
 * The fee is a step function of the transferred amount, so the best amount is not
 * necessarily `cap - fee(cap)`: just below a tier boundary the fee is lower. For each
 * tier we take the largest amount that still fits (clamped to the tier's upper bound)
 * and keep the best result across tiers.
 *
 * @param cap Most that can be spent in one transaction (satoshi units)
 * @param tiers Fee tiers from the cosigner config
 * @returns `net` - max recipient amount when the fee is paid on top of the amount
 *          (amount + fee <= cap); `gross` - max recipient amount when the fee is
 *          deducted from the amount (amount <= cap, recipient gets amount - fee).
 *          0 when no amount fits.
 */
export function computeRecipientMaxima(
  cap: number,
  tiers: FeeTier[],
): { net: number; gross: number } {
  let net = 0;
  let gross = 0;

  for (const t of tiers) {
    // Fee on top: largest n in [t.min, t.max] with n + t.fee <= cap
    const n = Math.min(t.max, cap - t.fee);
    if (n >= t.min && n > 0) {
      net = Math.max(net, n);
    }

    // Fee deducted: largest gross g in [t.min, t.max] with g <= cap; recipient gets g - t.fee
    const g = Math.min(t.max, cap);
    if (g >= t.min && g - t.fee > 0) {
      gross = Math.max(gross, g - t.fee);
    }
  }

  return { net, gross };
}
