import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { renderApp, setCurrentPage } from "../core/app";
import { setSubviewStack } from "../core/nav-state";

let pending: string | null = null;

export function applyPendingBirthday(): void {
  if (!pending) return;
  setSubviewStack("birthdays", [
    { kind: "detail", birthdayId: pending, returnTo: "birthdays" },
  ]);
  setCurrentPage("birthdays");
  pending = null;
}

function openBirthday(id: unknown): void {
  if (typeof id !== "string" || !id) return;
  pending = id;
  if (!document.getElementById("app-nav")) return;
  applyPendingBirthday();
  renderApp();
}

export function initOpenBirthday(): void {
  const url = new URL(window.location.href);
  const fromUrl = url.searchParams.get("birthday");
  if (fromUrl) {
    url.searchParams.delete("birthday");
    history.replaceState(history.state, "", url);
    openBirthday(fromUrl);
  }

  navigator.serviceWorker?.addEventListener("message", (event) => {
    if (event.data?.type === "open-birthday")
      openBirthday(event.data.birthdayId);
  });

  if (Capacitor.isNativePlatform()) {
    PushNotifications.addListener("pushNotificationActionPerformed", (action) =>
      openBirthday(action.notification.data?.birthdayId),
    );
  }
}
