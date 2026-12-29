import webpush from "npm:web-push@3.6.7";
import * as jose from "npm:jose@5";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY")!;
const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY")!;
const vapidEmail = Deno.env.get("VAPID_EMAIL")!;

webpush.setVapidDetails(
  `mailto:${vapidEmail}`,
  vapidPublicKey,
  vapidPrivateKey,
);

function daysUntil(
  dateStr: string,
  timeZone: string | null | undefined,
  at: Date,
): number {
  const [, month, day] = dateStr.split("-").map(Number);
  let now: string;
  try {
    now = at.toLocaleDateString("en-CA", {
      timeZone: timeZone || "UTC",
    });
  } catch {
    now = at.toISOString().slice(0, 10);
  }
  const [y, m, d] = now.split("-").map(Number);
  const today = Date.UTC(y, m - 1, d);
  let next = Date.UTC(y, month - 1, day);
  if (next < today) next = Date.UTC(y + 1, month - 1, day);
  return Math.round((next - today) / 86400000);
}

function isReminderTime(
  profile: {
    notification_time?: string | null;
    notification_time_local?: string | null;
    timezone?: string | null;
  },
  at: Date,
) {
  const utc = profile.notification_time?.slice(0, 5) ?? "09:00";
  let local = profile.notification_time_local?.slice(0, 5);
  if (!local && utc === "09:00") local = utc;
  let timeZone = local ? profile.timezone || "UTC" : "UTC";
  let now: string;
  const options = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const;
  try {
    now = at.toLocaleTimeString("en-GB", { ...options, timeZone });
  } catch {
    timeZone = "UTC";
    now = at.toLocaleTimeString("en-GB", { ...options, timeZone });
  }
  const [nh, nm] = now.split(":").map(Number);
  const [th, tm] = (local ?? utc).split(":").map(Number);
  const elapsed = (nh * 60 + nm - (th * 60 + tm) + 1440) % 1440;
  return elapsed < 30;
}

function localDate(at: Date, timeZone?: string | null): string {
  try {
    return at.toLocaleDateString("en-CA", { timeZone: timeZone || "UTC" });
  } catch {
    return at.toISOString().slice(0, 10);
  }
}

async function claimSend(
  birthdayId: string,
  days: number,
  sentOn: string,
): Promise<boolean> {
  const res = await fetch(
    `${supabaseUrl}/rest/v1/notification_log?on_conflict=birthday_id,offset_days,sent_on`,
    {
      method: "POST",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=ignore-duplicates,return=representation",
      },
      body: JSON.stringify({
        birthday_id: birthdayId,
        offset_days: days,
        sent_on: sentOn,
      }),
    },
  );
  if (!res.ok) throw new Error(`log ${res.status}: ${await res.text()}`);
  const rows = await res.json();
  return Array.isArray(rows) && rows.length > 0;
}

async function releaseSend(
  birthdayId: string,
  days: number,
  sentOn: string,
): Promise<void> {
  await fetch(
    `${supabaseUrl}/rest/v1/notification_log?birthday_id=eq.${birthdayId}&offset_days=eq.${days}&sent_on=eq.${sentOn}`,
    {
      method: "DELETE",
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
    },
  ).catch(() => {});
}

function getNotificationMessage(name: string, days: number, type?: string) {
  const isBirthday = !type || type === "birthday";
  const eventWord = isBirthday
    ? "birthday"
    : type === "anniversary"
      ? "anniversary"
      : "special day";
  const icon = isBirthday ? "🎂" : type === "anniversary" ? "💍" : "🎉";
  if (days === 0)
    return {
      title: `${icon} It's ${name}'s ${eventWord}!`,
      body: `Today is ${name}'s ${eventWord}, don't forget!`,
    };
  if (days === 1)
    return {
      title: `🎁 ${name}'s ${eventWord} is tomorrow!`,
      body: `Get ready to celebrate ${name} tomorrow!`,
    };
  if (days === 7)
    return {
      title: `📅 ${name}'s ${eventWord} in a week`,
      body: `${name}'s ${eventWord} is in 7 days, plan ahead!`,
    };
  if (days === 14 || days === 30)
    return {
      title: `📅 ${name}'s ${eventWord} in ${days === 14 ? "2 weeks" : "30 days"}`,
      body: `${name}'s ${eventWord} is in ${days} days, time to plan!`,
    };
  return null;
}

let fcmServiceAccount: any = null;
let fcmAccessToken: string | null = null;
let fcmTokenExpiry = 0;

async function getFCMServiceAccount() {
  if (!fcmServiceAccount) {
    fcmServiceAccount = JSON.parse(Deno.env.get("FCM_SERVICE_ACCOUNT")!);
  }
  return fcmServiceAccount;
}

