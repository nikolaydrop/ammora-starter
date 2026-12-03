// Shared read-only client for GIWA Sepolia (chain id 91342)
// No private keys / no wallet — only reads.

import {
  giwaSepoliaAutoRouteDeployment,
  AmmoraRouteClient,
  resolveAmmoraFinalizedHead,
} from "@ammora-protocol/sdk";
import { createPublicClient, http } from "viem";

export const CHAIN_ID = 91342;
const deployment = giwaSepoliaAutoRouteDeployment;

// Public RPC for GIWA Sepolia
const RPC_URL = "https://sepolia-rpc.giwa.io";

export async function createReadOnlyRoutes() {
  if (deployment.chain.id !== CHAIN_ID) {
    throw new Error(`Expected chain ${CHAIN_ID}, got ${deployment.chain.id}`);
  }

  const client = createPublicClient({
    chain: {
      id: deployment.chain.id,
      name: deployment.chain.name ?? "GIWA Sepolia",
      nativeCurrency: deployment.chain.nativeCurrency ?? {
        name: "Ether",
        symbol: "ETH",
        decimals: 18,
      },
      rpcUrls: {
        default: { http: [RPC_URL] },
      },
    },
    transport: http(RPC_URL),
  });

  const head = await client.getBlockNumber();
  const verificationBlock = await resolveAmmoraFinalizedHead([client], 12n);

  const routes = await AmmoraRouteClient.create({
    chainId: deployment.chain.id,
    rpcUrls: [RPC_URL],
    verificationBlock,
  });

  return {
    routes,
    client,
    head,
    verificationBlock,
    deployment,
  };
}



