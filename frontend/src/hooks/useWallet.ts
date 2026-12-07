import { useContext } from "react";
import { WalletContext } from "./walletContextDefinition";

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error("useWallet doit être utilisé dans WalletProvider.");
  }
  return context;
}
