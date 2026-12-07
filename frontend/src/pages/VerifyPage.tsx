import { useState, type ChangeEvent, type FormEvent } from "react";
import {
  Camera,
  CameraOff,
  FileCheck2,
  FileSearch,
  FileUp,
  Fingerprint,
  LoaderCircle,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import { ZeroAddress } from "ethers";
import { useSearchParams } from "react-router-dom";
import { Feedback } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { Panel } from "../components/Panel";
import { useQrCamera } from "../hooks/useQrCamera";
import {
  createPublicRegistryProvider,
  formatDate,
  verifyDiploma,
  type VerificationResult,
} from "../services/diplomaRegistry";
import {
  extractDiplomaIdFromQrPayload,
  getVerificationStatusPresentation,
  normalizeDiplomaId,
  sha256File,
} from "../services/diplomaVerification";
import { decodeQrImage } from "../services/qrCode";
import { getUserFacingError } from "../services/errors";

const MAX_FILE_BYTES = 25 * 1024 * 1024;

interface VerificationRecord {
  diplomaId: string;
  pdfHash: string;
  result: VerificationResult;
}

type FeedbackMessage = { tone: "info" | "success" | "error"; text: string };

export function VerifyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlDiplomaId = searchParams.get("diplomaId") ?? searchParams.get("id");
  const normalizedUrlId = urlDiplomaId ? normalizeDiplomaId(urlDiplomaId) : null;
  const [diplomaId, setDiplomaId] = useState(normalizedUrlId ?? urlDiplomaId ?? "");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [verification, setVerification] = useState<VerificationRecord | null>(null);
  const [message, setMessage] = useState<FeedbackMessage | null>(() => {
    if (!urlDiplomaId) {
      return null;
    }
    return normalizedUrlId
      ? {
          tone: "info",
          text: "Identifiant chargé depuis le lien QR. Sélectionnez le PDF original pour vérifier son empreinte.",
        }
      : { tone: "error", text: "L’identifiant contenu dans l’URL n’est pas un bytes32 valide." };
  });
  const [isVerifying, setIsVerifying] = useState(false);
  const [isReadingQr, setIsReadingQr] = useState(false);

  function applyQrPayload(payload: string) {
    const extractedId = extractDiplomaIdFromQrPayload(payload);
    if (!extractedId) {
      setMessage({ tone: "error", text: "Le QR code ne contient pas un identifiant ou lien de vérification valide." });
      return;
    }
    setDiplomaId(extractedId);
    setVerification(null);
    setMessage({
      tone: "info",
      text: "Identifiant lu. Le QR code seul ne prouve pas l’authenticité : sélectionnez aussi le PDF original.",
    });
    setSearchParams({ diplomaId: extractedId }, { replace: true });
  }

  const camera = useQrCamera(applyQrPayload);

  async function readQrImage(event: ChangeEvent<HTMLInputElement>) {
    const image = event.target.files?.[0];
    event.target.value = "";
    if (!image) {
      return;
    }
    setIsReadingQr(true);
    setMessage(null);
    try {
      const payload = await decodeQrImage(image);
      if (!payload) {
        throw new Error("Aucun QR code lisible n’a été trouvé dans cette image.");
      }
      applyQrPayload(payload);
    } catch (error) {
      setMessage({ tone: "error", text: getUserFacingError(error) });
    } finally {
      setIsReadingQr(false);
    }
  }

  function selectPdf(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setPdfFile(null);
    setVerification(null);
    setMessage(null);
    if (!file) {
      return;
    }
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setMessage({ tone: "error", text: "Sélectionnez un fichier PDF." });
      event.target.value = "";
      return;
    }
    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      setMessage({ tone: "error", text: "Le PDF doit contenir des données et ne pas dépasser 25 Mo." });
      event.target.value = "";
      return;
    }
    setPdfFile(file);
  }

  async function submitVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setVerification(null);

    const normalizedId = normalizeDiplomaId(diplomaId);
    if (!normalizedId) {
      setMessage({ tone: "error", text: "Saisissez un identifiant bytes32 valide ou lisez un QR code." });
      return;
    }
    if (!pdfFile) {
      setMessage({ tone: "error", text: "Sélectionnez le PDF original à vérifier. L’identifiant seul n’est jamais une preuve." });
      return;
    }

    setIsVerifying(true);
    let provider: ReturnType<typeof createPublicRegistryProvider> | null = null;
    try {
      const pdfHash = await sha256File(pdfFile);
      provider = createPublicRegistryProvider();
      const result = await verifyDiploma(provider, normalizedId, pdfHash);
      setVerification({ diplomaId: normalizedId, pdfHash, result });
      setSearchParams({ diplomaId: normalizedId }, { replace: true });

      const consistentStatus =
        result.status === 1 && !result.valid ? -1 : result.status;
      const status = getVerificationStatusPresentation(consistentStatus);
      setMessage({
        tone: status.tone,
        text:
          result.status === 1 && result.valid
            ? "Le SHA-256 du PDF correspond au diplôme actif et à un émetteur actuellement autorisé."
            : status.label,
      });
    } catch (error) {
      setMessage({ tone: "error", text: getUserFacingError(error) });
    } finally {
      await provider?.destroy();
      setIsVerifying(false);
    }
  }

  const displayedStatus =
    verification?.result.status === 1 && !verification.result.valid
      ? -1
      : verification?.result.status;
  const statusPresentation =
    displayedStatus === undefined ? null : getVerificationStatusPresentation(displayedStatus);
  const hasPublicDetails =
    verification !== null && verification.result.issuer !== ZeroAddress;

  return (
    <div className="page-content">
      <PageHeader
        eyebrow="ACCÈS PUBLIC · SANS WALLET"
        title="Vérification de diplôme"
        description="Comparez l’empreinte SHA-256 du PDF avec le registre public, sans connecter MetaMask ni téléverser le document."
        action={<span className="role-pill role-active"><ShieldCheck size={15} aria-hidden="true" /> Lecture publique</span>}
      />

      <div className="verify-grid">
        <Panel
          className="panel-emphasis"
          title="Vérifier une preuve"
          description="L’identifiant ou le QR code localise le diplôme ; seul le PDF permet de contrôler son empreinte."
        >
          <form className="form-stack" onSubmit={(event) => void submitVerification(event)}>
            <label htmlFor="verification-diploma-id">Identifiant du diplôme</label>
            <input
              id="verification-diploma-id"
              autoComplete="off"
              spellCheck={false}
              placeholder="0x… (bytes32)"
              value={diplomaId}
              onChange={(event) => {
                setDiplomaId(event.target.value);
                setVerification(null);
                setMessage(null);
              }}
            />

            <div className="qr-input-actions">
              {camera.active ? (
                <button className="button button-quiet" type="button" onClick={camera.stop}>
                  <CameraOff size={15} aria-hidden="true" /> Arrêter la caméra
                </button>
              ) : (
                <button
                  className="button button-quiet"
                  type="button"
                  onClick={() => void camera.start()}
                  disabled={isReadingQr || isVerifying}
                >
                  <Camera size={15} aria-hidden="true" /> Lire avec la caméra
                </button>
              )}
              <label className="button button-quiet qr-image-button" htmlFor="qr-image">
                {isReadingQr ? <LoaderCircle className="spin" size={15} /> : <ScanLine size={15} />}
                Importer une image QR
                <input
                  id="qr-image"
                  type="file"
                  accept="image/*"
                  onChange={(event) => void readQrImage(event)}
                  disabled={isReadingQr || isVerifying}
                />
              </label>
            </div>
            {camera.active && (
              <video
                className="qr-camera-preview"
                ref={camera.videoRef}
                aria-label="Aperçu de la caméra pour lire le QR code"
                autoPlay
                muted
                playsInline
              />
            )}
            {camera.error && <Feedback tone="error">{camera.error}</Feedback>}

            <label htmlFor="verification-pdf">Document PDF original</label>
            <label className={`file-drop${pdfFile ? " file-drop-selected" : ""}`} htmlFor="verification-pdf">
              <input
                id="verification-pdf"
                type="file"
                accept="application/pdf,.pdf"
                onChange={selectPdf}
                disabled={isVerifying}
              />
              <span className="file-drop-icon">
                {isVerifying ? <LoaderCircle className="spin" size={20} /> : <FileUp size={20} />}
              </span>
              <span className="file-drop-copy">
                <strong>{pdfFile ? pdfFile.name : "Choisir le PDF à contrôler"}</strong>
                <small>
                  {pdfFile
                    ? `${(pdfFile.size / 1024 / 1024).toFixed(2)} Mo · calcul local uniquement`
                    : "Maximum 25 Mo · aucun envoi à un serveur"}
                </small>
              </span>
              <FileSearch className="file-drop-trailing" size={19} aria-hidden="true" />
            </label>

            <button className="button button-primary button-wide" type="submit" disabled={isVerifying}>
              {isVerifying ? (
                <LoaderCircle className="spin" size={16} aria-hidden="true" />
              ) : (
                <Fingerprint size={16} aria-hidden="true" />
              )}
              {isVerifying ? "Calcul et vérification en cours…" : "Calculer SHA-256 et vérifier"}
            </button>
          </form>

          {camera.error === null && camera.active && (
            <p className="field-help">Autorisez la caméra et placez le QR code dans le cadre.</p>
          )}
          {message && <div className="verify-feedback"><Feedback tone={message.tone}>{message.text}</Feedback></div>}
          <div className="local-processing-note">
            <ShieldCheck size={15} aria-hidden="true" />
            Le fichier est lu localement et n’est transmis ni au RPC ni à la blockchain.
          </div>
        </Panel>

        <Panel
          title="Résultat blockchain"
          description="Le résultat provient de la fonction view verify() et du statut défini par le contrat."
        >
          {!verification || !statusPresentation ? (
            <div className="empty-state">
              <div className="empty-icon"><FileCheck2 size={20} aria-hidden="true" /></div>
              <p>Le résultat apparaîtra après lecture du PDF et vérification sur le RPC public.</p>
            </div>
          ) : (
            <div className="verification-result">
              <div className={`verification-result-status verification-result-${statusPresentation.tone}`}>
                {verification.result.status === 1 && verification.result.valid ? (
                  <ShieldCheck size={21} aria-hidden="true" />
                ) : (
                  <FileSearch size={21} aria-hidden="true" />
                )}
                <strong>{statusPresentation.label}</strong>
              </div>
              <dl className="verification-result-details">
                <div>
                  <dt>Identifiant vérifié</dt>
                  <dd><code>{verification.diplomaId}</code></dd>
                </div>
                {hasPublicDetails && (
                  <>
                    <div>
                      <dt>Établissement émetteur</dt>
                      <dd><code>{verification.result.issuer}</code></dd>
                    </div>
                    <div>
                      <dt>Date d’émission</dt>
                      <dd>{formatDate(verification.result.issuedAt)}</dd>
                    </div>
                  </>
                )}
                <div>
                  <dt>SHA-256 calculé localement</dt>
                  <dd><code>{verification.pdfHash}</code></dd>
                </div>
              </dl>
              <p className="verification-result-note">
                Le PDF n’a pas quitté cet appareil. Le statut valide nécessite une empreinte correspondante,
                un diplôme non révoqué et un émetteur autorisé.
              </p>
            </div>
          )}
        </Panel>
      </div>

      <div className="verification-principles">
        <div><Fingerprint size={19} aria-hidden="true" /><span>SHA-256 calculé dans le navigateur</span></div>
        <div><ShieldCheck size={19} aria-hidden="true" /><span>Réponse lue depuis le contrat public, sans wallet</span></div>
      </div>
    </div>
  );
}
