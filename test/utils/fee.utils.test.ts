import { describe, expect, it } from "@jest/globals";
import { computeRecipientMaxima } from "../../src/utils/fee.utils.js";

const tiers = [
  { min: 1, max: 1000, fee: 10 },
  { min: 1001, max: 1_000_000, fee: 100 },
];

// Exhaustive reference implementation over every possible amount
const bruteForce = (cap: number, t: typeof tiers) => {
  const feeFor = (a: number) =>
    t.find((x) => a >= x.min && a <= x.max)?.fee ?? Infinity;
  let net = 0;
  let gross = 0;
  for (let a = 1; a <= cap; a++) {
    if (a + feeFor(a) <= cap) net = Math.max(net, a);
    if (a - feeFor(a) > 0) gross = Math.max(gross, a - feeFor(a));
  }
  return { net, gross };
};

describe("computeRecipientMaxima", () => {
  it("handles a cap between a lower tier's max and the upper tier's fee (Copilot case)", () => {
    expect(computeRecipientMaxima(1050, tiers)).toEqual({
      net: 1000,
      gross: 990,
    });
  });

  it("uses the upper tier when the cap comfortably exceeds the boundary", () => {
    expect(computeRecipientMaxima(5000, tiers)).toEqual({
      net: 4900,
      gross: 4900,
    });
  });

  it("stays in the lower tier when the cap is below the boundary", () => {
    expect(computeRecipientMaxima(500, tiers)).toEqual({
      net: 490,
      gross: 490,
    });
  });

  it("handles caps exactly at tier boundaries", () => {
    expect(computeRecipientMaxima(1000, tiers)).toEqual({
      net: 990,
      gross: 990,
    });
    // 1000 + fee 10 fits exactly; sending above 1000 would cost fee 100 (gross best stays 990)
    expect(computeRecipientMaxima(1010, tiers)).toEqual({
      net: 1000,
      gross: 990,
    });
    expect(computeRecipientMaxima(1001, tiers)).toEqual({
      net: 991,
      gross: 990,
    });
  });

  it("returns 0 when nothing fits above the fee", () => {
    expect(computeRecipientMaxima(10, tiers)).toEqual({ net: 0, gross: 0 });
    expect(computeRecipientMaxima(5, tiers)).toEqual({ net: 0, gross: 0 });
    expect(computeRecipientMaxima(0, tiers)).toEqual({ net: 0, gross: 0 });
  });

  it("works with a single tier", () => {
    const single = [{ min: 1, max: 1_000_000, fee: 10 }];
    expect(computeRecipientMaxima(100, single)).toEqual({ net: 90, gross: 90 });
  });

  it("returns 0 for an empty tier list", () => {
    expect(computeRecipientMaxima(100, [])).toEqual({ net: 0, gross: 0 });
  });

  it("matches an exhaustive search for every cap", () => {
    for (let cap = 0; cap <= 1300; cap++) {
      expect(computeRecipientMaxima(cap, tiers)).toEqual(
        bruteForce(cap, tiers),
      );
    }
  });
});
