import { FormEvent, useState } from "react";
import { useAPI, type Config } from "../api";
import { tr } from "../i18n";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  CONTACT_PHONE_DISPLAY,
} from "../shared/contact";

type Submission = "idle" | "sending" | "success" | "mailto" | "error";
const endpoint = import.meta.env.VITE_FORMSPREE_ENDPOINT as string | undefined;

export default function ContactPage() {
  const config = useAPI<Config>("/config");
  const email = config.data?.contactEmail || CONTACT_EMAIL;
  const [status, setStatus] = useState<Submission>("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!endpoint) {
      const data = new FormData(event.currentTarget);
      const subject = String(data.get("subject") || "AniWorth contact");
      const body = `From: ${data.get("name")} <${data.get("email")}>\n\n${data.get("message")}`;
      window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      setStatus("mailto");
      return;
    }
    setStatus("sending");
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        body: new FormData(event.currentTarget),
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error("CONTACT_SUBMISSION_FAILED");
      event.currentTarget.reset();
      setStatus("success");
    } catch {
      setError(tr("Envoi impossible. Réessayez ou écrivez-nous directement."));
      setStatus("error");
    }
  }

  return (
    <div className="container page prose">
      <div className="eyebrow">ANIWORTH / CONTACT</div>
      <h1>{tr("Contactez-nous")}</h1>
      <p className="lead">
        {tr(
          "Une question, une suggestion, ou un problème ? Nous sommes là pour vous aider.",
        )}
      </p>
      <p>
        <a className="text-link" href={`mailto:${email}`}>
          {email}
        </a>{" "}
        ·{" "}
        <a className="text-link" href={`tel:${CONTACT_PHONE}`}>
          {CONTACT_PHONE_DISPLAY}
        </a>{" "}
        · {tr("Nous répondons sous 48h.")}
      </p>
      <form className="contact-form panel" onSubmit={submit}>
        <label>
          {tr("Nom")}
          <input name="name" required maxLength={120} autoComplete="name" />
        </label>
        <label>
          {tr("Email")}
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
          />
        </label>
        <label>
          {tr("Sujet")}
          <input name="subject" required maxLength={160} />
        </label>
        <label>
          {tr("Message")}
          <textarea name="message" required minLength={10} maxLength={4000} />
        </label>
        <button
          className="button primary"
          type="submit"
          disabled={status === "sending"}
        >
          {status === "sending" ? tr("Envoi en cours…") : tr("Envoyer")}
        </button>
        <div aria-live="polite" role={status === "error" ? "alert" : "status"}>
          {status === "success" && (
            <p className="form-success">{tr("Message envoyé. Merci !")}</p>
          )}
          {status === "mailto" && (
            <p className="form-success">
              {tr(
                "Votre application e-mail devrait s’ouvrir. Sinon, écrivez à {0}.",
                [email],
              )}
            </p>
          )}
          {status === "error" && <p className="form-error">{error}</p>}
        </div>
      </form>
    </div>
  );
}
