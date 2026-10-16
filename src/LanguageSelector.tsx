import { useLocation, useNavigate } from "react-router-dom";
import {
  isLocale,
  localeNames,
  locales,
  setLocale,
  tr,
  useLocale,
} from "./i18n";
export function LanguageSelector() {
  const selected = useLocale();
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <label className="language-selector">
      <select
        aria-label={tr("Langue")}
        value={selected}
        onChange={(event) => {
          const next = event.target.value;
          if (!isLocale(next)) return;
          setLocale(next);
          const params = new URLSearchParams(location.search);
          if (params.has("lang")) {
            params.set("lang", next);
            navigate(
              { pathname: location.pathname, search: params.toString() },
              { replace: true },
            );
          }
        }}
      >
        {locales.map((language) => (
          <option
            key={language}
            value={language}
            lang={language}
            dir={language === "ar" ? "rtl" : "ltr"}
          >
            {localeNames[language]}
          </option>
        ))}
      </select>
    </label>
  );
}
