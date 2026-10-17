import { LockKeyhole, Sparkles } from "lucide-react";
import { tr } from "./i18n";

export function PremiumLock() {
  return (
    <div className="premium-lock" role="status">
      <span className="premium-lock-icon" aria-hidden="true">
        <LockKeyhole size={20} />
      </span>
      <div>
        <strong>{tr("Une analyse plus personnelle arrive bientôt")}</strong>
        <p>
          {tr(
            "Débloquez le verdict AniWorth et votre affinité personnalisée dès que Premium sera disponible.",
          )}
        </p>
      </div>
      <button type="button" className="button primary" disabled>
        <Sparkles size={15} aria-hidden="true" />
        {tr("Premium bientôt disponible")}
      </button>
    </div>
  );
}
