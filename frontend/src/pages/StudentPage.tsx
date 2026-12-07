import { useEffect, useState } from "react";
import type { BrowserProvider } from "ethers";
import { ArrowRight, Copy, Download, FileCheck2, LoaderCircle, QrCode, RefreshCw, WalletCards } from "lucide-react";
import QRCode from "qrcode";
import { Link } from "react-router-dom";
import { Feedback } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { Panel } from "../components/Panel";
import { useWallet } from "../hooks/useWallet";
import {
  formatDate,
  getStudentDiplomas,
  type StudentDiplomaRecord,
} from "../services/diplomaRegistry";
import {
  createVerificationUrl,
  getVerificationStatusPresentation,
} from "../services/diplomaVerification";
import { getUserFacingError } from "../services/errors";
import { shortenAddress } from "../services/format";

type LoadStatus = "idle" | "loading" | "ready" | "error";

function StudentDiplomaCard({ diploma }: { diploma: StudentDiplomaRecord }) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const verificationUrl = createVerificationUrl(diploma.id, window.location.origin);
  const status = getVerificationStatusPresentation(diploma.verificationStatus);

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(verificationUrl, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 176,
      color: { dark: "#173453", light: "#ffffff" },
    })
      .then((dataUrl) => {
        if (active) {
          setQrDataUrl(dataUrl);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setQrError(getUserFacingError(error));
        }
      });

    return () => {
      active = false;
    };
  }, [verificationUrl]);

  async function copyVerificationUrl() {
    try {
      await navigator.clipboard.writeText(verificationUrl);
      setCopyMessage("Lien copié.");
    } catch {
      setCopyMessage("Copie indisponible. Sélectionnez le lien affiché pour le copier.");
    }
  }

  function downloadQrCode() {
    if (!qrDataUrl) {
      return;
    }
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `diploma-${diploma.id.slice(2, 10)}-qr.png`;
    link.click();
  }

  return (
    <article className="student-diploma-card">
      <div className="student-diploma-details">
        <div className="student-diploma-heading">
          <div className="diploma-row-icon"><FileCheck2 size={17} aria-hidden="true" /></div>
          <span className={`student-status student-status-${status.tone}`}>{status.label}</span>
        </div>
        <dl className="student-diploma-metadata">
          <div>
            <dt>Identifiant</dt>
            <dd><code>{diploma.id}</code></dd>
          </div>
          <div>
            <dt>Établissement émetteur</dt>
            <dd title={diploma.issuer}>{shortenAddress(diploma.issuer, 10)}</dd>
          </div>
          <div>
            <dt>Date d’émission</dt>
            <dd>{formatDate(diploma.issuedAt)}</dd>
          </div>
        </dl>
        <p className="student-diploma-hint">
          Le QR code contient uniquement un lien vers la vérification publique. Le PDF reste nécessaire
          pour confirmer son empreinte.
        </p>
        <div className="student-verification-link">
          <a href={verificationUrl}>{verificationUrl}</a>
        </div>
        <div className="student-qr-actions">
          <button className="button button-quiet" type="button" onClick={() => void copyVerificationUrl()}>
            <Copy size={15} aria-hidden="true" /> Copier le lien
          </button>
          <button
            className="button button-quiet"
            type="button"
            onClick={downloadQrCode}
            disabled={!qrDataUrl}
          >
            <Download size={15} aria-hidden="true" /> Télécharger le QR
          </button>
          {copyMessage && <span className="student-copy-message" role="status">{copyMessage}</span>}
        </div>
      </div>
      <div className="student-qr">
        {qrDataUrl ? (
          <img src={qrDataUrl} alt={`QR code de vérification du diplôme ${diploma.id}`} />
        ) : qrError ? (
          <span className="student-qr-error">{qrError}</span>
        ) : (
          <LoaderCircle className="spin" size={20} aria-label="Génération du QR code" />
        )}
        <span><QrCode size={13} aria-hidden="true" /> Lien de vérification</span>
      </div>
    </article>
  );
}

