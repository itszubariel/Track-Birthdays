import { Capacitor } from "@capacitor/core";
import { supabase } from "./supabase";

const WEB_ORIGIN = "https://app.trackbirthdays.com";

export function appOrigin(): string {
  return Capacitor.isNativePlatform() ? WEB_ORIGIN : window.location.origin;
}

export async function apiPost(path: string, body: unknown): Promise<Response> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return fetch(`${appOrigin()}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(session && { Authorization: `Bearer ${session.access_token}` }),
    },
    body: JSON.stringify(body),
  });
}
