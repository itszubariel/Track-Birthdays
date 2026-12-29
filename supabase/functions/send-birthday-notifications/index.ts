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

function daysUntil(dateStr: string, timeZone?: string | null): number {
  const [, month, day] = dateStr.split("-").map(Number);
  let now: string;
  try {
    now = new Date().toLocaleDateString("en-CA", {
      timeZone: timeZone || "UTC",
    });
  } catch {
    now = new Date().toISOString().slice(0, 10);
  }
  const [y, m, d] = now.split("-").map(Number);
  const today = Date.UTC(y, m - 1, d);
  let next = Date.UTC(y, month - 1, day);
  if (next < today) next = Date.UTC(y + 1, month - 1, day);
  return Math.round((next - today) / 86400000);
}

function isReminderTime(profile: {
  notification_time?: string | null;
  notification_time_local?: string | null;
  timezone?: string | null;
}) {
  const utc = profile.notification_time?.slice(0, 5) ?? "09:00";
  let local = profile.notification_time_local?.slice(0, 5);
  if (!local && utc === "09:00") local = utc;
  let timeZone = local ? profile.timezone || "UTC" : "UTC";
  let now: string;
  const options = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const;
  try {
    now = new Date().toLocaleTimeString("en-GB", { ...options, timeZone });
  } catch {
    timeZone = "UTC";
    now = new Date().toLocaleTimeString("en-GB", { ...options, timeZone });
  }
  return now === (local ?? utc);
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
  if (secret && req.headers.get("x-cron-secret") !== secret) {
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

  for (const birthday of birthdays) {
    if (birthday.archived) {
      console.log(`Archived, skipping ${birthday.id}`);
      continue;
    }
    if (birthday.notify === false) {
      console.log(`Notifications disabled for ${birthday.id}`);
      continue;
    }

    const days = daysUntil(birthday.date, birthday.profiles?.timezone);
    const msg = getNotificationMessage(birthday.name, days, birthday.type);
    if (!msg || !(birthday.reminder_days ?? [7, 1, 0]).includes(days)) {
      console.log(`No notification needed for ${birthday.id}`);
      continue;
    }

    const profile = birthday.profiles;
    if (!profile) {
      console.log(`No profile for ${birthday.id}`);
      continue;
    }

    if (!isReminderTime(profile)) {
      console.log(`Not time yet for ${birthday.id}`);
      continue;
    }

    const subRes = await fetch(
      `${supabaseUrl}/rest/v1/push_subscriptions?user_id=eq.${birthday.user_id}`,
      {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
      },
    );
    const subs = await subRes.json();
    if (!subs?.length) {
      console.log(`No subscriptions for ${birthday.id}`);
      continue;
    }

    for (const sub of subs) {
      try {
        if (sub.subscription?.platform === "android") {
          await sendFCMNotification(
            sub.subscription.token,
            msg.title,
            msg.body,
            birthday.id,
          );
          console.log("Sent FCM to", birthday.id);
        } else {
          await webpush.sendNotification(
            sub.subscription,
            JSON.stringify({ ...msg, birthdayId: birthday.id }),
          );
          console.log("Sent web push to", birthday.id);
        }
      } catch (err: any) {
        console.error("Failed:", birthday.id, err);
        if (err.statusCode === 404 || err.statusCode === 410) {
          await fetch(
            `${supabaseUrl}/rest/v1/push_subscriptions?id=eq.${sub.id}`,
            {
              method: "DELETE",
              headers: {
                apikey: supabaseKey,
                Authorization: `Bearer ${supabaseKey}`,
              },
            },
          );
          console.log("Deleted expired subscription for", birthday.id);
        }
      }
    }
  }

  return new Response("Done");
});
