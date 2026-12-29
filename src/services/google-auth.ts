import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { createClient } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { showToast } from "../features/toast";
import { t } from "./i18n";

const NATIVE_REDIRECT = "app.vercel.trackbirthdays.twa://auth";
const NATIVE_STORAGE_KEY = "sb-google-oauth";

const nativeClient = Capacitor.isNativePlatform()
  ? createClient(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY,
      {
        auth: {
          flowType: "pkce",
          storageKey: NATIVE_STORAGE_KEY,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      },
    )
  : null;

export async function signInWithGoogle(): Promise<void> {
  const client = nativeClient ?? supabase;
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: nativeClient
        ? NATIVE_REDIRECT
        : `${window.location.origin}/`,
      skipBrowserRedirect: !!nativeClient,
    },
  });
  if (error) {
    showToast(t("toast_error_generic"), "error");
    return;
  }
  if (nativeClient) await Browser.open({ url: data.url });
}

export function initGoogleRedirect(): void {
  if (!nativeClient) return;
  App.addListener("appUrlOpen", async ({ url }) => {
    if (!url.startsWith(NATIVE_REDIRECT)) return;
    Browser.close().catch(() => {});

    const code = new URL(url).searchParams.get("code");
    if (!code) {
      showToast(t("toast_error_generic"), "error");
      return;
    }
    const { data, error } =
      await nativeClient.auth.exchangeCodeForSession(code);
    if (error || !data.session) {
      showToast(t("toast_error_generic"), "error");
      return;
    }
    const { error: sessionError } = await supabase.auth.setSession(
      data.session,
    );
    localStorage.removeItem(NATIVE_STORAGE_KEY);
    if (sessionError) showToast(t("toast_error_generic"), "error");
  });
}
