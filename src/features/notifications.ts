import { Capacitor } from "@capacitor/core";
import { showToast } from "./toast";

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY;

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    view[i] = rawData.charCodeAt(i);
  }
  return view;
}

async function saveSubscription(
  userId: string,
  key: "token" | "endpoint",
  subscription: { token?: string; endpoint?: string; platform?: string },
): Promise<void> {
  const { supabase } = await import("../services/supabase");
  const { data: existing, error } = await supabase
    .from("push_subscriptions")
    .select("id")
    .eq("user_id", userId)
    .eq(`subscription->>${key}`, subscription[key]!)
    .limit(1);
  if (error) throw error;
  if (existing.length > 0) return;
  const { error: insertError } = await supabase
    .from("push_subscriptions")
    .insert({ user_id: userId, subscription });
  if (insertError) throw insertError;
}

const PUSH_TOKEN_KEY = "tb_push_token";
let pushHandles: { remove: () => Promise<void> }[] = [];

async function initCapacitorPush(userId: string, ask: boolean) {
  const { PushNotifications } = await import("@capacitor/push-notifications");

  let permission = (await PushNotifications.checkPermissions()).receive;
  if (ask && permission !== "granted" && permission !== "denied") {
    permission = (await PushNotifications.requestPermissions()).receive;
  }
  if (permission !== "granted") throw new Error("permission-denied");

  await Promise.all(pushHandles.map((handle) => handle.remove().catch(() => {})));
  pushHandles = [];

  if (ask) {
    await PushNotifications.unregister();
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  pushHandles.push(
    await PushNotifications.addListener(
      "pushNotificationReceived",
      (notification) => {
        showToast(notification.title || notification.data?.title || "", "info");
      },
    ),
  );

  await PushNotifications.createChannel({
    id: "birthdays",
    name: "Birthday Notifications",
    importance: 5,
    visibility: 1,
    vibration: true,
  }).catch(() => {});
  await PushNotifications.deleteChannel({ id: "default" }).catch(() => {});

  let timer: ReturnType<typeof setTimeout> | undefined;
  let resolveToken!: (token: string) => void;
  let rejectToken!: (error: Error) => void;
  const registered = new Promise<string>((resolve, reject) => {
    resolveToken = resolve;
    rejectToken = reject;
    timer = setTimeout(() => reject(new Error("registration-timeout")), 15000);
  });
  pushHandles.push(
    await PushNotifications.addListener("registration", (t) =>
      resolveToken(t.value),
    ),
    await PushNotifications.addListener("registrationError", (e) =>
      rejectToken(new Error(`registration failed: ${e.error}`)),
    ),
  );
  registered.catch(() => {});
  try {
    await PushNotifications.register();
  } catch (error) {
    clearTimeout(timer);
    throw error;
  }
  const token = await registered.finally(() => clearTimeout(timer));

  const previous = localStorage.getItem(PUSH_TOKEN_KEY);
  if (previous && previous !== token) {
    const { supabase } = await import("../services/supabase");
    await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", userId)
      .eq("subscription->>token", previous)
      .then(
        () => {},
        () => {},
      );
  }
  localStorage.setItem(PUSH_TOKEN_KEY, token);
  await saveSubscription(userId, "token", { token, platform: "android" });
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    return reg;
  } catch (err) {
    console.error("Service worker registration failed:", err);
    return null;
  }
}

async function initWebPush(userId: string, ask: boolean) {
  if (!("Notification" in window)) throw new Error("unsupported");
  let permission = Notification.permission;
  if (ask && permission === "default") {
    permission = await Notification.requestPermission();
  }
  if (permission !== "granted") throw new Error("permission-denied");

  if (!(await registerServiceWorker())) throw new Error("no-service-worker");
  const reg = await navigator.serviceWorker.ready;
  const subscription =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    }));
  await saveSubscription(userId, "endpoint", subscription.toJSON());
}

export async function removePushSubscription(userId: string): Promise<void> {
  try {
    const { supabase } = await import("../services/supabase");
    if (Capacitor.isNativePlatform()) {
      const { PushNotifications } = await import(
        "@capacitor/push-notifications"
      );
      const token = localStorage.getItem(PUSH_TOKEN_KEY);
      if (token) {
        await supabase
          .from("push_subscriptions")
          .delete()
          .eq("user_id", userId)
          .eq("subscription->>token", token);
        localStorage.removeItem(PUSH_TOKEN_KEY);
      }
      if ((await PushNotifications.checkPermissions()).receive !== "granted") {
        return;
      }
      await PushNotifications.unregister();
    } else {
      const reg = await navigator.serviceWorker?.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (!sub) return;
      await supabase
        .from("push_subscriptions")
        .delete()
        .eq("user_id", userId)
        .eq("subscription->>endpoint", sub.endpoint);
      await sub.unsubscribe();
    }
  } catch (err) {
    console.error("Failed to remove push subscription:", err);
  }
}

export async function syncPushSubscription(userId: string): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) await initCapacitorPush(userId, false);
    else await initWebPush(userId, false);
  } catch (err) {
    console.warn("Push not registered:", err);
  }
}

export async function initNotifications(userId: string): Promise<void> {
  if (Capacitor.isNativePlatform()) await initCapacitorPush(userId, true);
  else await initWebPush(userId, true);
}
