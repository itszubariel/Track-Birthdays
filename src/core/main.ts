import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import "../style.css";
import { supabase } from "../services/supabase";
import { renderAuth } from "../pages/auth";
import { renderApp, setCurrentPage } from "./app";
import { registerSW } from "virtual:pwa-register";
import { renderResetPassword } from "../pages/resetPassword";
import { renderOnboarding } from "../pages/onboarding";
import { showSplash, hideSplash } from "../features/splash";
import { loadAll, clearStore, getStore } from "../services/store";
import type { User } from "@supabase/supabase-js";
import { checkForUpdate } from "../features/update-check";
import { resetSubviewStacks } from "./nav-state";
import { initGoogleRedirect } from "../services/google-auth";
import { showError } from "../services/errors";
import { saveLangToAccount, useAccountLang } from "../services/lang-sync";
import { syncPushSubscription } from "../features/notifications";
import { bindEnterKey } from "../features/enter-key";
import { initSmoothScroll } from "../features/smooth-scroll";
import {
  applyPendingBirthday,
  initOpenBirthday,
} from "../features/open-birthday";
import { initSeason, refreshDefault } from "../../landing/ts/season";
import { getLang } from "../services/i18n";

registerSW({ immediate: true });
if (navigator.serviceWorker?.controller) {
  navigator.serviceWorker.addEventListener("controllerchange", () =>
    location.reload(),
  );
}
bindEnterKey();
initSmoothScroll();

if (Capacitor.isNativePlatform()) {
  const matchSystemBars = () =>
    SystemBars.setStyle({
      style:
        document.documentElement.getAttribute("data-theme") === "dark"
          ? SystemBarsStyle.Dark
          : SystemBarsStyle.Light,
    }).catch(console.warn);
  new MutationObserver(matchSystemBars).observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  matchSystemBars();
  document.querySelector<HTMLDivElement>(
    "#app",
  )!.innerHTML = `<div id="phone-screen" style="width:100%;height:100dvh;border-radius:0;overflow:hidden;position:relative;"></div>`;
} else {
  document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
    <div id="phone-shell">
      <div id="phone-screen"></div>
    </div>
  `;
}
(window as any).__root = () => document.getElementById("phone-screen")!;

initSeason(document.getElementById("phone-shell") ?? document.body, getLang);
if (Capacitor.isNativePlatform())
  refreshDefault("https://app.trackbirthdays.com/season.json");

showSplash();

let isAuthenticated = false;
let authListenerRegistered = false;

async function routeAuthenticatedUser(fallbackUser?: User | null) {
  if (localStorage.getItem("tb_lang")) saveLangToAccount().catch(() => {});
  else await useAccountLang().catch(() => false);
  const { data, error: userError } = await supabase.auth.getUser();
  const user =
    data.user ??
    (userError?.name === "AuthRetryableFetchError" ? fallbackUser : null);
  if (!user) {
    await hideSplash();
    renderAuth();
    return;
  }
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, onboarding_complete")
    .eq("id", user.id)
    .maybeSingle();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session && session.user.email !== user.email) {
    await supabase.auth.refreshSession();
  }
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const known = (getStore().profile as { timezone?: string | null } | null)?.timezone;
  if (known !== timezone) {
    supabase
      .from("profiles")
      .update({ timezone })
      .eq("id", user.id)
      .then(
        () => {},
        () => {},
      );
  }
  const onboarded =
    profile?.onboarding_complete || user.user_metadata?.onboarding_complete;
  if (!onboarded && !error) {
    await hideSplash();
    renderOnboarding((window as any).__root());
  } else {
    await hideSplash();
    applyPendingBirthday();
    renderApp();
    checkForUpdate();
    syncPushSubscription(user.id);
  }
}

async function init() {
  if (authListenerRegistered) return;
  authListenerRegistered = true;
  initOpenBirthday();

  const hashParams = new URLSearchParams(window.location.hash.substring(1));
  const isRecovery = hashParams.get("type") === "recovery";

  if (isRecovery) {
    await hideSplash();
    renderResetPassword();
    return;
  }

  const oauthFailed =
    hashParams.has("error") ||
    new URLSearchParams(window.location.search).has("error");

  const {
    data: { session },
  } = await supabase.auth.getSession();
  isAuthenticated = !!session;

  if (session) {
    try {
      await Promise.all([
        loadAll(session.user.id),
        new Promise<void>((resolve) => setTimeout(resolve, 400)),
      ]);
      await routeAuthenticatedUser(session.user);
    } catch {
      await hideSplash();
      renderAuth();
    }
  } else {
    await hideSplash();
    renderAuth();
    if (oauthFailed) {
      showError("err_google");
      history.replaceState(null, "", window.location.pathname);
    }
  }

  supabase.auth.onAuthStateChange(async (_event, _session) => {
    if (_event === "INITIAL_SESSION") return;
    if (_event === "TOKEN_REFRESHED") return;
    if (_event === "USER_UPDATED") return;

    if (_event === "SIGNED_IN") {
      if (!isAuthenticated && _session) {
        isAuthenticated = true;
        resetSubviewStacks();
        showSplash();
        try {
          await Promise.all([
            loadAll(_session.user.id),
            new Promise<void>((resolve) => setTimeout(resolve, 400)),
          ]);
          await routeAuthenticatedUser(_session.user);
        } catch {
          await hideSplash();
          renderAuth();
        }
      }
      return;
    }

    if (_event === "SIGNED_OUT") {
      isAuthenticated = false;
      clearStore();
      resetSubviewStacks();
      setCurrentPage("birthdays");
      hideSplash();
      renderAuth();
      return;
    }

    if (_event === "PASSWORD_RECOVERY") {
      renderResetPassword();
    }
  });

  initGoogleRedirect();

  window.addEventListener("storage", async (e) => {
    if (e.key === "onboarding_complete") {
      const {
        data: { session: s },
      } = await supabase.auth.getSession();
      if (s) renderApp();
    }
  });
}

init().catch(async () => {
  await hideSplash();
  renderAuth();
});
