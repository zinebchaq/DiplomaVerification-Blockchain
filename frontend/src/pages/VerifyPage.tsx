import { ArrowRight, FileCheck2, Fingerprint, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Feedback } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { Panel } from "../components/Panel";

export function VerifyPage() {
  return (
    <div className="page-content">
      <PageHeader
        eyebrow="ACCÈS PUBLIC"
        title="Vérification de diplôme"
        description="La vérification publique sans authentification est prévue dans une prochaine étape."
      />
      <Panel title="Vérification en préparation" description="Aucune vérification fictive n’est effectuée sur cette page.">
        <div className="placeholder-panel">
          <div className="placeholder-icon"><FileCheck2 size={24} aria-hidden="true" /></div>
          <h3>Vérifier une preuve, pas un fichier téléversé</h3>
          <p>
            Le parcours final comparera l’identifiant du diplôme et l’empreinte SHA-256 du PDF avec les
            données du contrat. Le PDF ne doit pas être téléversé vers un serveur ni envoyé sur la blockchain.
          </p>
          <Link className="text-link" to="/institution">
            Retourner à l’émission universitaire <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </Panel>
      <div className="verification-principles">
        <div><Fingerprint size={19} /><span>SHA-256 calculé dans le navigateur</span></div>
        <div><ShieldCheck size={19} /><span>Contrat comme source d’autorité</span></div>
      </div>
      <Feedback tone="info">
        La page est provisoire. Aucun résultat n’est présenté tant que le parcours de vérification n’est pas implémenté.
      </Feedback>
    </div>
  );
}
