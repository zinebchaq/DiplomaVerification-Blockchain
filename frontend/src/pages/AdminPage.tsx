import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Building2, CircleCheck, LoaderCircle, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { Feedback } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { Panel } from "../components/Panel";
import { useRegistryConnection } from "../hooks/useRegistryConnection";
import { useWallet } from "../hooks/useWallet";
import {
  authorizeInstitution,
  getAuthorizedInstitutions,
  hasRole,
  revokeInstitution,
} from "../services/diplomaRegistry";
import { getUserFacingError } from "../services/errors";
import { shortenAddress } from "../services/format";
import { isAddress, ZeroAddress } from "ethers";

type AdminAccess = "disconnected" | "checking" | "authorized" | "unauthorized" | "error";
type ResolvedAdminAccess = Exclude<AdminAccess, "disconnected">;
type TransactionState = { tone: "success" | "error"; message: string } | null;

export function AdminPage() {
  const wallet = useWallet();
  const registry = useRegistryConnection();
  const [resolvedAccess, setResolvedAccess] = useState<{
    key: string;
    status: ResolvedAdminAccess;
  } | null>(null);
  const [institutions, setInstitutions] = useState<string[]>([]);
  const [addressInput, setAddressInput] = useState("");
  const [transaction, setTransaction] = useState<TransactionState>(null);
  const [pendingAddress, setPendingAddress] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const accessKey =
    wallet.address && wallet.chainId !== null && registry.config
      ? `${registry.config.address}:${wallet.chainId}:${wallet.address.toLowerCase()}`
      : null;
  const access: AdminAccess =
    !registry.ready || !wallet.address
      ? "disconnected"
      : accessKey && resolvedAccess?.key === accessKey
        ? resolvedAccess.status
        : "checking";

  const refreshInstitutions = useCallback(() => {
    if (accessKey) {
      setResolvedAccess({ key: accessKey, status: "checking" });
    }
    setRefreshKey((current) => current + 1);
  }, [accessKey]);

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
        const isAdmin = await hasRole(provider, "DEFAULT_ADMIN_ROLE", account);
        if (!active) {
          return;
        }
        if (!isAdmin) {
          setInstitutions([]);
          setResolvedAccess({ key, status: "unauthorized" });
          return;
        }
        setResolvedAccess({ key, status: "checking" });
        const allowed = await getAuthorizedInstitutions(provider);
        if (active) {
          setInstitutions(allowed);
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

  async function submitAuthorization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTransaction(null);

    if (!wallet.provider || !wallet.address || !registry.ready) {
      setTransaction({ tone: "error", message: "Connectez MetaMask et configurez le contrat avant de continuer." });
      return;
    }
    if (!isAddress(addressInput.trim()) || addressInput.trim() === ZeroAddress) {
      setTransaction({ tone: "error", message: "Saisissez une adresse Ethereum valide et non nulle." });
      return;
    }

    setPendingAddress(addressInput.trim());
    try {
      const txHash = await authorizeInstitution(wallet.provider, wallet.address, addressInput.trim());
      setTransaction({
        tone: "success",
        message: `Institution autorisée. Transaction confirmée : ${txHash}`,
      });
      setAddressInput("");
      refreshInstitutions();
    } catch (error) {
      setTransaction({ tone: "error", message: getUserFacingError(error) });
    } finally {
      setPendingAddress(null);
    }
  }

  async function removeInstitution(institution: string) {
    if (!wallet.provider || !wallet.address) {
      setTransaction({ tone: "error", message: "Connectez le wallet administrateur avant de continuer." });
      return;
    }

    setPendingAddress(institution);
    setTransaction(null);
    try {
      const txHash = await revokeInstitution(wallet.provider, wallet.address, institution);
      setTransaction({
        tone: "success",
        message: `Autorisation retirée. Transaction confirmée : ${txHash}`,
      });
      refreshInstitutions();
    } catch (error) {
      setTransaction({ tone: "error", message: getUserFacingError(error) });
    } finally {
      setPendingAddress(null);
    }
  }

  return (
    <div className="page-content">
      <PageHeader
        eyebrow="CONTRÔLE DES ACCÈS"
        title="Administration"
        description="Autorisez les établissements qui peuvent émettre des diplômes sur le registre."
        action={
          <div className={`role-pill ${access === "authorized" ? "role-active" : "role-inactive"}`}>
            <ShieldCheck size={15} aria-hidden="true" />
            {access === "authorized" ? "Administrateur" : "Rôle administrateur"}
          </div>
        }
      />

      {!wallet.address && (
        <Feedback tone="info">Connectez le wallet de déploiement pour vérifier le rôle administrateur.</Feedback>
      )}
      {access === "checking" && (
        <Feedback tone="info">Lecture du rôle et de l’historique des autorisations sur le contrat…</Feedback>
      )}
      {access === "unauthorized" && (
        <Feedback tone="error">
          Ce compte ne possède pas <code>DEFAULT_ADMIN_ROLE</code>. Les contrôles d’accès du contrat restent
          l’autorité, même si l’interface est accessible.
        </Feedback>
      )}
      {access === "error" && (
        <Feedback tone="error">La lecture du rôle ou des événements a échoué. Vérifiez le réseau et la configuration.</Feedback>
      )}

      {transaction && <Feedback tone={transaction.tone}>{transaction.message}</Feedback>}

      <div className="admin-grid">
        <Panel
          className="panel-emphasis"
          title="Autoriser une institution"
          description="L’adresse devra détenir INSTITUTION_ROLE pour émettre des diplômes."
        >
          <form className="form-stack" onSubmit={(event) => void submitAuthorization(event)}>
            <label htmlFor="institution-address">Adresse Ethereum de l’établissement</label>
            <div className="input-with-icon">
              <Building2 size={17} aria-hidden="true" />
              <input
                id="institution-address"
                autoComplete="off"
                inputMode="text"
                placeholder="0x…"
                value={addressInput}
                onChange={(event) => setAddressInput(event.target.value)}
                disabled={!registry.ready || access !== "authorized" || pendingAddress !== null}
                aria-describedby="institution-address-help"
              />
            </div>
            <p className="field-help" id="institution-address-help">
              Utilisez une adresse de wallet contrôlée par l’université.
            </p>
            <button
              className="button button-primary"
              type="submit"
              disabled={!registry.ready || access !== "authorized" || pendingAddress !== null}
            >
              {pendingAddress && !institutions.includes(pendingAddress)
                ? <LoaderCircle className="spin" size={16} aria-hidden="true" />
                : <Plus size={16} aria-hidden="true" />}
              Autoriser l’adresse
            </button>
          </form>
        </Panel>

        <Panel
          title="Institutions autorisées"
          description="Liste reconstruite à partir des événements RoleGranted et RoleRevoked du contrat."
          action={<span className="count-chip">{access === "authorized" ? institutions.length : "—"}</span>}
        >
          {access !== "authorized" ? (
            <div className="empty-state">
              <div className="empty-icon"><Building2 size={20} aria-hidden="true" /></div>
              <p>La liste apparaît après la vérification du rôle administrateur.</p>
            </div>
          ) : institutions.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon"><Building2 size={20} aria-hidden="true" /></div>
              <p>Aucune institution autorisée dans les événements disponibles.</p>
            </div>
          ) : (
            <ul className="institution-list">
              {institutions.map((institution) => (
                <li className="institution-row" key={institution}>
                  <span className="institution-avatar"><Building2 size={17} aria-hidden="true" /></span>
                  <span className="institution-address">
                    <strong>{shortenAddress(institution, 8)}</strong>
                    <small>{institution}</small>
                  </span>
                  <span className="institution-status"><CircleCheck size={15} /> Autorisée</span>
                  <button
                    className="icon-button danger-action"
                    type="button"
                    aria-label={`Retirer l’autorisation de ${institution}`}
                    title="Retirer l’autorisation"
                    disabled={pendingAddress !== null}
                    onClick={() => void removeInstitution(institution)}
                  >
                    {pendingAddress === institution
                      ? <LoaderCircle className="spin" size={17} aria-hidden="true" />
                      : <Trash2 size={17} aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="privacy-strip">
        <ShieldCheck size={17} aria-hidden="true" />
        <p>
          La permission est vérifiée à nouveau par le smart contract lors de chaque transaction.
          Le contrôle visuel de cette page ne remplace jamais cette validation.
        </p>
      </div>
    </div>
  );
}
