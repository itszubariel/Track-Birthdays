import "../../css/seasons/newyear.css";
import type { SeasonTheme } from "../season.ts";

export const newyear: SeasonTheme = {
  colors: ["#ffc400", "#ff4d9a", "#3fb8e8", "#9b6bff"],
  particle:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 1l2.600 8.400L23 12l-8.400 2.600L12 23l-2.600-8.400L1 12l8.400-2.600z" fill="currentColor"/></svg>',
  count: 22,
  hat: '<path d="M30 6L52 54H8z" fill="#ff4d9a" stroke="#211713" stroke-width="3" stroke-linejoin="round"/><path d="M19 30h22l4.600 10H14.400z" fill="#ffc400"/><circle cx="30" cy="6" r="6" fill="#ffc400" stroke="#211713" stroke-width="3"/>',
  name: {
    en: "New Year",
    es: "Año Nuevo",
    fr: "Nouvel An",
    de: "Neujahr",
    da: "Nytår",
    ja: "お正月",
    ko: "새해",
    zh: "新年",
  },
  greeting: {
    en: "Happy New Year!",
    es: "¡Feliz Año Nuevo!",
    fr: "Bonne année !",
    de: "Frohes neues Jahr!",
    da: "Godt nytår!",
    ja: "あけましておめでとう！",
    ko: "새해 복 많이 받으세요!",
    zh: "新年快乐！",
  },
};
