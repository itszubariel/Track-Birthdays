export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_KEY: string;
  CRON_SECRET?: string;
}

export default {
  async fetch(): Promise<Response> {
    return new Response("Track Birthdays Worker");
  },

  async scheduled(_event: any, env: Env, _ctx: any) {
    const res = await fetch(
      `${env.SUPABASE_URL}/functions/v1/send-birthday-notifications`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
          "Content-Type": "application/json",
          "x-cron-secret": env.CRON_SECRET ?? "",
        },
      },
    );
    const body = await res.text();
    console.log("Edge function response:", res.status, body);
    if (!res.ok) throw new Error(`Edge function failed: ${res.status}`);
  },
};
