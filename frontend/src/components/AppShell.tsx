import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Blocks,
  CircleHelp,
  FileCheck2,
  GraduationCap,
  LayoutDashboard,
  ShieldCheck,
  WalletCards,
} from "lucide-react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useRegistryConnection } from "../hooks/useRegistryConnection";
import { useWallet } from "../hooks/useWallet";
import { getStudentDiplomaIdsByStudent, hasRole } from "../services/diplomaRegistry";
import { shortenAddress } from "../services/format";

const navigation = [
  { to: "/", label: "Vue d’ensemble", icon: LayoutDashboard, end: true },
  { to: "/admin", label: "Administration", icon: ShieldCheck, end: false },
  { to: "/institution", label: "Université", icon: GraduationCap, end: false },
  { to: "/student", label: "Espace étudiant", icon: WalletCards, end: false },
  { to: "/verify", label: "Vérification publique", icon: FileCheck2, end: false },
];

const titles: Record<string, string> = {
  "/": "Vue d’ensemble",
  "/admin": "Administration",
  "/institution": "Espace université",
  "/student": "Espace étudiant",
  "/verify": "Vérification publique",
};

function networkName(chainId: bigint | null): string {
  if (chainId === null) {
    return "Réseau indisponible";
  }
  if (chainId === 1n) {
    return "Ethereum";
  }
  if (chainId === 11155111n) {
    return "Sepolia";
  }
  if (chainId === 31337n) {
    return "Hardhat local";
  }
  return `Chaîne ${chainId}`;
}

function WalletButton() {
  const wallet = useWallet();
  const registry = useRegistryConnection();
  const [role, setRole] = useState<{ account: string; label: string } | null>(null);

  useEffect(() => {
    let active = true;
    const provider = wallet.provider;
    const account = wallet.address;
    setRole(null);

    if (!registry.ready || !provider || !account) {
      return () => {
        active = false;
      };
    }

    void (async () => {
      try {
        const isAdmin = await hasRole(provider, "DEFAULT_ADMIN_ROLE", account);
        const isInstitution = isAdmin
          ? false
          : await hasRole(provider, "INSTITUTION_ROLE", account);
        const isStudent = isAdmin || isInstitution
          ? false
          : (await getStudentDiplomaIdsByStudent(provider, account)).length > 0;
        if (active) {
          setRole({
            account,
            label: isAdmin
              ? "Administrateur"
              : isInstitution
                ? "Université"
                : isStudent
                  ? "Étudiant"
                  : "Utilisateur",
          });
        }
      } catch {
        if (active) {
          setRole({ account, label: "Utilisateur" });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [registry.ready, wallet.provider, wallet.address, wallet.chainId]);

  if (wallet.address) {
    return (
      <div className="wallet-button wallet-connected">
        <span className="wallet-indicator" />
        <span>{role?.account === wallet.address ? role.label : "Utilisateur"}</span>
        <ArrowUpRight size={15} aria-hidden="true" />
      </div>
    );
  }

  return (
    <button
      className="wallet-button"
      type="button"
      onClick={() => void wallet.connect()}
      disabled={wallet.isConnecting}
    >
      <WalletCards size={16} aria-hidden="true" />
      {wallet.isConnecting ? "Connexion…" : "Connecter MetaMask"}
    </button>
  );
}

function ContractNotice() {
  const registry = useRegistryConnection();
  const wallet = useWallet();

  if (registry.status === "ready") {
    return (
      <div className="contract-notice notice-ready" role="status">
        <span className="notice-dot" />
        Contrat connecté · {shortenAddress(registry.config?.address ?? "")}
      </div>
    );
  }

  const messages: Record<string, string> = {
    checking: registry.message,
    unconfigured:
      "Contrat non configuré — renseignez VITE_DIPLOMA_REGISTRY_ADDRESS après le déploiement.",
    "invalid-configuration": registry.message,
    "wallet-unavailable": registry.message,
    "wrong-network": registry.message,
    "contract-missing": registry.message,
  };
  const isError = registry.status === "wrong-network" || registry.status === "invalid-configuration";

  return (
    <div className={`contract-notice ${isError ? "notice-error" : "notice-pending"}`} role="status">
      <CircleHelp size={17} aria-hidden="true" />
      <span>{messages[registry.status]}</span>
      {wallet.error && (
        <span className="notice-wallet-error">Wallet : {wallet.error}</span>
      )}
    </div>
  );
}

export function AppShell() {
  const location = useLocation();
  const wallet = useWallet();
  const currentTitle = titles[location.pathname] ?? "Page introuvable";
  const isPublicVerification = location.pathname === "/verify";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink className="brand" to="/" aria-label="Diploma, accueil">
          <span className="brand-mark">
            <GraduationCap size={23} strokeWidth={2.2} />
          </span>
          <span className="brand-copy">
            <strong>diploma</strong>
            <small>VERIFICATION NETWORK</small>
          </span>
        </NavLink>

        <div className="sidebar-label">ESPACE DE TRAVAIL</div>
        <nav className="main-navigation" aria-label="Navigation principale">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link${isActive ? " nav-link-active" : ""}`}
            >
              <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
              {to === "/verify" && <span className="nav-public-badge">PUBLIC</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-security-card">
          <span className="security-icon">
            <Blocks size={17} aria-hidden="true" />
          </span>
          <strong>Vérifiable par conception</strong>
          <p>Les empreintes sont ancrées sur la blockchain, jamais les documents.</p>
        </div>
        <div className="sidebar-footer">
          <span className="footer-status-dot" />
          <span>Réseau blockchain</span>
          <span className="footer-status-label">BÊTA</span>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-context">
            <span className="topbar-kicker">DIPLOMA REGISTRY</span>
            <span className="topbar-divider">/</span>
            <span className="topbar-title">{currentTitle}</span>
          </div>
          <div className="topbar-actions">
            {isPublicVerification ? (
              <div className="network-chip">Accès public · sans wallet</div>
            ) : (
              <>
                <div className="network-chip">
                  <span className={wallet.chainId ? "network-dot" : "network-dot network-dot-muted"} />
                  {networkName(wallet.chainId)}
                </div>
                <WalletButton />
              </>
            )}
          </div>
        </header>

        <main className="page-main">
          {!isPublicVerification && wallet.error && (
            <div className="wallet-error-banner" role="alert">
              <span>{wallet.error}</span>
              <button type="button" onClick={wallet.clearError} aria-label="Fermer le message d’erreur">
                ×
              </button>
            </div>
          )}
          {!isPublicVerification && <ContractNotice />}
          <Outlet />
        </main>

        <footer className="app-footer">
          <span>Diploma Registry</span>
          <span className="footer-separator">·</span>
          <span>Un projet de vérification décentralisée</span>
        </footer>
      </div>
    </div>
  );
}
