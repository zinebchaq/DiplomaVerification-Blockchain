import { ArrowRight, LockKeyhole, WalletCards } from "lucide-react";
import { Link } from "react-router-dom";
import { Feedback } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { Panel } from "../components/Panel";

export function StudentPage() {
  return (
    <div className="page-content">
      <PageHeader
        eyebrow="ESPACE PERSONNEL"
        title="Espace étudiant"
        description="Une interface de consultation personnelle est prévue pour une prochaine étape."
      />
      <Panel title="Fonctionnalité en préparation" description="Aucun historique étudiant n’est chargé ou simulé ici.">
        <div className="placeholder-panel">
          <div className="placeholder-icon"><WalletCards size={24} aria-hidden="true" /></div>
          <h3>Vos diplômes, à portée de wallet</h3>
          <p>
            La consultation étudiante nécessite un parcours d’association d’identité respectueux de la
            confidentialité. Le registre actuel indexe les adresses publiquement ; cette page n’affiche
            donc pas automatiquement les diplômes d’un wallet.
          </p>
          <Link className="text-link" to="/verify">
            Découvrir la vérification publique <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </Panel>
      <Feedback tone="info">
        <LockKeyhole size={15} aria-hidden="true" /> L’adresse et l’index étudiant sont visibles sur une
        blockchain publique. N’utilisez pas de données personnelles en clair.
      </Feedback>
    </div>
  );
}
