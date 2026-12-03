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

export async function createReadOnlyRoutes() {
  if (deployment.chain.id !== CHAIN_ID) {
    throw new Error(`Expected chain ${CHAIN_ID}, got ${deployment.chain.id}`);
  }

  const client = createPublicClient({
    chain: {
      id: deployment.chain.id,
      name: deployment.chain.name,
      nativeCurrency: deployment.chain.nativeCurrency,
      rpcUrls: {
        default: { http: deployment.rpcUrls },
      },
    },
    transport: http(deployment.rpcUrls[0]),
  });

  const head = await client.getBlockNumber();
  const verificationBlock = await resolveAmmoraFinalizedHead([client], 12n);

  const routes = await AmmoraRouteClient.create({
    chainId: deployment.chain.id,
    rpcUrls: deployment.rpcUrls,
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