export function StudentPage() {
  const wallet = useWallet();
  const [loadedData, setLoadedData] = useState<{
    key: string;
    provider: BrowserProvider;
    diplomas: StudentDiplomaRecord[];
    error: string | null;
  } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const requestKey =
    wallet.address && wallet.chainId !== null
      ? `${wallet.address.toLowerCase()}:${wallet.chainId}:${refreshKey}`
      : null;
  const currentData =
    requestKey && loadedData?.key === requestKey && loadedData.provider === wallet.provider
      ? loadedData
      : null;
  const loadStatus: LoadStatus =
    !wallet.address || !wallet.provider
      ? "idle"
      : !currentData
        ? "loading"
        : currentData.error
          ? "error"
          : "ready";
  const diplomas = currentData?.diplomas ?? [];

  useEffect(() => {
    let active = true;
    const provider = wallet.provider;
    const account = wallet.address;
    if (!provider || !account) {
      return () => {
        active = false;
      };
    }

    const key = `${account.toLowerCase()}:${wallet.chainId}:${refreshKey}`;
    void getStudentDiplomas(provider, account)
      .then((records) => {
        if (active) {
          setLoadedData({
            key,
            provider,
            diplomas: records.reverse(),
            error: null,
          });
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setLoadedData({
            key,
            provider,
            diplomas: [],
            error: getUserFacingError(loadError),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [wallet.provider, wallet.address, wallet.chainId, refreshKey]);

  return (
    <div className="page-content">
      <PageHeader
        eyebrow="ESPACE PERSONNEL"
        title="Espace étudiant"
        description="Consultez les diplômes associés à l’adresse de votre wallet, directement depuis le registre."
        action={
          wallet.address ? (
            <span className="role-pill role-active"><WalletCards size={15} aria-hidden="true" /> {shortenAddress(wallet.address)}</span>
          ) : (
            <button
              className="button button-primary"
              type="button"
              onClick={() => void wallet.connect()}
              disabled={wallet.isConnecting}
            >
              <WalletCards size={15} aria-hidden="true" />
              {wallet.isConnecting ? "Connexion…" : "Connecter MetaMask"}
            </button>
          )
        }
      />

      <Feedback tone="info">
        Les diplômes sont indexés par adresse Ethereum sur une blockchain publique. N’utilisez pas une adresse
        liée à votre identité publique si vous ne souhaitez pas exposer cette association.
      </Feedback>

      <Panel
        title="Diplômes associés à cette adresse"
        description="Chaque statut est relu sur le contrat : révocation et autorisation actuelle de l’émetteur sont prises en compte."
        action={
          wallet.address && loadStatus !== "loading" ? (
            <button
              className="icon-button"
              type="button"
              aria-label="Actualiser les diplômes"
              onClick={() => setRefreshKey((current) => current + 1)}
            >
              <RefreshCw size={16} aria-hidden="true" />
            </button>
          ) : null
        }
      >
        {!wallet.address ? (
          <div className="empty-state">
            <div className="empty-icon"><WalletCards size={20} aria-hidden="true" /></div>
            <p>Connectez le wallet étudiant pour consulter les diplômes associés à son adresse.</p>
          </div>
        ) : loadStatus === "loading" ? (
          <div className="empty-state">
            <LoaderCircle className="spin" size={22} aria-label="Chargement des diplômes" />
            <p>Lecture du registre pour {shortenAddress(wallet.address)}…</p>
          </div>
        ) : loadStatus === "error" ? (
          <div className="student-load-error">
            <Feedback tone="error">{currentData?.error ?? "Impossible de lire le registre."}</Feedback>
            <button className="button button-quiet" type="button" onClick={() => setRefreshKey((current) => current + 1)}>
              <RefreshCw size={15} aria-hidden="true" /> Réessayer
            </button>
          </div>
        ) : diplomas.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><FileCheck2 size={20} aria-hidden="true" /></div>
            <p>Aucun diplôme n’est actuellement associé à cette adresse sur le contrat configuré.</p>
          </div>
        ) : (
          <div className="student-diploma-list">
            {diplomas.map((diploma) => (
              <StudentDiplomaCard key={diploma.id} diploma={diploma} />
            ))}
          </div>
        )}
      </Panel>

      <Link className="text-link" to="/verify">
        Vérifier un diplôme avec son PDF <ArrowRight size={15} aria-hidden="true" />
      </Link>
    </div>
  );
}
