import { showError } from "../services/errors";
import { t } from "../services/i18n";
import { updateBirthday } from "../services/store";
import { supabase } from "../services/supabase";

const OPTIONS = [30, 14, 7, 1, 0];
const DEFAULT_DAYS = [7, 1, 0];

type Target = { id: string; reminder_days?: number[] | null };

function chipStyle(on: boolean): string {
  return `border:2px solid var(--ink);border-radius:999px;padding:0.4rem 0.8rem;font-family:'Inter',sans-serif;font-size:0.76rem;font-weight:700;cursor:pointer;background:${on ? "var(--orange)" : "var(--paper)"};color:${on ? "var(--on-accent-light)" : "var(--muted)"};box-shadow:${on ? "2px 2px 0 var(--ink)" : "none"};transition:background-color 0.2s ease, color 0.2s ease;`;
}

export function reminderChips(birthday: Target): string {
  const days = birthday.reminder_days ?? DEFAULT_DAYS;
  const chips = OPTIONS.map(
    (d) =>
      `<button type="button" data-reminder-day="${d}" aria-pressed="${days.includes(d)}" style="${chipStyle(days.includes(d))}">${t(`reminder_${d}`)}</button>`,
  ).join("");
  return `
    <button type="button" id="reminder-toggle" aria-expanded="false" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;background:none;border:none;border-top:2px solid var(--ink);margin-top:0.85rem;padding:0.75rem 0 0;cursor:pointer;font-family:'Inter',sans-serif;font-size:0.82rem;font-weight:700;color:var(--muted);">
      <span>${t("reminder_heading")}</span>
      <span style="display:flex;align-items:center;gap:4px;">
        <span id="reminder-count">${days.length}</span>
        <span aria-hidden="true" class="material-symbols-outlined" id="reminder-chevron" style="font-size:1.2rem;transition:transform 0.2s ease;">expand_more</span>
      </span>
    </button>
    <div id="reminder-options" style="display:none;flex-wrap:wrap;gap:8px;margin-top:0.75rem;">${chips}</div>`;
}

export function bindReminderChips(birthday: Target): void {
  const chips = document.querySelectorAll<HTMLButtonElement>(
    "[data-reminder-day]",
  );
  const toggle = document.getElementById("reminder-toggle");
  document.getElementById("notify-card")?.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    if (!toggle || target.closest("label, #reminder-options")) return;
    if (document.getElementById("reminder-card")?.style.display === "none")
      return;
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    document.getElementById("reminder-options")!.style.display = open
      ? "flex"
      : "none";
    document.getElementById("reminder-chevron")!.style.transform = open
      ? "rotate(180deg)"
      : "";
  });
  const paint = (days: number[]) => {
    const count = document.getElementById("reminder-count");
    if (count) count.textContent = String(days.length);
    chips.forEach((chip) => {
      const on = days.includes(Number(chip.dataset.reminderDay));
      chip.setAttribute("aria-pressed", String(on));
      chip.style.cssText = chipStyle(on);
    });
  };
  const apply = (days: number[] | null) => {
    birthday.reminder_days = days;
    updateBirthday(birthday.id, { reminder_days: days });
    paint(days ?? DEFAULT_DAYS);
  };

  chips.forEach((chip) =>
    chip.addEventListener("click", async () => {
      const previous = birthday.reminder_days ?? null;
      const current = previous ?? DEFAULT_DAYS;
      const day = Number(chip.dataset.reminderDay);
      const next = current.includes(day)
        ? current.filter((d) => d !== day)
        : OPTIONS.filter((d) => d === day || current.includes(d));
      if (next.length === 0) return;
      apply(next);
      const { error } = await supabase
        .from("birthdays")
        .update({ reminder_days: next })
        .eq("id", birthday.id);
      if (error) {
        apply(previous);
        showError("toast_failed_reminders", error);
      }
    }),
  );
}
