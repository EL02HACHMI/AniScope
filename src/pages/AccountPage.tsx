import { tr, useLocale } from "../i18n";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, useAPI } from "../api";
import type { Config } from "../api";
import { Loading, Notice } from "../components";
type PersonalReview = {
  id: string;
  animeId: string;
  rating: number;
  text: string;
  viewingStatus: string;
  anime: {
    title: string;
  };
};
function EditReview({
  review,
  onSaved,
}: {
  review: PersonalReview;
  onSaved: () => void;
}) {
  const [text, setText] = useState(review.text);
  const [rating, setRating] = useState(review.rating);
  const [status, setStatus] = useState(review.viewingStatus);
  const mutation = useMutation({
    mutationFn: () =>
      api("/community/reviews/" + review.id, {
        method: "PUT",
        body: JSON.stringify({ text, rating, viewingStatus: status }),
      }),
    onSuccess: onSaved,
  });
  return (
    <form
      className="review-editor"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <label>
        {tr("Note /10") + " "}
        <input
          type="number"
          min={1}
          max={10}
          value={rating}
          onChange={(e) => setRating(Number(e.target.value))}
        />
      </label>
      <label>
        {tr("Statut d\u00E9clar\u00E9") + " "}
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          {["planned", "watching", "completed", "dropped"].map((s) => (
            <option key={s} value={s}>
              {tr(s)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {tr("Avis") + " "}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          required
          minLength={30}
          maxLength={8000}
        />
      </label>
      <button className="button" disabled={mutation.isPending}>
        {tr("Enregistrer") + " "}
      </button>
      {mutation.isError && <Notice error>{mutation.error.message}</Notice>}
    </form>
  );
}
export default function AccountPage() {
  const language = useLocale();
  const config = useAPI<Config>("/config");
  const me = useAPI<{
    id: string;
    name: string;
    email: string;
    admin: boolean;
  }>("/auth/me", config.data?.authEnabled === true);
  const watchlist = useAPI<
    {
      animeId: string;
      anime: {
        title: string;
      };
    }[]
  >("/watchlist", !!me.data);
  const preferences = useAPI<{
    genres: string[];
  }>("/preferences", !!me.data);
  const reviews = useAPI<PersonalReview[]>(
    "/community/reviews/mine",
    !!me.data,
  );
  const reports = useAPI<
    {
      id: string;
      reason: string;
      review: {
        id: string;
        text: string;
        user: {
          name: string;
        };
      };
    }[]
  >("/moderation/reports", me.data?.admin === true);
  const [register, setRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [genres, setGenres] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const client = useQueryClient();
  const refresh = () => {
    void client.invalidateQueries();
  };
  const login = useMutation({
    mutationFn: async () => {
      if (register)
        await api("/auth/register", {
          method: "POST",
          body: JSON.stringify({ name, email, password }),
        });
      return api("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
    },
    onSuccess: () => {
      setPassword("");
      refresh();
    },
  });
  const action = useMutation({
    mutationFn: ({
      path,
      method,
      body,
    }: {
      path: string;
      method: string;
      body?: unknown;
    }) => api(path, { method, body: body ? JSON.stringify(body) : undefined }),
    onSuccess: (_data, variables) => {
      if (variables.path === "/auth/logout" || variables.path === "/auth/me") {
        client.clear();
        setPassword("");
      }
      refresh();
    },
  });
  useEffect(() => {
    if (preferences.data) setGenres(preferences.data.genres);
  }, [preferences.data]);
  useEffect(() => {
    document.title = tr("Ma liste et mon compte — AniWorth");
  }, [language]);
  if (config.isLoading)
    return (
      <div className="container page">
        <Loading />
      </div>
    );
  if (!config.data?.authEnabled)
    return (
      <div className="container page narrow">
        <div className="eyebrow">{tr("VOTRE ESPACE") + " "}</div>
        <h1>{tr("Gardez vos d\u00E9couvertes \u00E0 port\u00E9e de main.")}</h1>
        <Notice>
          {tr(
            "Les comptes ne sont pas activ\u00E9s sur cette installation. L\u2019administrateur doit configurer PostgreSQL, appliquer les migrations et activer l\u2019authentification. La d\u00E9couverte publique est accessible.",
          ) + " "}
        </Notice>
        <Link to="/discover" className="button">
          {tr("Explorer les anime") + " "}
        </Link>
      </div>
    );
  return (
    <div className="container page">
      <div className="eyebrow">{tr("VOTRE ESPACE") + " "}</div>
      <h1>
        {me.data
          ? tr("Bonjour {0}.", [me.data.name])
          : tr("Vos prochaines histoires, au m\u00EAme endroit.")}
      </h1>
      {!me.data ? (
        <form
          className="panel auth-form"
          onSubmit={(e) => {
            e.preventDefault();
            login.mutate();
          }}
        >
          <div className="tabs">
            <button
              type="button"
              className={!register ? "active" : ""}
              onClick={() => setRegister(false)}
            >
              {tr("Connexion") + " "}
            </button>
            <button
              type="button"
              className={register ? "active" : ""}
              onClick={() => setRegister(true)}
            >
              {tr("Cr\u00E9er un compte") + " "}
            </button>
          </div>
          {register && (
            <label>
              {tr("Nom public") + " "}
              <input
                required
                minLength={2}
                maxLength={50}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="nickname"
              />
            </label>
          )}
          <label>
            {tr("Adresse e-mail") + " "}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </label>
          <label>
            {tr("Mot de passe (12 caract\u00E8res minimum)") + " "}
            <input
              type="password"
              minLength={12}
              maxLength={128}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          <button className="button" disabled={login.isPending}>
            {register ? tr("Cr\u00E9er mon compte") : tr("Me connecter")}
          </button>
          <small>
            {tr("En cr\u00E9ant un compte, consultez nos")}{" "}
            <Link to="/terms">{tr("conditions")}</Link>
            {tr("et notre")}{" "}
            <Link to="/privacy">{tr("politique de confidentialit\u00E9")}</Link>
            .
          </small>
          {login.isError && <Notice error>{login.error.message}</Notice>}
        </form>
      ) : (
        <>
          <div className="flex">
            <p className="muted">{me.data.email}</p>
            <button
              onClick={() =>
                action.mutate({ path: "/auth/logout", method: "POST" })
              }
            >
              {tr("D\u00E9connexion") + " "}
            </button>
          </div>
          <section className="content-section">
            <h2>
              {tr("Ma liste")}{" "}
              <span className="muted">({watchlist.data?.length || 0})</span>
            </h2>
            {watchlist.isLoading ? (
              <Loading />
            ) : watchlist.isError ? (
              <Notice error>{watchlist.error.message}</Notice>
            ) : watchlist.data?.length ? (
              watchlist.data.map((item) => (
                <div className="panel saved-row" key={item.animeId}>
                  <Link to={"/anime/" + item.animeId}>{item.anime.title}</Link>
                  <button
                    aria-label={tr("Retirer {0}", [item.anime.title])}
                    onClick={() =>
                      action.mutate({
                        path: "/watchlist/" + item.animeId,
                        method: "DELETE",
                      })
                    }
                  >
                    {tr("Supprimer")}
                  </button>
                </div>
              ))
            ) : (
              <Notice>
                {tr("Votre liste est vide. Ajoutez un titre depuis sa fiche.") +
                  " "}
              </Notice>
            )}
          </section>
          <section className="panel">
            <h2>{tr("Mes genres favoris")}</h2>
            <p>
              {tr(
                "Ces pr\u00E9f\u00E9rences vous permettent d\u2019explorer directement les genres que vous aimez.",
              ) + " "}
            </p>
            <div className="genre-checks">
              {config.data.genres.map((g) => (
                <label key={g}>
                  <input
                    type="checkbox"
                    checked={genres.includes(g)}
                    onChange={(e) =>
                      setGenres(
                        e.target.checked
                          ? [...genres, g]
                          : genres.filter((x) => x !== g),
                      )
                    }
                  />
                  {tr(g)}
                </label>
              ))}
            </div>
            <button
              className="button"
              onClick={() =>
                action.mutate({
                  path: "/preferences",
                  method: "PUT",
                  body: { genres },
                })
              }
            >
              {tr("Enregistrer mes pr\u00E9f\u00E9rences") + " "}
            </button>
            <div className="tags">
              {genres.map((g) => (
                <Link key={g} to={"/discover?genre=" + encodeURIComponent(g)}>
                  {tr("Explorer") + " "}
                  {g}
                </Link>
              ))}
            </div>
          </section>
          <section className="content-section">
            <h2>{tr("Mes avis")}</h2>
            {reviews.data?.length ? (
              reviews.data.map((r) => (
                <div className="panel" key={r.id}>
                  <div className="saved-row">
                    <Link to={"/anime/" + r.animeId}>
                      {r.anime.title} · {r.rating}/10
                    </Link>
                    <div className="flex">
                      <button
                        onClick={() =>
                          setEditing(editing === r.id ? null : r.id)
                        }
                      >
                        {tr("Modifier") + " "}
                      </button>
                      <button
                        aria-label={tr("Supprimer cet avis")}
                        onClick={() =>
                          action.mutate({
                            path: "/community/reviews/" + r.id,
                            method: "DELETE",
                          })
                        }
                      >
                        {tr("Supprimer")}
                      </button>
                    </div>
                  </div>
                  {editing === r.id ? (
                    <EditReview
                      review={r}
                      onSaved={() => {
                        setEditing(null);
                        refresh();
                      }}
                    />
                  ) : (
                    <p>{r.text}</p>
                  )}
                </div>
              ))
            ) : (
              <p className="muted">
                {tr("Vous n\u2019avez pas encore publi\u00E9 d\u2019avis.")}
              </p>
            )}
          </section>
          {me.data.admin && (
            <section className="panel">
              <h2>{tr("Mod\u00E9ration : signalements")}</h2>
              {reports.data?.map((report) => (
                <div className="panel" key={report.id}>
                  <b>{report.review.user.name}</b>
                  <p>{report.review.text}</p>
                  <p>
                    {tr("Motif :") + " "}
                    {report.reason}
                  </p>
                  <div className="flex">
                    <button
                      onClick={() =>
                        action.mutate({
                          path: "/moderation/reviews/" + report.review.id,
                          method: "PUT",
                          body: { hidden: true },
                        })
                      }
                    >
                      {tr("Masquer l\u2019avis") + " "}
                    </button>
                    <button
                      onClick={() =>
                        action.mutate({
                          path: "/moderation/reviews/" + report.review.id,
                          method: "PUT",
                          body: { hidden: false },
                        })
                      }
                    >
                      {tr("Conserver et r\u00E9soudre") + " "}
                    </button>
                  </div>
                </div>
              ))}
              {!reports.data?.length && (
                <p>{tr("Aucun signalement en attente.")}</p>
              )}
            </section>
          )}
          <section className="panel danger-zone">
            <h2>{tr("Supprimer mon compte")}</h2>
            <p>
              {tr(
                "Suppression d\u00E9finitive du profil, des sessions, de la liste, des pr\u00E9f\u00E9rences, avis et signalements personnels.",
              ) + " "}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                action.mutate({
                  path: "/auth/me",
                  method: "DELETE",
                  body: { password },
                });
              }}
            >
              <label>
                {tr("Confirmer avec votre mot de passe") + " "}
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </label>
              <button type="submit">
                {tr("Supprimer d\u00E9finitivement mon compte")}
              </button>
            </form>
          </section>
        </>
      )}
      {action.isError && <Notice error>{action.error.message}</Notice>}
      {action.isSuccess && (
        <Notice>{tr("Modification enregistr\u00E9e.")}</Notice>
      )}
    </div>
  );
}