async function getFCMAccessToken(): Promise<string> {
  if (fcmAccessToken && Date.now() < fcmTokenExpiry) {
    return fcmAccessToken;
  }

  const sa = await getFCMServiceAccount();
  const now = Math.floor(Date.now() / 1000);

  const jwt = await new jose.SignJWT({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: sa.token_uri,
    exp: now + 3600,
    iat: now,
  })
    .setProtectedHeader({ alg: "RS256" })
    .sign(await jose.importPKCS8(sa.private_key, "RS256"));

  const tokenRes = await fetch(sa.token_uri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`OAuth2 error: ${await tokenRes.text()}`);
  }

  const data = await tokenRes.json();
  fcmAccessToken = data.access_token;
  fcmTokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return fcmAccessToken!;
}

async function sendFCMNotification(
  token: string,
  title: string,
  body: string,
  birthdayId: string,
): Promise<void> {
  const sa = await getFCMServiceAccount();
  const accessToken = await getFCMAccessToken();

  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        message: {
          token,
          notification: { title, body },
          data: { title, body, birthdayId },
          android: {
            priority: "high",
            ttl: "21600s",
            notification: { channel_id: "birthdays" },
          },
        },
      }),
    },
  );

  if (!res.ok) {
    const errText = await res.text();
    const err: any = new Error(`FCM error ${res.status}: ${errText}`);
    err.statusCode = res.status;
    throw err;
  }
}

const PAGE_SIZE = 1000;

async function restGet(path: string): Promise<any[]> {
  const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
  });
  if (!res.ok) throw new Error(`REST ${res.status}: ${await res.text()}`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("REST returned non-array");
  return data;
}

async function fetchAllBirthdays(): Promise<any[]> {
  const all: any[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await restGet(
      `birthdays?select=*,profiles(*)&order=id&limit=${PAGE_SIZE}&offset=${offset}`,
    );
    all.push(...page);
    if (page.length < PAGE_SIZE) return all;
  }
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret) return new Response("CRON_SECRET not configured", { status: 500 });
  if (req.headers.get("x-cron-secret") !== secret) {
    return new Response("Forbidden", { status: 403 });
  }

  const now = new Date();
  let birthdays: any[];
  try {
    birthdays = await fetchAllBirthdays();
  } catch (err) {
    console.error("Birthdays fetch failed:", err);
    return new Response("Birthdays fetch failed", { status: 500 });
  }
  console.log("Birthdays fetched:", birthdays.length);

  const subsByUser = new Map<string, any[]>();
  let sent = 0;
  let failed = 0;

  for (const birthday of birthdays) {
    try {
      if (birthday.archived || birthday.notify === false) continue;
      if (typeof birthday.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(birthday.date)) continue;

      const profile = birthday.profiles;
      if (!profile) continue;

      const days = daysUntil(birthday.date, profile.timezone, now);
      const msg = getNotificationMessage(birthday.name, days, birthday.type);
      if (!msg || !(birthday.reminder_days ?? [7, 1, 0]).includes(days)) continue;
      if (!isReminderTime(profile, now)) continue;

      let subs = subsByUser.get(birthday.user_id);
      if (!subs) {
        subs = await restGet(
          `push_subscriptions?user_id=eq.${encodeURIComponent(birthday.user_id)}`,
        );
        subsByUser.set(birthday.user_id, subs);
      }
      if (!subs.length) continue;

      const sentOn = localDate(now, profile.timezone);
      if (!(await claimSend(birthday.id, days, sentOn))) continue;
      let delivered = 0;

      for (const sub of subs) {
        try {
          if (sub.subscription?.platform === "android") {
            await sendFCMNotification(
              sub.subscription.token,
              msg.title,
              msg.body,
              birthday.id,
            );
          } else {
            await webpush.sendNotification(
              sub.subscription,
              JSON.stringify({ ...msg, birthdayId: birthday.id }),
              { TTL: 6 * 3600, urgency: "high", timeout: 15000 },
            );
          }
          sent++;
          delivered++;
        } catch (err: any) {
          failed++;
          console.error("Failed:", birthday.id, err?.statusCode ?? "", err?.message ?? err);
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await fetch(
              `${supabaseUrl}/rest/v1/push_subscriptions?id=eq.${encodeURIComponent(sub.id)}&user_id=eq.${encodeURIComponent(birthday.user_id)}`,
              {
                method: "DELETE",
                headers: {
                  apikey: supabaseKey,
                  Authorization: `Bearer ${supabaseKey}`,
                },
              },
            ).catch(() => {});
            subsByUser.set(
              birthday.user_id,
              (subsByUser.get(birthday.user_id) ?? []).filter((x) => x.id !== sub.id),
            );
          }
        }
      }
      if (delivered === 0) await releaseSend(birthday.id, days, sentOn);
    } catch (err) {
      failed++;
      console.error("Birthday failed:", birthday?.id, err);
    }
  }

  console.log(`Done: sent=${sent} failed=${failed}`);
  return new Response(JSON.stringify({ sent, failed }), {
    headers: { "Content-Type": "application/json" },
  });
});
