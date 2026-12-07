import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  FileCheck2,
  Fingerprint,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "../components/PageHeader";

const workflows = [
  {
    icon: ShieldCheck,
    title: "Administration",
    description: "Gérez les adresses des institutions autorisées à émettre des diplômes.",
    to: "/admin",
    label: "Ouvrir l’administration",
  },
  {
    icon: Building2,
    title: "Émission universitaire",
    description: "Empreintez un PDF localement et enregistrez son empreinte sur le registre.",
    to: "/institution",
    label: "Accéder à l’espace université",
  },
  {
    icon: FileCheck2,
    title: "Vérification publique",
    description: "La consultation publique sera disponible dans une prochaine étape.",
    to: "/verify",
    label: "Voir la page provisoire",
  },
];

export function HomePage() {
  return (
    <div className="page-content">
      <PageHeader
        eyebrow="REGISTRE NUMÉRIQUE · BLOCKCHAIN"
        title="Les diplômes, vérifiables en toute confiance."
        description="Un registre partagé pour permettre aux universités d’émettre des attestations numériques et d’en garantir l’authenticité."
      />

      <section className="welcome-panel">
        <div className="welcome-copy">
          <div className="welcome-kicker">
            <span className="welcome-kicker-line" />
            UNE PREUVE, PAS UN DOCUMENT
          </div>
          <h2>Authenticité inscrite.<br />Données protégées.</h2>
          <p>
            Seule l’empreinte SHA-256 du PDF est transmise au contrat. Le document reste sur votre
            appareil.
          </p>
          <Link className="button button-light" to="/institution">
            Commencer une émission <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <div className="welcome-visual" aria-hidden="true">
          <div className="visual-orbit orbit-outer" />
          <div className="visual-orbit orbit-inner" />
          <div className="visual-certificate">
            <div className="certificate-topline" />
            <div className="certificate-heading">DIPLOMA</div>
            <div className="certificate-line certificate-line-long" />
            <div className="certificate-line" />
            <div className="certificate-seal"><BadgeCheck size={26} /></div>
            <div className="certificate-hash">SHA-256 · 0x…</div>
          </div>
          <div className="visual-shield"><LockKeyhole size={20} /></div>
          <div className="visual-fingerprint"><Fingerprint size={19} /></div>
        </div>
      </section>

      <div className="section-title-row">
        <div>
          <p className="eyebrow">VOTRE ESPACE</p>
          <h2>Choisissez un parcours</h2>
        </div>
        <span className="section-caption">Accès selon les rôles du contrat</span>
      </div>

      <section className="workflow-grid" aria-label="Parcours disponibles">
        {workflows.map(({ icon: Icon, title, description, to, label }) => (
          <Link className="workflow-card" to={to} key={title}>
            <div className="workflow-icon"><Icon size={20} aria-hidden="true" /></div>
            <div className="workflow-card-body">
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <span className="workflow-link">{label}<ArrowUpRight size={15} aria-hidden="true" /></span>
          </Link>
        ))}
      </section>

      <div className="privacy-strip">
        <LockKeyhole size={17} aria-hidden="true" />
        <p>
          <strong>Confidentialité :</strong> les transactions blockchain sont publiques. N’inscrivez
          aucune donnée personnelle dans les métadonnées ou les références hors chaîne.
        </p>
      </div>
    </div>
  );
}
