import { t } from "../services/i18n";
import { esc } from "../utils/utils";
import { animateModalIn, bindButtonFeedback } from "./animations";

type ConfirmOptions = {
  icon: string;
  title: string;
  message: string;
  confirm: string;
  danger?: boolean;
};

const BUTTON_STYLE =
  "height:44px;border:2px solid var(--ink);border-radius:999px;box-shadow:3px 3px 0 var(--ink);font-family:'Inter',sans-serif;font-size:0.85rem;cursor:pointer;";

let settlePrevious: ((answer: boolean) => void) | null = null;

export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  const host = document.querySelector<HTMLElement>(".app-shell");
  if (!host) return Promise.resolve(false);
  settlePrevious?.(false);
  settlePrevious = null;
  document.getElementById("confirm-dialog")?.remove();
  const accent = options.danger ? "var(--pink)" : "var(--orange)";
  const overlay = document.createElement("div");
  overlay.id = "confirm-dialog";
  overlay.style.cssText =
    "position:absolute;inset:0;z-index:9000;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;padding:1.5rem;touch-action:none;";
  overlay.innerHTML = `
    <div role="dialog" aria-modal="true" style="background:var(--paper);border:3px solid var(--ink);border-radius:1.5rem;box-shadow:8px 8px 0 var(--ink);padding:1.75rem;width:100%;max-width:340px;">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:0.75rem;">
        <span aria-hidden="true" class="material-symbols-outlined" style="color:${accent};font-size:1.25rem;font-variation-settings:'FILL' 1;">${options.icon}</span>
        <h3 style="font-family:'Archivo Black',sans-serif;font-size:1rem;text-transform:uppercase;letter-spacing:-0.04em;color:var(--ink);margin:0;">${esc(options.title)}</h3>
      </div>
      <p style="font-size:0.85rem;color:var(--muted);margin:0 0 1.25rem;line-height:1.55;overflow-wrap:anywhere;">${esc(options.message)}</p>
      <div style="display:flex;gap:8px;">
        <button type="button" data-answer="no" style="${BUTTON_STYLE}flex:1;background:var(--cream);color:var(--muted);font-weight:700;">${esc(t("birthdays_detail_cancel_button"))}</button>
        <button type="button" data-answer="yes" style="${BUTTON_STYLE}flex:2;background:${accent};color:var(--on-accent-light);font-weight:900;">${esc(options.confirm)}</button>
      </div>
    </div>`;
  host.appendChild(overlay);
  animateModalIn(overlay);
  bindButtonFeedback(overlay);

  return new Promise((resolve) => {
    settlePrevious = resolve;
    overlay.addEventListener("click", (e) => {
      const target = e.target as HTMLElement;
      const answer =
        target.closest<HTMLElement>("[data-answer]")?.dataset.answer;
      if (!answer && target !== overlay) return;
      overlay.remove();
      settlePrevious = null;
      resolve(answer === "yes");
    });
  });
}
