import {
  Contract,
  getAddress,
  isAddress,
  type BrowserProvider,
  type InterfaceAbi,
  type Log,
  type TopicFilter,
  type TransactionResponse,
} from "ethers";
import diplomaRegistryAbi from "../abi/DiplomaRegistry.json";

export interface RegistryConfig {
  address: string;
  expectedChainId: bigint | null;
  deploymentBlock: number;
}

export interface DiplomaRecord {
  id: string;
  diplomaHash: string;
  issuer: string;
  issuedAt: bigint;
  revoked: boolean;
  metadataURI: string;
}

export interface VerificationResult {
  valid: boolean;
  issuer: string;
  issuedAt: bigint;
  revoked: boolean;
  status: number;
}

export interface IssuanceResult {
  transactionHash: string;
  diplomaId: string | null;
}

const registryAbi = diplomaRegistryAbi as InterfaceAbi;
const EVENT_QUERY_BLOCK_SPAN = 2_000;

export function getRegistryConfig(): RegistryConfig {
  const address = import.meta.env.VITE_DIPLOMA_REGISTRY_ADDRESS?.trim() ?? "";
  if (!address) {
    throw new Error("Contrat non configuré. Renseignez VITE_DIPLOMA_REGISTRY_ADDRESS après le déploiement.");
  }
  if (!isAddress(address)) {
    throw new Error("VITE_DIPLOMA_REGISTRY_ADDRESS ne contient pas une adresse Ethereum valide.");
  }

  const rawChainId = import.meta.env.VITE_CHAIN_ID?.trim() ?? "";
  let expectedChainId: bigint | null = null;
  if (rawChainId) {
    try {
      expectedChainId = BigInt(rawChainId);
    } catch {
      throw new Error("VITE_CHAIN_ID doit être un nombre décimal ou hexadécimal valide.");
    }
    if (expectedChainId <= 0n) {
      throw new Error("VITE_CHAIN_ID doit être supérieur à zéro.");
    }
  }

  const rawDeploymentBlock = import.meta.env.VITE_CONTRACT_DEPLOYMENT_BLOCK?.trim() ?? "";
  const deploymentBlock = rawDeploymentBlock ? Number(rawDeploymentBlock) : 0;
  if (!Number.isSafeInteger(deploymentBlock) || deploymentBlock < 0) {
    throw new Error("VITE_CONTRACT_DEPLOYMENT_BLOCK doit être un numéro de bloc positif.");
  }

  return { address: getAddress(address), expectedChainId, deploymentBlock };
}

export async function getReadRegistry(provider: BrowserProvider): Promise<Contract> {
  const config = getRegistryConfig();
  const network = await provider.getNetwork();
  if (config.expectedChainId !== null && network.chainId !== config.expectedChainId) {
    throw new Error(
      `Mauvais réseau : le contrat attend la chaîne ${config.expectedChainId}, MetaMask utilise ${network.chainId}.`,
    );
  }

  const code = await provider.getCode(config.address);
  if (code === "0x") {
    throw new Error("Aucun contrat n’est déployé à cette adresse sur le réseau actif.");
  }

  return new Contract(config.address, registryAbi, provider);
}

export async function getSignerRegistry(
  provider: BrowserProvider,
  account: string,
): Promise<Contract> {
  await getReadRegistry(provider);
  return new Contract(configAddress(), registryAbi, await provider.getSigner(account));
}

function configAddress(): string {
  return getRegistryConfig().address;
}

export async function hasRole(
  provider: BrowserProvider,
  roleName: "DEFAULT_ADMIN_ROLE" | "INSTITUTION_ROLE",
  account: string,
): Promise<boolean> {
  const registry = await getReadRegistry(provider);
  const role = await registry.getFunction(roleName)();
  return Boolean(await registry.getFunction("hasRole")(role, getAddress(account)));
}

async function getEventLogs(
  provider: BrowserProvider,
  topics: TopicFilter,
): Promise<Log[]> {
  const config = getRegistryConfig();
  const latestBlock = await provider.getBlockNumber();
  const logs: Log[] = [];

  for (
    let fromBlock = config.deploymentBlock;
    fromBlock <= latestBlock;
    fromBlock += EVENT_QUERY_BLOCK_SPAN
  ) {
    const toBlock = Math.min(fromBlock + EVENT_QUERY_BLOCK_SPAN - 1, latestBlock);
    const page = await provider.getLogs({
      address: config.address,
      topics,
      fromBlock,
      toBlock,
    });
    logs.push(...page);
  }

  return logs.sort(
    (first, second) => first.blockNumber - second.blockNumber || first.index - second.index,
  );
}

