import { useState } from "react";
import type { ReactNode } from "react";
import { ChevronDown, LockKeyhole, Sparkles } from "lucide-react";
import { tr } from "./i18n";

/**
 * Masque le contenu Premium derrière un bouton : rien n'est affiché
 * (ni flouté) tant que l'utilisateur ne demande pas à voir la section.
 */
export function PremiumGate({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="premium-gate">
      <button
        type="button"
        className="button secondary premium-gate-toggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? (
          <ChevronDown size={15} aria-hidden="true" />
        ) : (
          <LockKeyhole size={15} aria-hidden="true" />
        )}
        {open ? tr("Masquer") : label}
      </button>
      <div className={`collapsible${open ? " open" : ""}`} aria-hidden={!open}>
        <div className="collapsible-inner premium-gate-body">
          {children}
          <p className="premium-gate-note small muted">
            <Sparkles size={13} aria-hidden="true" />{" "}
            {tr("Fonctionnalité Premium · bientôt disponible")}
          </p>
        </div>
      </div>
    </div>
  );
}
