import "../css/season.css";
import settings from "../season.json";
import { christmas } from "./seasons/christmas.ts";
import { newyear } from "./seasons/newyear.ts";

export type Season = "christmas" | "newyear" | "none";

export interface SeasonTheme {
  colors: string[];
  particle: string;
  count: number;
  hat: string;
  name: Record<string, string>;
  greeting: Record<string, string>;
}

const SEASONS: Record<Exclude<Season, "none">, SeasonTheme> = {
  christmas,
  newyear,
};

const OFF: Record<string, string> = {
  en: "Off",
  es: "Sin tema",
  fr: "Aucun",
  de: "Aus",
  da: "Fra",
  ja: "オフ",
  ko: "끄기",
  zh: "关闭",
};

export const SEASON_OPTIONS = [...Object.keys(SEASONS), "none"] as Season[];

let layerHost: HTMLElement | null = null;
let readLanguage: () => string = () => document.documentElement.lang;

const svg = (body: string, box = "0 0 24 24") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`;

const uri = (markup: string) =>
  `data:image/svg+xml,${encodeURIComponent(markup)}`;

const asSeason = (value: string | null | undefined): Season =>
  SEASON_OPTIONS.includes(value as Season) ? (value as Season) : "none";

const defaultName = () =>
  localStorage.getItem("season_default") ?? settings.default;

export function getSeason(): Season {
  const [under, choice] = (localStorage.getItem("season") ?? "").split(":");
  return under === defaultName() && choice
    ? asSeason(choice)
    : asSeason(defaultName());
}

export async function refreshDefault(url: string): Promise<void> {
  try {
    const response = await fetch(url, { cache: "no-store" });
    const { default: value } = await response.json();
    if (typeof value !== "string" || value === defaultName()) return;
    localStorage.setItem("season_default", value);
    apply();
  } catch {}
}

export function seasonLabel(season: Season, language: string): string {
  const names = season === "none" ? OFF : SEASONS[season].name;
  return names[language] ?? names.en;
}

export function snowOn(): boolean {
  return localStorage.getItem("season_snow") !== "off";
}

export function setSeason(season: Season): void {
  localStorage.setItem("season", `${defaultName()}:${season}`);
  apply();
}

export function setSnow(on: boolean): void {
  localStorage.setItem("season_snow", on ? "on" : "off");
  apply();
}

function paintFavicon(hat: string | null): void {
  const icon =
    hat &&
    uri(
      svg(
        `<rect x="4" y="10" width="56" height="54" rx="15" fill="#211713"/><path d="M20 52V40h24v12zM24 40v-8h16v8zM30 32v-6h4v6z" fill="#ffb3b0"/><g transform="translate(-2 -3) rotate(-14 24 24) scale(.66)">${hat}</g>`,
        "0 0 64 64",
      ),
    );
  document
    .querySelectorAll<HTMLLinkElement>('link[rel="icon"]')
    .forEach((old) => {
      const link = document.createElement("link");
      link.rel = "icon";
      link.dataset.href = old.dataset.href ?? old.href;
      link.dataset.type = old.dataset.type ?? old.type;
      link.type = icon ? "image/svg+xml" : link.dataset.type;
      link.href = icon || link.dataset.href;
      old.remove();
      document.head.appendChild(link);
    });
}

function fall(season: SeasonTheme, host: HTMLElement): void {
  const layer = document.createElement("div");
  layer.className = "season-layer";
  layer.setAttribute("aria-hidden", "true");
  const count =
    window.innerWidth < 700 ? Math.ceil(season.count / 2) : season.count;
  layer.innerHTML = Array.from({ length: count }, (_, i) => {
    const x = ((i + Math.random() * 0.8) / count) * 100;
    const size = 9 + Math.random() * 11;
    const time = 11 + Math.random() * 12;
    const color = season.colors[i % season.colors.length];
    return `<span style="left:${x}%;color:${color};animation-duration:${time}s;animation-delay:${-Math.random() * time}s"><i style="width:${size}px;height:${size}px;animation-duration:${2 + Math.random() * 3}s">${season.particle}</i></span>`;
  }).join("");
  host.appendChild(layer);
}

function greet(): void {
  const name = getSeason();
  if (name === "none") return;
  const { greeting } = SEASONS[name];
  document.documentElement.style.setProperty(
    "--season-greeting",
    JSON.stringify(greeting[readLanguage()] ?? greeting.en),
  );
}

function apply(): void {
  const name = getSeason();
  const root = document.documentElement;
  document.querySelector(".season-layer")?.remove();
  if (name === "none") {
    delete root.dataset.season;
    paintFavicon(null);
    return;
  }
  const season = SEASONS[name];
  root.dataset.season = name;
  root.style.setProperty(
    "--season-hat",
    `url("${uri(svg(season.hat, "0 0 64 64"))}")`,
  );
  greet();
  paintFavicon(season.hat);
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (layerHost && snowOn() && !still) fall(season, layerHost);
}

export function initSeason(
  host: HTMLElement = document.body,
  language?: () => string,
): void {
  layerHost = host;
  if (language) readLanguage = language;
  document.addEventListener("langchange", greet);
  apply();
  window.addEventListener("load", () => setTimeout(apply, 300), {
    once: true,
  });
}
