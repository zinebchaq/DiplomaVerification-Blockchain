export const verificationStatuses = {
  notFound: 0,
  valid: 1,
  hashMismatch: 2,
  revoked: 3,
  issuerNotAuthorized: 4,
} as const;

export type VerificationTone = "success" | "error" | "info";

export interface VerificationStatusPresentation {
  label: string;
  tone: VerificationTone;
}

const diplomaIdPattern = /^0x[0-9a-f]{64}$/i;

export function getVerificationStatusPresentation(status: number): VerificationStatusPresentation {
  switch (status) {
    case verificationStatuses.notFound:
      return { label: "Diplôme inexistant", tone: "info" };
    case verificationStatuses.valid:
      return { label: "Diplôme valide", tone: "success" };
    case verificationStatuses.hashMismatch:
      return { label: "Empreinte SHA-256 incorrecte", tone: "error" };
    case verificationStatuses.revoked:
      return { label: "Diplôme révoqué", tone: "error" };
    case verificationStatuses.issuerNotAuthorized:
      return { label: "Institution émettrice non autorisée", tone: "error" };
    default:
      return { label: "Statut de vérification inconnu", tone: "error" };
  }
}

export async function sha256File(file: Blob): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Web Crypto n’est pas disponible. Ouvrez l’application sur localhost ou HTTPS.");
  }
  const digest = await globalThis.crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return `0x${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

export function normalizeDiplomaId(value: string): string | null {
  const candidate = value.trim();
  return diplomaIdPattern.test(candidate) ? candidate.toLowerCase() : null;
}

export function createVerificationUrl(diplomaId: string, origin: string): string {
  const normalizedId = normalizeDiplomaId(diplomaId);
  if (!normalizedId) {
    throw new Error("L’identifiant du diplôme doit être un bytes32 valide.");
  }
  const url = new URL("/verify", origin);
  url.searchParams.set("diplomaId", normalizedId);
  return url.toString();
}

export function extractDiplomaIdFromQrPayload(payload: string): string | null {
  const rawId = normalizeDiplomaId(payload);
  if (rawId) {
    return rawId;
  }

  try {
    const url = new URL(payload.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return normalizeDiplomaId(
      url.searchParams.get("diplomaId") ?? url.searchParams.get("id") ?? "",
    );
  } catch {
    return null;
  }
}
