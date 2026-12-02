import { describe, expect, it } from "@jest/globals";
import { TransactionService } from "../../src/services/transaction.service.js";
import { MAX_UTXOS_PER_TX, TooManyUtxosError } from "../../src/utils/errors.js";

const makeUtxos = (amounts: number[]): any[] =>
  amounts.map((amt, i) => ({
    txid: `tx${i}`,
    vout: 0,
    owners: ["addr"],
    data: { bsv21: { amt } },
  }));

describe("TransactionService UTXO limit", () => {
  const service = new TransactionService({} as any);

  it("getSpendableSummary sums only the largest maxInputs UTXOs", () => {
    const summary = service.getSpendableSummary(makeUtxos([1, 5, 3, 10, 2]), 2);
    expect(summary).toEqual({ total: 21, count: 5, maxSpendable: 15 });
  });

  it("getSpendableSummary defaults to the 250 limit", () => {
    const summary = service.getSpendableSummary(
      makeUtxos(new Array(300).fill(1)),
    );
    expect(summary.count).toBe(300);
    expect(summary.maxSpendable).toBe(MAX_UTXOS_PER_TX);
  });

  it("selectUtxos never exceeds the limit when the amount fits in the largest 250", () => {
    const utxos = makeUtxos(new Array(300).fill(1));
    const { selectedUtxos } = service.selectUtxos(utxos, MAX_UTXOS_PER_TX);
    expect(selectedUtxos.length).toBe(MAX_UTXOS_PER_TX);
  });

  it("selectUtxos throws if it would need more than the limit", () => {
    const utxos = makeUtxos(new Array(300).fill(1));
    expect(() => service.selectUtxos(utxos, MAX_UTXOS_PER_TX + 1)).toThrow(
      /exceeding the limit/,
    );
  });
});

describe("TooManyUtxosError", () => {
  it("has an informative message and exposes details", () => {
    const details = {
      amountNeeded: 30_000_000,
      totalAvailable: 40_000_000,
      utxoCount: 400,
      maxSpendable: 25_000_000,
      maxNetToRecipient: 24_900_000,
      maxGrossToRecipient: 24_990_000,
      maxInputs: MAX_UTXOS_PER_TX,
    };
    const err = new TooManyUtxosError(details);
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe("TooManyUtxosError");
    expect(err.details).toEqual(details);
    expect(err.message).toContain("300.00000 MNEE");
    expect(err.message).toContain("400 UTXOs");
    expect(err.message).toContain("250");
    expect(err.message).toContain("249.00000 MNEE");
  });
});
