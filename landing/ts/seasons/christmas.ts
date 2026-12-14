import "../../css/seasons/christmas.css";
import type { SeasonTheme } from "../season.ts";

export const christmas: SeasonTheme = {
  colors: ["#60d7ff", "#9be4ff", "#3fb8e8"],
  particle:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 3.500l3 2.500 3-2.500M9 20.500l3-2.500 3 2.500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  count: 18,
  hat: '<path d="M10 40C14 22 26 8 40 10c8 1 14 8 16 17l-9-3c3 6 4 11 4 16z" fill="#e8323c" stroke="#211713" stroke-width="3" stroke-linejoin="round"/><rect x="5" y="37" width="52" height="12" rx="6" fill="#fffaf0" stroke="#211713" stroke-width="3"/><circle cx="55" cy="28" r="7" fill="#fffaf0" stroke="#211713" stroke-width="3"/>',
  name: {
    en: "Christmas",
    es: "Navidad",
    fr: "Noël",
    de: "Weihnachten",
    da: "Jul",
    ja: "クリスマス",
    ko: "크리스마스",
    zh: "圣诞节",
  },
  greeting: {
    en: "Merry Christmas!",
    es: "¡Feliz Navidad!",
    fr: "Joyeux Noël !",
    de: "Frohe Weihnachten!",
    da: "Glædelig jul!",
    ja: "メリークリスマス！",
    ko: "메리 크리스마스!",
    zh: "圣诞快乐！",
  },
};
