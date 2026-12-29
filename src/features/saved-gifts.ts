import { showError } from "../services/errors";
import { confirmDialog } from "./confirm-dialog";
import { t } from "../services/i18n";
import { getStore, updateBirthday } from "../services/store";
import { supabase } from "../services/supabase";
import { esc } from "../utils/utils";

export type SavedGift = { name: string; reason: string };

const LIMIT = 30;

function savedFor(birthdayId: string): SavedGift[] {
  return (
    getStore().birthdays.find((b) => b.id === birthdayId)?.saved_gifts ?? []
  );
}

export function isGiftSaved(birthdayId: string, name: string): boolean {
  return savedFor(birthdayId).some((g) => g.name === name);
}

export async function toggleSavedGift(
  birthdayId: string,
  gift: SavedGift,
): Promise<boolean> {
  const previous = savedFor(birthdayId);
  const exists = previous.some((g) => g.name === gift.name);
  const next = exists
    ? previous.filter((g) => g.name !== gift.name)
    : [...previous, { name: gift.name, reason: gift.reason }].slice(-LIMIT);
  updateBirthday(birthdayId, { saved_gifts: next });
  const { error } = await supabase
    .from("birthdays")
    .update({ saved_gifts: next })
    .eq("id", birthdayId);
  if (error) {
    updateBirthday(birthdayId, { saved_gifts: previous });
    showError("toast_failed_save_gift", error);
    return exists;
  }
  return !exists;
}

export function savedGiftsCard(birthdayId: string): string {
  const gifts = savedFor(birthdayId);
  if (!gifts.length) return "";
  return `
    <div class="detail-section-card" id="saved-gifts-card" style="cursor:pointer;">
      <button type="button" id="saved-gifts-toggle" aria-expanded="false" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;background:none;border:none;padding:0;cursor:pointer;font-family:'Inter',sans-serif;font-size:0.88rem;font-weight:700;color:var(--ink);">
        <span style="display:flex;align-items:center;gap:8px;">
          <span aria-hidden="true" class="material-symbols-outlined" style="color:var(--muted);font-size:1.1rem;">redeem</span>
          ${t("saved_gifts_heading")}
        </span>
        <span style="display:flex;align-items:center;gap:4px;color:var(--muted);">
          <span id="saved-gifts-count">${gifts.length}</span>
          <span aria-hidden="true" class="material-symbols-outlined" id="saved-gifts-chevron" style="font-size:1.2rem;transition:transform 0.2s ease;">expand_more</span>
        </span>
      </button>
      <div id="saved-gifts-list" style="display:none;flex-direction:column;gap:10px;margin-top:0.85rem;cursor:default;">
        ${gifts
          .map(
            (gift, i) => `
          <div data-saved-gift="${i}" style="display:flex;align-items:flex-start;gap:8px;border-top:2px solid var(--ink);padding-top:10px;">
            <div style="flex:1;min-width:0;">
              <p style="font-size:0.86rem;font-weight:700;color:var(--ink);margin:0 0 3px;">${esc(gift.name)}</p>
              <p style="font-size:0.76rem;color:var(--muted);margin:0;line-height:1.55;">${esc(gift.reason)}</p>
            </div>
            <button type="button" data-remove-gift="${i}" aria-label="${t("saved_gifts_remove")}" style="background:none;border:none;color:var(--muted);cursor:pointer;padding:6px;display:flex;">
              <span aria-hidden="true" class="material-symbols-outlined" style="font-size:1.2rem;">close</span>
            </button>
          </div>`,
          )
          .join("")}
      </div>
    </div>`;
}

export function bindSavedGiftsCard(birthdayId: string): void {
  const card = document.getElementById("saved-gifts-card");
  if (!card) return;
  const gifts = savedFor(birthdayId);

  card.addEventListener("click", async (e) => {
    const target = e.target as HTMLElement;
    const remove = target.closest<HTMLButtonElement>("[data-remove-gift]");
    if (remove) {
      const gift = gifts[Number(remove.dataset.removeGift)];
      const confirmed = await confirmDialog({
        icon: "redeem",
        title: t("saved_gifts_remove"),
        message: t("saved_gifts_confirm").replace("{name}", () => gift.name),
        confirm: t("saved_gifts_remove"),
        danger: true,
      });
      if (!confirmed) return;
      remove.disabled = true;
      if (await toggleSavedGift(birthdayId, gift)) {
        remove.disabled = false;
        return;
      }
      remove.closest("[data-saved-gift]")?.remove();
      const left = savedFor(birthdayId).length;
      document.getElementById("saved-gifts-count")!.textContent = String(left);
      if (!left) card.remove();
      return;
    }
    if (target.closest("#saved-gifts-list")) return;
    const toggle = document.getElementById("saved-gifts-toggle")!;
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    document.getElementById("saved-gifts-list")!.style.display = open
      ? "flex"
      : "none";
    document.getElementById("saved-gifts-chevron")!.style.transform = open
      ? "rotate(180deg)"
      : "";
  });
}
