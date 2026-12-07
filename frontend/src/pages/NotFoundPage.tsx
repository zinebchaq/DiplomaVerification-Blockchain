import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="not-found-panel">
      <span className="eyebrow">ERREUR 404</span>
      <h1>Cette page n’existe pas.</h1>
      <Link className="button button-primary" to="/">Retour à l’accueil</Link>
    </div>
  );
}
