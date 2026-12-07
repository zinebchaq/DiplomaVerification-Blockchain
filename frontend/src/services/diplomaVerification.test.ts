// Runtime validation coverage for: browser SHA-256, QR links, and contract status mapping.
import { describe, expect, it } from "vitest";
import {
  createVerificationUrl,
  extractDiplomaIdFromQrPayload,
  getVerificationStatusPresentation,
  normalizeDiplomaId,
  sha256File,
  verificationStatuses,
} from "./diplomaVerification";

const diplomaId = `0x${"a".repeat(64)}`;

describe("diploma verification helpers", () => {
  it("calculates a browser-compatible SHA-256 digest and changes when file bytes change", async () => {
    const first = await sha256File(new Blob(["abc"], { type: "application/pdf" }));
    const modified = await sha256File(new Blob(["abd"], { type: "application/pdf" }));

    expect(first).toBe("0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(modified).not.toBe(first);
  });

  it("creates and reads a verification URL without treating its ID as proof", () => {
    const url = createVerificationUrl(diplomaId, "http://localhost:5173");

    expect(url).toBe(`http://localhost:5173/verify?diplomaId=${diplomaId}`);
    expect(extractDiplomaIdFromQrPayload(url)).toBe(diplomaId);
    expect(extractDiplomaIdFromQrPayload(diplomaId.toUpperCase())).toBe(diplomaId);
  });

  it("rejects malformed IDs and non-web QR URLs", () => {
    expect(normalizeDiplomaId("0x1234")).toBeNull();
    expect(() => createVerificationUrl("not-an-id", "http://localhost:5173")).toThrow();
    expect(extractDiplomaIdFromQrPayload(`javascript:?diplomaId=${diplomaId}`)).toBeNull();
  });

  it("maps every on-chain verification status explicitly", () => {
    expect(getVerificationStatusPresentation(verificationStatuses.notFound).label).toBe(
      "Diplôme inexistant",
    );
    expect(getVerificationStatusPresentation(verificationStatuses.valid).tone).toBe("success");
    expect(getVerificationStatusPresentation(verificationStatuses.hashMismatch).label).toBe(
      "Empreinte SHA-256 incorrecte",
    );
    expect(getVerificationStatusPresentation(verificationStatuses.revoked).label).toBe(
      "Diplôme révoqué",
    );
    expect(getVerificationStatusPresentation(verificationStatuses.issuerNotAuthorized).label).toBe(
      "Institution émettrice non autorisée",
    );
    expect(getVerificationStatusPresentation(99).label).toBe("Statut de vérification inconnu");
  });
});
