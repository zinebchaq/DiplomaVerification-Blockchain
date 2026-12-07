import { createContext } from "react";
import type { BrowserProvider } from "ethers";

export interface WalletContextValue {
  provider: BrowserProvider | null;
  address: string | null;
  chainId: bigint | null;
  isConnecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  clearError: () => void;
}

export const WalletContext = createContext<WalletContextValue | null>(null);
