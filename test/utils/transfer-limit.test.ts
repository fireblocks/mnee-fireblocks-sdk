import { describe, expect, it } from "@jest/globals";
import path from "path";
import { MNEEFireblocksSDK } from "../../src/MNEEFireblocksSDK.js";
import { MAX_UTXOS_PER_TX, TooManyUtxosError } from "../../src/utils/errors.js";

const FEES = [
  { min: 1, max: 1_000_000, fee: 1_000 }, // 0.01 MNEE
  { min: 1_000_001, max: 1e12, fee: 10_000 },
];

const utxo = (i: number, amt: number): any => ({
  txid: `tx${i}`,
  vout: 0,
  owners: ["addr"],
  data: { bsv21: { amt } },
});

function makeSdk(utxos: any[]) {
  const sdk: any = new MNEEFireblocksSDK(
    process.env.MNEE_COSIGNER_URL!,
    process.env.FIREBLOCKS_SECRET_KEY_PATH ??
      path.join(process.cwd(), "temp", "mock_fireblocks_key.key"),
    process.env.FIREBLOCKS_API_KEY!,
  );
  sdk.tokenConfig = {
    tokenId: "token",
    approver: "approver",
    feeAddress: "fee",
    fees: FEES,
  };
  sdk.cosignerService = {
    // Honour pagination like the real cosigner: an empty page ends the loop
    fetchUtxos: async (_addresses: string[], page: number, limit: number) =>
      utxos.slice((page - 1) * limit, page * limit),
    // Anything past the pre-check must not be reached by these tests
    fetchTransaction: async () => {
      throw new Error("reached tx building");
    },
  };
  return sdk;
}

const wallet = { ordAddress: "addr", vaultAccountId: "1" };

describe("transferTokens UTXO limit pre-check", () => {
  // 300 UTXOs of 0.01 MNEE (1000 units) = 3.00 MNEE total; the 250 largest cover 2.50 MNEE
  const utxos = Array.from({ length: 300 }, (_, i) => utxo(i, 1_000));

  it("rejects early with TooManyUtxosError and correct details", async () => {
    const sdk = makeSdk(utxos);
    // net amount 2.60 MNEE (+ fee) needs > 250 inputs although the balance is 3.00
    const err: TooManyUtxosError = await sdk
      .transferTokens("recipient", 260_000, wallet)
      .then(
        () => {
          throw new Error("expected rejection");
        },
        (e: unknown) => e as TooManyUtxosError,
      );

    expect(err).toBeInstanceOf(TooManyUtxosError);
    expect(err.details).toMatchObject({
      amountNeeded: 261_000,
      totalAvailable: 300_000,
      utxoCount: 300,
      maxSpendable: 250_000,
      maxNetToRecipient: 249_000,
      maxGrossToRecipient: 249_000,
      maxInputs: MAX_UTXOS_PER_TX,
    });
  });

  it("rejects when emptying a wallet that holds more than 250 UTXOs", async () => {
    const sdk = makeSdk(utxos);
    await expect(
      sdk.transferTokens("recipient", 300_000, wallet, { grossAmount: true }),
    ).rejects.toBeInstanceOf(TooManyUtxosError);
  });

  it("does not trigger the limit error when the amount fits in 250 UTXOs", async () => {
    const sdk = makeSdk(utxos);
    // Passes the pre-check; fails later at tx building (stubbed) instead
    await expect(
      sdk.transferTokens("recipient", 200_000, wallet),
    ).rejects.toThrow("reached tx building");
  });

  it("does not trigger the limit error when the balance is insufficient overall", async () => {
    const sdk = makeSdk(utxos);
    await expect(
      sdk.transferTokens("recipient", 400_000, wallet),
    ).rejects.toThrow(/Insufficient MNEE tokens/);
  });

  it("fails instead of working with a truncated UTXO list when the page cap is hit", async () => {
    const sdk = makeSdk(utxos);
    // A cosigner that never returns an empty page
    sdk.cosignerService.fetchUtxos = async () => [utxo(0, 1_000)];
    await expect(
      sdk.transferTokens("recipient", 200_000, wallet),
    ).rejects.toThrow(/Too many UTXOs to load/);
  });
});
