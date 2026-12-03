import { createReadOnlyRoutes, CHAIN_ID } from "./client.mjs";

try {
  const { head, verificationBlock, deployment } = await createReadOnlyRoutes();

  console.log("\nOK: connected and deployment verified");
  console.log("  chain id          :", CHAIN_ID);
  console.log("  deployment        :", deployment?.chain?.name ?? "GIWA Sepolia");
  console.log("  latest block      :", head.toString());
  console.log("  verified at block :", verificationBlock.toString());
} catch (err) {
  console.error("\nFAILED:");
  console.error(err);
  process.exitCode = 1;
}
