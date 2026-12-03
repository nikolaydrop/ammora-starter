import {
  giwaSepoliaAutoRouteDeployment,
  resolveAmmoraFinalizedHead,
} from "@ammora-protocol/sdk";
import { createPublicClient, http } from "viem";

export const CHAIN_ID = 91342;
const deployment = giwaSepoliaAutoRouteDeployment;
const RPC_URL = "https://sepolia-rpc.giwa.io";

export async function createReadOnlyRoutes() {
  console.log("1. Starting...");
  console.log("2. deployment.chain.id =", deployment?.chain?.id);

  const client = createPublicClient({
    chain: {
      id: 91342,
      name: "GIWA Sepolia",
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
      rpcUrls: { default: { http: [RPC_URL] } },
    },
    transport: http(RPC_URL),
  });

  console.log("3. Client created, getting block number...");
  const head = await client.getBlockNumber();
  console.log("4. Latest block =", head.toString());

  const verificationBlock = await resolveAmmoraFinalizedHead([client], 12n);
  console.log("5. Verification block =", verificationBlock.toString());

  return {
    client,
    head,
    verificationBlock,
    deployment,
  };
}
