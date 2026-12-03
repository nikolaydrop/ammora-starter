console.log("=== CHECK STARTED ===");

import { createReadOnlyRoutes, CHAIN_ID } from "./client.mjs";

try {
  const result = await createReadOnlyRoutes();
  console.log("SUCCESS");
  console.log(result);
} catch (err) {
  console.error("FAILED WITH ERROR:");
  console.error(err);
  process.exitCode = 1;
}
