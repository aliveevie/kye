/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_ID: string;
  readonly VITE_RP_ID: string;
  readonly VITE_ACTION_ID: string;
  readonly VITE_CHAIN_ID: string;
  readonly VITE_WORLDCHAIN_RPC_URL: string;
  readonly VITE_FACTORY_ADDRESS: string;
  readonly VITE_USDC_ADDRESS: string;
  readonly VITE_PERMIT2_ADDRESS: string;
  readonly VITE_SIGNER_BASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
