import {
  adminClient,
  anonClient,
  clientIp,
  preflight,
  rateLimited,
  type ApiRequest,
  type ApiResponse,
} from "./_lib.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (preflight(req, res)) return;

  try {
    const { username, password } = req.body || {};
    if (typeof username !== "string" || typeof password !== "string") {
      res.status(400).json({ code: "invalid_credentials" });
      return;
    }

    if (
      rateLimited(res, `login-ip:${clientIp(req)}`, 20, 60_000) ||
      rateLimited(res, `login-user:${username.trim().toLowerCase()}`, 8, 60_000)
    ) {
      return;
    }

    const admin = adminClient();
    const { data: profiles, error: lookupError } = await admin
      .from("profiles")
      .select("id")
      .ilike("username", username.trim().replace(/[\\%_]/g, "\\$&"))
      .limit(1);
    if (lookupError) throw lookupError;

    const id = profiles?.[0]?.id;
    const email = id
      ? (await admin.auth.admin.getUserById(id)).data.user?.email
      : undefined;
    if (!email) {
      res.status(401).json({ code: "invalid_credentials" });
      return;
    }

    const { data, error } = await anonClient().auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      const status = error.status === 429 ? 429 : error.status === 400 ? 400 : 401;
      res.status(status).json({ code: error.code });
      return;
    }

    res.status(200).json({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
  } catch (err) {
    console.error("login failed:", err);
    res.status(500).json({ code: "server_error" });
  }
}
