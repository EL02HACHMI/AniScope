import { Link } from "react-router-dom";
import { LockKeyhole, Sparkles } from "lucide-react";
import { tr } from "./i18n";

export function PremiumLock() {
  return (
    <div className="premium-lock" role="status">
      <span className="premium-lock-icon" aria-hidden="true">
        <LockKeyhole size={20} />
      </span>
      <div>
        <strong>{tr("A more personal analysis is waiting for you")}</strong>
        <p>
          {tr(
            "Premium unlocks deeper audience analysis and your personal affinity score.",
          )}
        </p>
      </div>
      <Link to="/premium" className="button primary">
        <Sparkles size={15} aria-hidden="true" />
        {tr("See Premium")}
      </Link>
    </div>
  );
}
