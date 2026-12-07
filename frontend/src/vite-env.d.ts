import type { Eip1193Provider } from "ethers";

interface EthereumProvider extends Eip1193Provider {
  on(event: "accountsChanged", listener: (accounts: string[]) => void): void;
  on(event: "chainChanged", listener: (chainId: string) => void): void;
  removeListener(event: "accountsChanged", listener: (accounts: string[]) => void): void;
  removeListener(event: "chainChanged", listener: (chainId: string) => void): void;
}

interface ImportMetaEnv {
  readonly VITE_DIPLOMA_REGISTRY_ADDRESS?: string;
  readonly VITE_CHAIN_ID?: string;
  readonly VITE_CONTRACT_DEPLOYMENT_BLOCK?: string;
  readonly VITE_RPC_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

export {};
