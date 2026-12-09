import { describe, expect, it, jest } from "@jest/globals";
import { transferTokens } from "../../server/controllers.js";
import { TooManyUtxosError, MAX_UTXOS_PER_TX } from "../../src/utils/errors.js";

const mockRes = () => {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

const req: any = {
  body: { sourceVaultAccountId: "1", recipientAddress: "addr", amount: 2.6 },
};

describe("transferTokens controller", () => {
  it("maps TooManyUtxosError to HTTP 400 with TOO_MANY_UTXOS and amounts in MNEE", async () => {
    const sdk: any = {
      getBalanceForVaultAccount: async () => 3,
      transferTokensFromVault: async () => {
        throw new TooManyUtxosError({
          amountNeeded: 261_000,
          totalAvailable: 300_000,
          utxoCount: 300,
          maxSpendable: 250_000,
          maxNetToRecipient: 249_000,
          maxGrossToRecipient: 249_500,
          maxInputs: MAX_UTXOS_PER_TX,
        });
      },
    };
    const res = mockRes();

    await transferTokens(req, res, sdk);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "TOO_MANY_UTXOS",
        maxInputs: MAX_UTXOS_PER_TX,
        utxoCount: 300,
        totalAvailable: 3,
        maxNetToRecipient: 2.49,
        maxGrossToRecipient: 2.495,
        unit: "MNEE",
      }),
    );
  });

  it("still returns 500 for other errors", async () => {
    const sdk: any = {
      getBalanceForVaultAccount: async () => 3,
      transferTokensFromVault: async () => {
        throw new Error("boom");
      },
    };
    const res = mockRes();

    await transferTokens(req, res, sdk);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "boom" });
  });
});
