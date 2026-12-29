import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { apiPost } from "../services/api";
import { showError } from "../services/errors";
import { wishPrompt } from "../services/prompts";
import { getLang, languages, t } from "../services/i18n";
import { showToast } from "./toast";

type WishTarget = { name: string; type: string };

const BUTTON_STYLE =
  "height:46px;border:2px solid var(--ink);border-radius:1rem;box-shadow:4px 4px 0 var(--ink);font-family:'Inter',sans-serif;font-weight:800;font-size:0.82rem;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;";

function aiLabel(): string {
  return `<span aria-hidden="true" class="material-symbols-outlined" style="font-size:1rem;">auto_awesome</span>${t("wish_ai")}`;
}

async function draftWithAI(target: WishTarget): Promise<string> {
  const language =
    languages.find((l) => l.code === getLang())?.name ?? "English";
  const prompt = wishPrompt(target.name, target.type, language);
  const response = await apiPost("/api/groq", { prompt });
  if (!response.ok) throw new Error(`groq ${response.status}`);
  const data = await response.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("empty reply");
  return text;
}

async function send(text: string): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) await Share.share({ text });
    else if (navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      showToast(t("wish_copied"), "success");
    }
    return true;
  } catch {
    return false;
  }
}

export function openWishSheet(
  host: HTMLElement,
  target: WishTarget,
  onSent: () => void,
): void {
  document.getElementById("wish-sheet")?.remove();
  const sheet = document.createElement("div");
  sheet.id = "wish-sheet";
  sheet.style.cssText =
    "position:absolute;inset:0;z-index:60;background:rgba(0,0,0,0.45);display:flex;align-items:flex-end;";
  sheet.innerHTML = `
    <style>
      #wish-ai, #wish-send { transition:transform 0.15s ease, box-shadow 0.15s ease, color 0.15s ease; }
      #wish-send:hover { transform:translate(3px,3px); box-shadow:1px 1px 0 var(--ink) !important; }
      #wish-ai:hover:not(:disabled) { transform:translate(2px,2px); box-shadow:1px 1px 0 var(--ink) !important; }
      #wish-ai:hover:not(:disabled) { color:var(--orange) !important; }
      #wish-close:hover { color:var(--orange) !important; }
    </style>
    <div style="width:100%;background:var(--cream);border-top:3px solid var(--ink);border-radius:1.5rem 1.5rem 0 0;padding:1.25rem 1.25rem calc(1.25rem + var(--sab));display:flex;flex-direction:column;gap:0.75rem;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <h2 style="font-family:'Archivo Black',sans-serif;font-size:1rem;text-transform:uppercase;letter-spacing:-0.04em;color:var(--ink);margin:0;">${t("wish_title")}</h2>
        <button id="wish-close" aria-label="${t("groups_modal_cancel")}" style="background:none;border:none;color:var(--muted);cursor:pointer;padding:0;display:flex;"><span aria-hidden="true" class="material-symbols-outlined">close</span></button>
      </div>
      <textarea id="wish-text" rows="4" style="width:100%;box-sizing:border-box;resize:none;background:var(--paper);border:2px solid var(--ink);border-radius:1rem;padding:0.8rem 1rem;color:var(--ink);font-family:'Inter',sans-serif;font-size:0.9rem;line-height:1.5;outline:none;"></textarea>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.6rem;">
        <button id="wish-ai" style="${BUTTON_STYLE}background:var(--paper);color:var(--ink);"></button>
        <button id="wish-send" style="${BUTTON_STYLE}background:var(--lime);color:var(--on-accent-dark);"></button>
      </div>
    </div>`;
  host.appendChild(sheet);

  const text = sheet.querySelector<HTMLTextAreaElement>("#wish-text")!;
  const aiButton = sheet.querySelector<HTMLButtonElement>("#wish-ai")!;
  const sendButton = sheet.querySelector<HTMLButtonElement>("#wish-send")!;
  const key =
    target.type === "anniversary" || target.type === "other"
      ? target.type
      : "birthday";
  text.value = t(`wish_msg_${key}`).replace("{name}", target.name);
  aiButton.innerHTML = aiLabel();
  sendButton.textContent = t("wish_send");

  sheet.addEventListener("click", (e) => {
    if (e.target === sheet) sheet.remove();
  });
  sheet
    .querySelector("#wish-close")!
    .addEventListener("click", () => sheet.remove());
  aiButton.addEventListener("click", async () => {
    aiButton.disabled = true;
    aiButton.textContent = t("wish_ai_loading");
    try {
      text.value = await draftWithAI(target);
    } catch (err) {
      showError("wish_ai_failed", err);
    } finally {
      aiButton.disabled = false;
      aiButton.innerHTML = aiLabel();
    }
  });
  sendButton.addEventListener("click", async () => {
    const message = text.value.trim();
    if (!message || !(await send(message))) return;
    sheet.remove();
    onSent();
  });
}
