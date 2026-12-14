import { showToast } from "../features/toast";
import { t } from "./i18n";

function reasonKey(err: unknown): string {
  const e = (err ?? {}) as {
    message?: string;
    code?: string;
    status?: number;
    statusCode?: number | string;
  };
  const message = e.message ?? "";
  const status = Number(e.status ?? e.statusCode ?? 0);
  if (
    !navigator.onLine ||
    /failed to fetch|networkerror|network request|load failed/i.test(message)
  ) {
    return "err_offline";
  }
  if (
    status === 429 ||
    /rate limit|too many|security purposes/i.test(message)
  ) {
    return "err_rate_limit";
  }
  if (status === 401 || /jwt|not signed in|\b401\b/i.test(message)) {
    return "err_session";
  }
  if (e.code === "email_address_invalid" || /email address/i.test(message)) {
    return "err_invalid_email";
  }
  if (e.code === "same_password") return "err_same_password";
  if (e.code === "weak_password") return "err_weak_password";
  if (e.code === "23505") return "err_duplicate";
  return "err_try_again";
}

export function showError(key: string, err?: unknown): void {
  showToast(`${t(key)}. ${t(reasonKey(err))}`, "error", undefined, 6000);
}
