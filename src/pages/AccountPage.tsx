import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ApiError } from "../api";
import { accountReturnPath, useAccount } from "../auth";
import { tr } from "../i18n";

export default function AccountPage() {
  const account = useAccount();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = accountReturnPath(params.get("next"));
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Your account · AniWorth";
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (new TextEncoder().encode(password).length > 72) {
      setError(
        "Your password must be at most 72 UTF-8 bytes. Try a shorter password.",
      );
      return;
    }
    try {
      await account.authenticate(mode, {
        email: email.trim(),
        password,
        ...(mode === "register" ? { name: name.trim() } : {}),
      });
      setPassword("");
      navigate(next, { replace: true });
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.code === "INVALID_CREDENTIALS"
          ? "Email or password is incorrect."
          : cause instanceof ApiError && cause.status === 429
            ? "Too many attempts. Please wait before trying again."
            : cause instanceof Error
              ? cause.message
              : "We could not connect to your account. Please try again.",
      );
    }
  }

  async function logout() {
    setError("");
    try {
      await account.logout();
      setPassword("");
    } catch {
      setError("Sign out failed. Please try again.");
    }
  }

  return (
    <main className="container page account-page">
      <div className="eyebrow">ANIWORTH / ACCOUNT</div>
      <h1>
        {tr(account.user ? "Your account" : "Your Premium, wherever you watch")}
      </h1>
      <p className="lead">
        {tr(
          "Browse AniWorth freely. An account keeps your Premium subscription connected to you across devices.",
        )}
      </p>
      {account.pending ? (
        <p role="status">{tr("Checking your account…")}</p>
      ) : account.error ? (
        <section className="panel account-panel">
          <p role="alert">
            {tr(
              "Account services are temporarily unavailable. Please try again shortly.",
            )}
          </p>
          <button
            className="button secondary"
            onClick={() => {
              if (account.config.error) void account.config.refetch();
              else void account.refresh();
            }}
          >
            {tr("Try again")}
          </button>
        </section>
      ) : !account.enabled ? (
        <section className="panel account-panel">
          <p role="status">
            {tr(
              "Accounts are not available on this deployment yet. Please come back later.",
            )}
          </p>
          <Link className="button secondary" to="/">
            {tr("Keep exploring")}
          </Link>
        </section>
      ) : account.user ? (
        <section
          className="panel account-panel"
          aria-label={tr("Account details")}
        >
          <h2>{account.user.name}</h2>
          <p className="account-email">{account.user.email}</p>
          <div className="account-actions">
            <Link className="button primary" to={next}>
              {tr("Your Premium subscription")}
            </Link>
            <button
              className="button secondary"
              type="button"
              disabled={account.busy}
              onClick={() => void logout()}
            >
              {tr(account.busy ? "Signing out…" : "Sign out")}
            </button>
          </div>
        </section>
      ) : (
        <section className="panel account-panel">
          <h2>
            {tr(mode === "login" ? "Welcome back" : "Create your account")}
          </h2>
          <form
            className="account-form"
            onSubmit={(event) => void submit(event)}
            aria-busy={account.busy}
          >
            {mode === "register" && (
              <label htmlFor="account-name">
                {tr("Name")}
                <input
                  id="account-name"
                  name="name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={50}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={account.busy}
                />
              </label>
            )}
            <label htmlFor="account-email">
              {tr("Email")}
              <input
                id="account-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={account.busy}
              />
            </label>
            <label htmlFor="account-password">
              {tr("Password")}
              <input
                id="account-password"
                name="password"
                type="password"
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
                required
                minLength={12}
                maxLength={72}
                aria-describedby="account-password-help"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={account.busy}
              />
            </label>
            <p id="account-password-help" className="small muted">
              {tr(
                "Use at least 12 characters. Never reuse a password from another service.",
              )}
            </p>
            <button
              className="button primary"
              type="submit"
              disabled={account.busy}
            >
              {tr(
                account.busy
                  ? "Connecting…"
                  : mode === "login"
                    ? "Sign in"
                    : "Create account",
              )}
            </button>
          </form>
          <p className="account-switch">
            {tr(
              mode === "login"
                ? "New to AniWorth?"
                : "Already have an account?",
            )}{" "}
            <button
              className="account-text-button"
              type="button"
              disabled={account.busy}
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setPassword("");
                setError("");
              }}
            >
              {tr(mode === "login" ? "Create an account" : "Sign in")}
            </button>
          </p>
          <p className="small muted">
            {tr("By continuing, you agree to our")}{" "}
            <Link to="/terms">{tr("Terms")}</Link> {tr("and")}{" "}
            <Link to="/privacy">{tr("Privacy policy")}</Link>.
          </p>
        </section>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <p className="muted small account-free-note">
        {tr(
          "No account is needed for anime search, audience reviews or the shared verdict.",
        )}
      </p>
    </main>
  );
}
