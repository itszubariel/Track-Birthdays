import { languages, translations } from "./i18n.ts";
import "./fx.ts";
import "./pages.ts";
import { initSeason } from "./season.ts";

initSeason();

const supported = (code: string | null | undefined): string | null =>
  languages.some((l) => l.code === code) ? (code as string) : null;

export function setLanguage(langCode: string): void {
  localStorage.setItem("lang", langCode);
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const text = (translations as Record<string, Record<string, string> | undefined>)[
      el.getAttribute("data-i18n") ?? ""
    ]?.[langCode];
    if (text) el.innerHTML = text;
  });
  document.documentElement.lang = langCode;
  document.dispatchEvent(new CustomEvent("langchange"));
}

const lang =
  supported(localStorage.getItem("lang")) ??
  supported(navigator.language?.slice(0, 2)) ??
  "en";
setLanguage(lang);

const langLabel = document.getElementById("lang-label");
if (langLabel) langLabel.textContent = lang.toUpperCase();
