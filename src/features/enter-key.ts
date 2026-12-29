const BUTTON_FOR_INPUT: Record<string, string> = {
  email: "auth-btn",
  username: "auth-btn",
  password: "auth-btn",
  "confirm-password": "auth-btn",
  tos: "auth-btn",
  "reset-email": "reset-btn",
  "new-password": "update-password-btn",
  "confirm-new-password": "update-password-btn",
  "add-name": "add-save-btn",
  "add-day": "add-save-btn",
  "add-month": "add-save-btn",
  "add-year": "add-save-btn",
  "edit-name": "edit-save-btn",
  "edit-day": "edit-save-btn",
  "edit-month": "edit-save-btn",
  "edit-year": "edit-save-btn",
  "group-name": "save-group-btn",
  "gd-name": "gd-save",
  "gift-person": "gift-generate",
  "gift-interests": "gift-generate",
  "gift-dislikes": "gift-generate",
  "input-name": "save-name-btn",
  "input-username": "save-username-btn",
  "input-email": "save-email-btn",
  "bday-day": "save-bday-btn",
  "bday-month": "save-bday-btn",
  "bday-year": "save-bday-btn",
  "notif-time": "save-notif-btn",
  "delete-confirm-input": "delete-confirm-btn",
};

export function bindEnterKey(): void {
  document.addEventListener("keydown", (e) => {
    if (
      (e.key === "Enter" || e.key === " ") &&
      !e.repeat &&
      !e.isComposing &&
      e.target instanceof HTMLElement &&
      e.target.getAttribute("role") === "button" &&
      e.target.tabIndex === 0 &&
      !(e.target instanceof HTMLButtonElement)
    ) {
      e.preventDefault();
      e.target.click();
      return;
    }
    if (e.key !== "Enter" || e.repeat || e.isComposing) return;
    if (!(e.target instanceof HTMLInputElement)) return;
    const button = BUTTON_FOR_INPUT[e.target.id];
    if (!button) return;
    e.preventDefault();
    e.target.blur();
    document.getElementById(button)?.click();
  });
}
