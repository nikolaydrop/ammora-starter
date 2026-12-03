import {
  giwaSepoliaAutoRouteDeployment,
  resolveAmmoraFinalizedHead,
} from "@ammora-protocol/sdk";
import { createPublicClient, http } from "viem";

export const CHAIN_ID = 91342;
const deployment = giwaSepoliaAutoRouteDeployment;
const RPC_URL = "https://sepolia-rpc.giwa.io";

export async function createReadOnlyRoutes() {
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
  const verificationBlock = await resolveAmmoraFinalizedHead([client], 12n);

  return {
    client,
    head,
    verificationBlock,
    deployment,
  };
}
