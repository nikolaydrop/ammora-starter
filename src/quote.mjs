// Read-only swap quote (exact input). Does NOT send any transaction.
// Usage: npm run quote -- <tokenIn> <tokenOut> <amountInRaw> [slippageBps]

import { isAddress } from "viem";
import { createReadOnlyRoutes } from "./client.mjs";

const [tokenIn, tokenOut, amount, slippage = "100"] = process.argv.slice(2);

if (!isAddress(tokenIn ?? "") || !isAddress(tokenOut ?? "") || !/^\d+$/.test(amount ?? "")) {
  console.error("Usage: npm run quote -- <tokenIn 0x..> <tokenOut 0x..> <amountInRaw> [slippageBps]");
  process.exit(1);
}

try {
  const { routes } = await createReadOnlyRoutes();

  const quote = await routes.quoteExactIn({
    tokenIn,
    tokenOut,
    amountIn: BigInt(amount),
    slippageBps: Number(slippage),
  });

  console.log("expected out :", quote.expectedAmountOut?.toString?.() ?? quote.expectedAmountOut);
  console.log("minimum out  :", quote.minimumAmountOut?.toString?.() ?? quote.minimumAmountOut);
  console.log("price impact :", quote.priceImpactBps?.toString?.() ?? "n/a", "bps");
  console.log("hops         :", quote.hops?.length ?? "n/a");
  console.log("quote block  :", quote.quoteBlockNumber?.toString?.() ?? "n/a");
} catch (err) {
  console.error("FAILED:", err?.code ?? "", err?.message ?? err);
  process.exitCode = 1;
}
