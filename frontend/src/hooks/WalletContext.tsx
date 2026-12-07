import { BrowserProvider, getAddress } from "ethers";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { getUserFacingError } from "../services/errors";
import { WalletContext } from "./walletContextDefinition";

function normalizeChainId(value: string): bigint {
  try {
    return BigInt(value);
  } catch {
    throw new Error("MetaMask a renvoyé un identifiant de réseau invalide.");
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [provider, setProvider] = useState<BrowserProvider | null>(() => {
    if (typeof window === "undefined" || !window.ethereum) {
      return null;
    }
    return new BrowserProvider(window.ethereum);
  });
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<bigint | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const injected = window.ethereum;
    if (!injected || !provider) {
      return;
    }

    const handleAccountsChanged = (accounts: string[]) => {
      try {
        setAddress(accounts.length > 0 ? getAddress(accounts[0]) : null);
        setError(null);
      } catch {
        setAddress(null);
        setError("MetaMask a renvoyé une adresse de compte invalide.");
      }
    };

    const handleChainChanged = (nextChainId: string) => {
      try {
        setChainId(normalizeChainId(nextChainId));
        setError(null);
      } catch (chainError) {
        setChainId(null);
        setError(getUserFacingError(chainError));
      }
    };

    injected.on("accountsChanged", handleAccountsChanged);
    injected.on("chainChanged", handleChainChanged);

    void Promise.all([
      injected.request({ method: "eth_accounts" }),
      injected.request({ method: "eth_chainId" }),
    ])
      .then(([accounts, activeChainId]) => {
        if (Array.isArray(accounts)) {
          handleAccountsChanged(accounts.filter((account): account is string => typeof account === "string"));
        }
        if (typeof activeChainId === "string") {
          handleChainChanged(activeChainId);
        }
      })
      .catch((requestError: unknown) => setError(getUserFacingError(requestError)));

    return () => {
      injected.removeListener("accountsChanged", handleAccountsChanged);
      injected.removeListener("chainChanged", handleChainChanged);
    };
  }, [provider]);

  const connect = useCallback(async () => {
    if (!window.ethereum) {
      setError("MetaMask n’est pas détecté. Installez ou activez l’extension pour continuer.");
      return;
    }

    setIsConnecting(true);
    setError(null);

    try {
      const browserProvider = provider ?? new BrowserProvider(window.ethereum);
      const accounts = (await browserProvider.send("eth_requestAccounts", [])) as string[];
      if (accounts.length === 0) {
        throw new Error("MetaMask n’a renvoyé aucun compte.");
      }

      const network = await browserProvider.getNetwork();
      setProvider(browserProvider);
      setAddress(getAddress(accounts[0]));
      setChainId(network.chainId);
    } catch (connectError) {
      setError(getUserFacingError(connectError));
    } finally {
      setIsConnecting(false);
    }
  }, [provider]);

  const value = useMemo(
    () => ({
      provider,
      address,
      chainId,
      isConnecting,
      error,
      connect,
      clearError: () => setError(null),
    }),
    [provider, address, chainId, isConnecting, error, connect],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}
