import type { Address } from "viem";

function required(name: string, value: string | undefined): string {
  if (!value || value.length === 0) {
    throw new Error(`Missing Vite env var ${name}`);
  }
  return value;
}

function address(name: string, value: string | undefined): Address {
  const v = required(name, value);
  if (!/^0x[0-9a-fA-F]{40}$/.test(v)) {
    throw new Error(`${name} is not a valid address: ${v}`);
  }
  return v as Address;
}

export const env = {
  appId: required("VITE_APP_ID", import.meta.env.VITE_APP_ID) as `app_${string}`,
  rpId: required("VITE_RP_ID", import.meta.env.VITE_RP_ID),
  actionId: required("VITE_ACTION_ID", import.meta.env.VITE_ACTION_ID),
  chainId: Number.parseInt(
    required("VITE_CHAIN_ID", import.meta.env.VITE_CHAIN_ID),
    10,
  ),
  rpcUrl: required("VITE_WORLDCHAIN_RPC_URL", import.meta.env.VITE_WORLDCHAIN_RPC_URL),
  factoryAddress: address("VITE_FACTORY_ADDRESS", import.meta.env.VITE_FACTORY_ADDRESS),
  usdcAddress: address("VITE_USDC_ADDRESS", import.meta.env.VITE_USDC_ADDRESS),
  permit2Address: address("VITE_PERMIT2_ADDRESS", import.meta.env.VITE_PERMIT2_ADDRESS),
  signerBaseUrl: required("VITE_SIGNER_BASE_URL", import.meta.env.VITE_SIGNER_BASE_URL).replace(
    /\/$/,
    "",
  ),
};
