import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowDownToLine, FileCheck2, FileText, GraduationCap, LoaderCircle, ShieldCheck } from "lucide-react";
import { isAddress, ZeroAddress } from "ethers";
import { Feedback } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { Panel } from "../components/Panel";
import { useRegistryConnection } from "../hooks/useRegistryConnection";
import { useWallet } from "../hooks/useWallet";
import {
  formatDate,
  getIssuedDiplomas,
  hasRole,
  issueDiploma,
  revokeDiploma,
  sha256File,
  type DiplomaRecord,
} from "../services/diplomaRegistry";
import { getUserFacingError } from "../services/errors";
import { shortenAddress } from "../services/format";

type InstitutionAccess = "disconnected" | "checking" | "authorized" | "unauthorized" | "error";
type ResolvedInstitutionAccess = Exclude<InstitutionAccess, "disconnected">;

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_METADATA_URI_BYTES = 512;

export function InstitutionPage() {
  const wallet = useWallet();
  const registry = useRegistryConnection();
  const [resolvedAccess, setResolvedAccess] = useState<{
    key: string;
    status: ResolvedInstitutionAccess;
  } | null>(null);
  const [diplomas, setDiplomas] = useState<DiplomaRecord[]>([]);
  const [studentAddress, setStudentAddress] = useState("");
  const [metadataURI, setMetadataURI] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pdfHash, setPdfHash] = useState<string | null>(null);
  const [isHashing, setIsHashing] = useState(false);
  const [isIssuing, setIsIssuing] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const accessKey =
    wallet.address && wallet.chainId !== null && registry.config
      ? `${registry.config.address}:${wallet.chainId}:${wallet.address.toLowerCase()}`
      : null;
  const access: InstitutionAccess =
    !registry.ready || !wallet.address
      ? "disconnected"
      : accessKey && resolvedAccess?.key === accessKey
        ? resolvedAccess.status
        : "checking";

  useEffect(() => {
    let active = true;
    const provider = wallet.provider;
    const account = wallet.address;
    if (!registry.ready || !provider || !account) {
      return () => {
        active = false;
      };
    }

    const key = `${registry.config?.address ?? ""}:${wallet.chainId}:${account.toLowerCase()}`;
    void (async () => {
      try {
        const isInstitution = await hasRole(provider, "INSTITUTION_ROLE", account);
        if (!active) {
          return;
        }
        if (!isInstitution) {
          setDiplomas([]);
          setResolvedAccess({ key, status: "unauthorized" });
          return;
        }
        setResolvedAccess({ key, status: "checking" });
        const issued = await getIssuedDiplomas(provider, account);
        if (active) {
          setDiplomas(issued.reverse());
          setResolvedAccess({ key, status: "authorized" });
        }
      } catch {
        if (active) {
          setResolvedAccess({ key, status: "error" });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [registry.ready, registry.config?.address, wallet.provider, wallet.address, wallet.chainId, refreshKey]);

  async function selectPdf(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setPdfHash(null);
    setMessage(null);

    if (!file) {
      return;
    }
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setSelectedFile(null);
      setMessage({ tone: "error", text: "Sélectionnez un fichier PDF." });
      event.target.value = "";
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setSelectedFile(null);
      setMessage({ tone: "error", text: "Le PDF dépasse la limite de 25 Mo définie par cette interface." });
      event.target.value = "";
      return;
    }

    setIsHashing(true);
    try {
      const hash = await sha256File(file);
      setPdfHash(hash);
    } catch (error) {
      setSelectedFile(null);
      setMessage({ tone: "error", text: getUserFacingError(error) });
    } finally {
      setIsHashing(false);
    }
  }

  async function submitDiploma(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    if (!registry.ready || !wallet.provider || !wallet.address || access !== "authorized") {
      setMessage({ tone: "error", text: "Connectez un wallet autorisé et vérifiez la configuration du contrat." });
      return;
    }
    if (!isAddress(studentAddress.trim()) || studentAddress.trim() === ZeroAddress) {
      setMessage({ tone: "error", text: "Saisissez une adresse Ethereum d’étudiant valide et non nulle." });
      return;
    }
    if (!pdfHash || !selectedFile) {
      setMessage({ tone: "error", text: "Sélectionnez un PDF et attendez la fin du calcul SHA-256." });
      return;
    }
    if (new TextEncoder().encode(metadataURI).length > MAX_METADATA_URI_BYTES) {
      setMessage({ tone: "error", text: "La référence dépasse la limite de 512 octets du contrat." });
      return;
    }
    setIsIssuing(true);
    try {
      const result = await issueDiploma(
        wallet.provider,
        wallet.address,
        studentAddress.trim(),
        pdfHash,
        metadataURI.trim(),
      );
      setMessage({
        tone: "success",
        text: result.diplomaId
          ? `Diplôme émis. Identifiant : ${result.diplomaId} · Transaction : ${result.transactionHash}`
          : `Transaction confirmée : ${result.transactionHash}. L’événement DiplomaIssued n’a pas été trouvé dans le reçu.`,
      });
      setStudentAddress("");
      setMetadataURI("");
      setSelectedFile(null);
      setPdfHash(null);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      setMessage({ tone: "error", text: getUserFacingError(error) });
    } finally {
      setIsIssuing(false);
    }
  }

async function handleRevoke(diplomaId: string) {
  if (
    !registry.ready ||
    !wallet.provider ||
    !wallet.address ||
    access !== "authorized"
  ) {
    setMessage({
      tone: "error",
      text: "Connectez un compte université autorisé.",
    });
    return;
  }

  const confirmed = window.confirm(
    "Voulez-vous vraiment révoquer ce diplôme ? Cette action est définitive."
  );

  if (!confirmed) return;

  setRevokingId(diplomaId);
  setMessage(null);

  try {
    const transactionHash = await revokeDiploma(
      wallet.provider,
      wallet.address,
      diplomaId
    );

    setMessage({
      tone: "success",
      text: `Diplôme révoqué avec succès. Transaction : ${transactionHash}`,
    });

    setRefreshKey((current) => current + 1);
  } catch (error) {
    setMessage({
      tone: "error",
      text: getUserFacingError(error),
    });
  } finally {
    setRevokingId(null);
  }
}

  return (
    <div className="page-content">
      <PageHeader
        eyebrow="ÉMISSION SÉCURISÉE"
        title="Espace université"
        description="Émettez un diplôme en inscrivant son empreinte cryptographique, sans téléverser le document."
        action={
          <div className={`role-pill ${access === "authorized" ? "role-active" : "role-inactive"}`}>
            <GraduationCap size={15} aria-hidden="true" />
            {access === "authorized" ? "Institution autorisée" : "Rôle institution"}
          </div>
        }
      />

      {!wallet.address && (
        <Feedback tone="info">Connectez le wallet de l’université pour vérifier son rôle sur le contrat.</Feedback>
      )}
      {access === "checking" && <Feedback tone="info">Vérification de INSTITUTION_ROLE et lecture des émissions…</Feedback>}
      {access === "unauthorized" && (
        <Feedback tone="error">
          Cette adresse ne possède pas <code>INSTITUTION_ROLE</code>. Demandez à l’administrateur du contrat de l’autoriser.
        </Feedback>
      )}
      {access === "error" && (
        <Feedback tone="error">La lecture du rôle ou des diplômes a échoué. Vérifiez le réseau et la plage de blocs.</Feedback>
      )}
      {message && <Feedback tone={message.tone}>{message.text}</Feedback>}

      <div className="institution-grid">
        <Panel
          className="panel-emphasis issuance-panel"
          title="Nouveau diplôme"
          description="Le fichier est lu localement dans le navigateur pour calculer son empreinte SHA-256."
        >
          <form className="form-stack" onSubmit={(event) => void submitDiploma(event)}>
            <label htmlFor="student-address">Adresse Ethereum de l’étudiant</label>
            <input
              id="student-address"
              autoComplete="off"
              placeholder="0x…"
              value={studentAddress}
              onChange={(event) => setStudentAddress(event.target.value)}
              disabled={!registry.ready || access !== "authorized" || isIssuing}
            />

            <label htmlFor="metadata-uri">Référence de métadonnées hors chaîne</label>
            <input
              id="metadata-uri"
              autoComplete="off"
              placeholder="ipfs://… ou URL opaque"
              value={metadataURI}
              maxLength={512}
              onChange={(event) => setMetadataURI(event.target.value)}
              disabled={!registry.ready || access !== "authorized" || isIssuing}
            />
            <p className="field-help">
              N’ajoutez aucun nom, CIN, résultat, adresse e-mail ni autre donnée personnelle.
            </p>

            <label htmlFor="diploma-pdf">Document PDF</label>
            <label className={`file-drop${selectedFile ? " file-drop-selected" : ""}`} htmlFor="diploma-pdf">
              <input
                id="diploma-pdf"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(event) => void selectPdf(event)}
                disabled={!registry.ready || access !== "authorized" || isIssuing}
              />
              <span className="file-drop-icon">
                {isHashing ? <LoaderCircle className="spin" size={20} /> : <ArrowDownToLine size={20} />}
              </span>
              <span className="file-drop-copy">
                <strong>{selectedFile ? selectedFile.name : "Choisir un fichier PDF"}</strong>
                <small>{selectedFile ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} Mo` : "Maximum 25 Mo · le fichier ne quitte pas cet appareil"}</small>
              </span>
              <FileText className="file-drop-trailing" size={19} aria-hidden="true" />
            </label>

            {pdfHash && (
              <div className="hash-preview">
                <FileCheck2 size={16} aria-hidden="true" />
                <div>
                  <strong>Empreinte SHA-256 calculée localement</strong>
                  <code>{pdfHash}</code>
                </div>
              </div>
            )}

            <button
              className="button button-primary button-wide"
              type="submit"
              disabled={!registry.ready || access !== "authorized" || isIssuing || isHashing}
            >
              {isIssuing
                ? <LoaderCircle className="spin" size={16} aria-hidden="true" />
                : <ShieldCheck size={16} aria-hidden="true" />}
              {isIssuing ? "En attente de confirmation…" : "Émettre le diplôme"}
            </button>
          </form>
          <div className="local-processing-note">
            <ShieldCheck size={15} aria-hidden="true" />
            Le PDF complet n’est jamais envoyé au contrat.
          </div>
        </Panel>

        <Panel
          title="Diplômes émis par ce wallet"
          description="Historique obtenu à partir des événements du contrat et des données enregistrées."
          action={<span className="count-chip">{access === "authorized" ? diplomas.length : "—"}</span>}
        >
          {access !== "authorized" ? (
            <div className="empty-state">
              <div className="empty-icon"><FileCheck2 size={20} aria-hidden="true" /></div>
              <p>Connectez une institution autorisée pour consulter les émissions.</p>
            </div>
          ) : diplomas.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon"><FileCheck2 size={20} aria-hidden="true" /></div>
              <p>Aucune émission trouvée depuis le bloc de déploiement configuré.</p>
            </div>
          ) : (
            <div className="diploma-list">
              {diplomas.map((diploma) => (
                <article className="diploma-row" key={diploma.id}>
                  <div className="diploma-row-icon"><FileCheck2 size={17} aria-hidden="true" /></div>
                  <div className="diploma-row-content">
                    <strong>{shortenAddress(diploma.id, 12)}</strong>
                    <span>Émis le {formatDate(diploma.issuedAt)}</span>
                    <code>{diploma.diplomaHash}</code>
                    {diploma.metadataURI && <small className="metadata-label">{diploma.metadataURI}</small>}
                  </div>
                  <span className={`diploma-status${diploma.revoked ? " diploma-status-revoked" : ""}`}>
                    {diploma.revoked ? "Révoqué" : "Actif"}
                  </span>

                  {!diploma.revoked && (
                    <button
                      type="button"
                      className="button"
                      onClick={() => void handleRevoke(diploma.id)}
                      disabled={revokingId !== null}
                      style={{
                        backgroundColor: "#dc2626",
                        color: "white",
                        padding: "8px 12px",
                        borderRadius: "8px",
                        cursor: revokingId ? "not-allowed" : "pointer",
                      }}
                    >
                      {revokingId === diploma.id
                        ? "Révocation en cours..."
                        : "Révoquer"}
                    </button>
                  )}

                </article>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
