import { type Abi, createPublicClient, defineChain, http } from "viem";
import { env } from "./env";
import KyeAbiJson from "./abi/Kye.json";
import KyeFactoryAbiJson from "./abi/KyeFactory.json";
import Permit2AbiJson from "./abi/IPermit2.json";

export const worldChain = defineChain({
  id: env.chainId,
  name: env.chainId === 4801 ? "World Chain Sepolia" : "World Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: [env.rpcUrl] },
  },
  blockExplorers: {
    default: {
      name: env.chainId === 4801 ? "World Chain Sepolia Explorer" : "Worldscan",
      url:
        env.chainId === 4801
          ? "https://worldchain-sepolia.explorer.alchemy.com"
          : "https://worldscan.org",
    },
  },
});

export const publicClient = createPublicClient({
  chain: worldChain,
  transport: http(env.rpcUrl),
});

export const abis = {
  Kye: KyeAbiJson as Abi,
  KyeFactory: KyeFactoryAbiJson as Abi,
  Permit2: Permit2AbiJson as Abi,
};
