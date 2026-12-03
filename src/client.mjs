console.log("=== CLIENT LOADED ===");

import {
  giwaSepoliaAutoRouteDeployment,
  resolveAmmoraFinalizedHead,
} from "@ammora-protocol/sdk";
import { createPublicClient, http } from "viem";

export const CHAIN_ID = 91342;
const RPC_URL = "https://sepolia-rpc.giwa.io";

export async function createReadOnlyRoutes() {
  console.log("Inside createReadOnlyRoutes");

  const client = createPublicClient({
    chain: {
      id: 91342,
      name: "GIWA Sepolia",
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
      rpcUrls: { default: { http: [RPC_URL] } },
    },
    transport: http(RPC_URL),
  });

  const head = await client.getBlockNumber();
  console.log("Block number:", head.toString());

  return { head, client };
}
