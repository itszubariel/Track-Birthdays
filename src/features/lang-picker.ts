import { languages, getLang, setLang, t } from "../services/i18n";

export function langPicker(): string {
  return `
    <label style="position:relative;display:inline-flex;align-items:center;justify-content:center;gap:0.2rem;height:2.6rem;padding:0 0.7rem;border:2px solid var(--ink);border-radius:999px;box-shadow:4px 4px 0 var(--ink);background:var(--paper);color:var(--ink);font-size:0.75rem;font-weight:900;flex-shrink:0;cursor:pointer;">
      <span aria-hidden="true" class="material-symbols-outlined" style="font-size:1rem;">language</span>
      ${getLang().toUpperCase()}
      <select id="auth-lang" aria-label="${t("profile_language_title")}" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;">
        ${languages
          .map(
            (l) =>
              `<option value="${l.code}" ${l.code === getLang() ? "selected" : ""}>${l.native}</option>`,
          )
          .join("")}
      </select>
    </label>
  `;
}

export function bindLangPicker(rerender: () => void): void {
  document.getElementById("auth-lang")?.addEventListener("change", (e) => {
    const typed = Array.from(
      document.querySelectorAll<HTMLInputElement>("input[id]"),
    ).map((el) => ({ id: el.id, value: el.value, checked: el.checked }));

    setLang((e.target as HTMLSelectElement).value);
    rerender();

    for (const { id, value, checked } of typed) {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (!el) continue;
      el.value = value;
      el.checked = checked;
    }
  });
}