export async function getAuthorizedInstitutions(provider: BrowserProvider): Promise<string[]> {
  const registry = await getReadRegistry(provider);
  const role = await registry.getFunction("INSTITUTION_ROLE")();
  const grants = await getEventLogs(
    provider,
    registry.interface.encodeFilterTopics("RoleGranted", [role]),
  );
  const revocations = await getEventLogs(
    provider,
    registry.interface.encodeFilterTopics("RoleRevoked", [role]),
  );
  const changes = [
    ...grants.map((log) => ({ log, authorized: true })),
    ...revocations.map((log) => ({ log, authorized: false })),
  ].sort(
    (first, second) =>
      first.log.blockNumber - second.log.blockNumber || first.log.index - second.log.index,
  );

  const current = new Map<string, string>();
  for (const change of changes) {
    const event = registry.interface.parseLog(change.log);
    if (!event) {
      throw new Error("Impossible de décoder un événement de rôle du contrat.");
    }
    const account = getAddress(String(event.args.account));
    if (change.authorized) {
      current.set(account.toLowerCase(), account);
    } else {
      current.delete(account.toLowerCase());
    }
  }

  return [...current.values()].sort((first, second) => first.localeCompare(second));
}

export async function getIssuedDiplomas(
  provider: BrowserProvider,
  issuer: string,
): Promise<DiplomaRecord[]> {
  const registry = await getReadRegistry(provider);
  const topics = registry.interface.encodeFilterTopics("DiplomaIssued", [null, getAddress(issuer)]);
  const logs = await getEventLogs(provider, topics);
  const ids = logs.map((log) => {
    const event = registry.interface.parseLog(log);
    if (!event) {
      throw new Error("Impossible de décoder un événement d’émission de diplôme.");
    }
    return String(event.args.diplomaId);
  });

  return Promise.all(
    ids.map(async (id) => {
      const result = await registry.getFunction("getDiploma")(id);
      return {
        id: String(result.id),
        diplomaHash: String(result.diplomaHash),
        issuer: getAddress(String(result.issuer)),
        issuedAt: BigInt(result.issuedAt),
        revoked: Boolean(result.revoked),
        metadataURI: String(result.metadataURI),
      };
    }),
  );
}

export async function authorizeInstitution(
  provider: BrowserProvider,
  admin: string,
  institution: string,
): Promise<string> {
  const registry = await getSignerRegistry(provider, admin);
  const transaction = await registry.getFunction("authorizeInstitution")(getAddress(institution));
  const receipt = await transaction.wait();
  if (!receipt) {
    throw new Error("La transaction d’autorisation n’a pas été confirmée.");
  }
  return transaction.hash;
}

export async function revokeInstitution(
  provider: BrowserProvider,
  admin: string,
  institution: string,
): Promise<string> {
  const registry = await getSignerRegistry(provider, admin);
  const transaction = await registry.getFunction("revokeInstitution")(getAddress(institution));
  const receipt = await transaction.wait();
  if (!receipt) {
    throw new Error("La transaction de retrait d’autorisation n’a pas été confirmée.");
  }
  return transaction.hash;
}

export async function issueDiploma(
  provider: BrowserProvider,
  issuer: string,
  student: string,
  diplomaHash: string,
  metadataURI: string,
): Promise<IssuanceResult> {
  const registry = await getSignerRegistry(provider, issuer);
  const transaction: TransactionResponse = await registry.getFunction("issueDiploma")(
    getAddress(student),
    diplomaHash,
    metadataURI,
  );
  const receipt = await transaction.wait();
  if (!receipt) {
    throw new Error("La transaction d’émission n’a pas été confirmée.");
  }

  const issuedEventFragment = registry.interface.getEvent("DiplomaIssued");
  if (!issuedEventFragment) {
    throw new Error("L’ABI du contrat ne contient pas l’événement DiplomaIssued.");
  }
  const issuedTopic = issuedEventFragment.topicHash;
  const issuedLog = receipt.logs.find((log) => log.topics[0] === issuedTopic);
  if (!issuedLog) {
    return { transactionHash: transaction.hash, diplomaId: null };
  }

  const issuedEvent = registry.interface.parseLog(issuedLog);
  if (!issuedEvent) {
    throw new Error("La transaction est confirmée, mais l’événement DiplomaIssued est illisible.");
  }

  return {
    transactionHash: transaction.hash,
    diplomaId: String(issuedEvent.args.diplomaId),
  };
}

export async function verifyDiploma(
  provider: BrowserProvider,
  diplomaId: string,
  diplomaHash: string,
): Promise<VerificationResult> {
  const registry = await getReadRegistry(provider);
  const result = await registry.getFunction("verify")(diplomaId, diplomaHash);
  return {
    valid: Boolean(result.valid),
    issuer: String(result.issuer),
    issuedAt: BigInt(result.issuedAt),
    revoked: Boolean(result.revoked),
    status: Number(result.status),
  };
}

export async function sha256File(file: File): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Web Crypto n’est pas disponible. Ouvrez l’application sur localhost ou HTTPS.");
  }
  const digest = await globalThis.crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return `0x${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

export function getVerificationStatusLabel(status: number): string {
  switch (status) {
    case 0:
      return "Diplôme introuvable";
    case 1:
      return "Diplôme valide";
    case 2:
      return "Empreinte incorrecte";
    case 3:
      return "Diplôme révoqué";
    case 4:
      return "Émetteur non autorisé";
    default:
      return "Statut de vérification inconnu";
  }
}

export function formatDate(timestamp: bigint): string {
  if (timestamp <= 0n) {
    return "—";
  }
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(Number(timestamp) * 1_000));
}
