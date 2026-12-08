import {
  adminClient,
  preflight,
  requireUser,
  type ApiRequest,
  type ApiResponse,
} from "./_lib.js";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (preflight(req, res)) return;

  try {
    const user = await requireUser(req, res);
    if (!user) return;

    const admin = adminClient();

    const bucket = admin.storage.from("avatars");
    const paths = [`${user.id}/avatar`];
    for (const folder of ["birthdays", "groups"]) {
      const { data, error } = await bucket.list(`${user.id}/${folder}`, {
        limit: 1000,
      });
      if (error) throw error;
      paths.push(...data.map((f) => `${user.id}/${folder}/${f.name}`));
    }
    const { error: storageError } = await bucket.remove(paths);
    if (storageError) throw storageError;

    for (const [table, column] of [
      ["push_subscriptions", "user_id"],
      ["birthdays", "user_id"],
      ["groups", "user_id"],
      ["profiles", "id"],
    ]) {
      const { error } = await admin.from(table).delete().eq(column, user.id);
      if (error) throw error;
    }

    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;

    res.status(200).json({ success: true });
  } catch (err) {
    console.error("delete-user failed:", err);
    res.status(500).json({ error: "Server error" });
  }
}
