import { useEffect, useMemo, useState } from "react";
import type { BrowserProvider } from "ethers";
import { getRegistryConfig, type RegistryConfig } from "../services/diplomaRegistry";
import { getUserFacingError } from "../services/errors";
import { useWallet } from "./useWallet";

export type RegistryStatus =
  | "checking"
  | "unconfigured"
  | "invalid-configuration"
  | "wallet-unavailable"
  | "wrong-network"
  | "contract-missing"
  | "ready";

interface RegistryConnection {
  status: RegistryStatus;
  message: string;
  config: RegistryConfig | null;
  ready: boolean;
}

type RegistryConfiguration =
  | { config: RegistryConfig; error: null }
  | { config: null; error: string };

export function useRegistryConnection(): RegistryConnection {
  const wallet = useWallet();
  const configuration = useMemo<RegistryConfiguration>(() => {
    try {
      return { config: getRegistryConfig(), error: null };
    } catch (error) {
      return { config: null, error: getUserFacingError(error) };
    }
  }, []);
  const [resolved, setResolved] = useState<{
    address: string;
    chainId: bigint;
    provider: BrowserProvider;
    status: "contract-missing" | "ready" | "wallet-unavailable";
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const config = configuration.config;
    const provider = wallet.provider;
    const chainId = wallet.chainId;
    if (
      !config ||
      !provider ||
      chainId === null ||
      (config.expectedChainId !== null && chainId !== config.expectedChainId)
    ) {
      return () => {
        active = false;
      };
    }

    void provider
      .getCode(config.address)
      .then((code) => {
        if (!active) {
          return;
        }
        setResolved({
          address: config.address,
          chainId,
          provider,
          status: code === "0x" ? "contract-missing" : "ready",
          message:
            code === "0x"
              ? "Aucun contrat n’est déployé à cette adresse sur le réseau actif."
              : "Contrat connecté sur le réseau actif.",
        });
      })
      .catch((error: unknown) => {
        if (active) {
          setResolved({
            address: config.address,
            chainId,
            provider,
            status: "wallet-unavailable",
            message: getUserFacingError(error),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [configuration.config, wallet.provider, wallet.chainId]);

  if (configuration.error !== null) {
    const notConfigured = configuration.error.startsWith("Contrat non configuré");
    return {
      status: notConfigured ? "unconfigured" : "invalid-configuration",
      message: configuration.error,
      config: null,
      ready: false,
    };
  }

  const config = configuration.config;
  if (!wallet.provider) {
    return {
      status: "wallet-unavailable",
      message: "MetaMask est nécessaire pour lire le réseau connecté.",
      config,
      ready: false,
    };
  }
  if (wallet.chainId === null) {
    return {
      status: "checking",
      message: "Lecture du réseau MetaMask…",
      config,
      ready: false,
    };
  }
  if (config.expectedChainId !== null && wallet.chainId !== config.expectedChainId) {
    return {
      status: "wrong-network",
      message: `Réseau incorrect. Le contrat attend la chaîne ${config.expectedChainId}, MetaMask utilise ${wallet.chainId}.`,
      config,
      ready: false,
    };
  }
  if (
    !resolved ||
    resolved.address !== config.address ||
    resolved.chainId !== wallet.chainId ||
    resolved.provider !== wallet.provider
  ) {
    return {
      status: "checking",
      message: "Vérification du contrat sur le réseau actif…",
      config,
      ready: false,
    };
  }

  return {
    status: resolved.status,
    message: resolved.message,
    config,
    ready: resolved.status === "ready",
  };
}
