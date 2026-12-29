import { Capacitor } from "@capacitor/core";
import { supabase } from "../services/supabase";
import { showToast } from "../features/toast";
import { t } from "../services/i18n";
import { apiPost, appOrigin } from "../services/api";
import { signInWithGoogle } from "../services/google-auth";
import { langPicker, bindLangPicker } from "../features/lang-picker";
import { showError } from "../services/errors";
import { esc } from "../utils/utils";

function getTheme(): string {
  return document.documentElement.getAttribute("data-theme") || "dark";
}

function setTheme(theme: string): void {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
}

function themeToggleBtn(): string {
  return `
    <button id="theme-toggle" type="button" aria-label="Toggle dark mode" style="
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.6rem;
      height: 2.6rem;
      border: 2px solid var(--ink);
      border-radius: 999px;
      box-shadow: 4px 4px 0 var(--ink);
      background: var(--paper);
      color: var(--ink);
      cursor: pointer;
      flex-shrink: 0;
      padding: 0;
      transition: transform 0.15s ease, box-shadow 0.15s ease,
        background-color 0.3s ease, color 0.3s ease, border-color 0.3s ease;
    ">
      <svg id="icon-sun-svg" style="width:1.1rem;height:1.1rem;display:none;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="5"/>
        <line x1="12" y1="1" x2="12" y2="3"/>
        <line x1="12" y1="21" x2="12" y2="23"/>
        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
        <line x1="1" y1="12" x2="3" y2="12"/>
        <line x1="21" y1="12" x2="23" y2="12"/>
        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
      </svg>
      <svg id="icon-moon-svg" style="width:1.1rem;height:1.1rem;display:block;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
      </svg>
    </button>
  `;
}

function bindThemeToggle(): void {
  const btn = document.getElementById("theme-toggle");
  if (!btn) return;

  function syncIcons(): void {
    const dark = getTheme() === "dark";
    const sun = document.getElementById("icon-sun-svg") as HTMLElement | null;
    const moon = document.getElementById("icon-moon-svg") as HTMLElement | null;
    if (sun) sun.style.display = dark ? "block" : "none";
    if (moon) moon.style.display = dark ? "none" : "block";
  }

  syncIcons();

  btn.addEventListener("mouseenter", () => {
    btn.style.transform = "translate(3px, 3px)";
    btn.style.boxShadow = "1px 1px 0 var(--ink)";
  });
  btn.addEventListener("mouseleave", () => {
    btn.style.transform = "";
    btn.style.boxShadow = "4px 4px 0 var(--ink)";
  });

  btn.addEventListener("click", () => {
    setTheme(getTheme() === "dark" ? "light" : "dark");
    syncIcons();
    btn.style.transform = "translate(3px, 3px)";
    btn.style.boxShadow = "1px 1px 0 var(--ink)";
    setTimeout(() => {
      btn.style.transform = "";
      btn.style.boxShadow = "4px 4px 0 var(--ink)";
    }, 150);
  });
}

function agreement(key: string): string {
  const link = (path: string, label: string) =>
    `<a href="https://trackbirthdays.com/${path}" target="_blank" rel="noopener">${t(
      label,
    )}</a>`;
  return t(key)
    .replace("{terms}", link("terms", "auth_terms"))
    .replace("{privacy}", link("privacy", "auth_privacy"));
}

const AUTH_STYLES = `
  <style>
    .auth-root {
      height: 100%;
      overflow-y: auto;
      overflow-x: hidden;
      scrollbar-width: none;
      background: var(--cream);
      display: flex;
      flex-direction: column;
      font-family: 'Inter', sans-serif;
      transition: background-color 0.3s ease;
    }
    .auth-root::-webkit-scrollbar { display: none; }

    .auth-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 1rem 1.25rem;
      flex-shrink: 0;
    }

    .auth-topbar-actions {
      display: flex;
      align-items: center;
      gap: 0.6rem;
    }

    .auth-logo {
      font-family: 'Archivo Black', sans-serif;
      font-size: min(1rem, 3.4vw);
      line-height: 1.2;
      font-weight: 400;
      text-transform: uppercase;
      letter-spacing: -0.04em;
      color: var(--ink);
      border: 2px solid var(--ink);
      border-radius: 999px;
      box-shadow: 4px 4px 0 var(--ink);
      background: var(--paper);
      padding: 0.45rem 1rem;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      min-width: 0;
      cursor: pointer;
      transition: transform 0.15s ease, box-shadow 0.15s ease,
        background-color 0.3s ease, color 0.3s ease, border-color 0.3s ease;
    }
    .auth-logo::before {
      content: '';
      flex-shrink: 0;
      width: 1.5em;
      height: 1.5em;
      background: currentColor;
      -webkit-mask: url('/icons/notification-icon.svg') center / contain no-repeat;
      mask: url('/icons/notification-icon.svg') center / contain no-repeat;
    }
    .auth-logo:hover { transform: translate(3px, 3px); box-shadow: 1px 1px 0 var(--ink); }

    .auth-body {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.25rem 1.25rem 2rem;
    }

    .auth-card {
      width: 100%;
      max-width: 400px;
      background: var(--paper);
      border: 3px solid var(--ink);
      border-radius: 2rem;
      box-shadow: 8px 8px 0 var(--ink);
      padding: 2rem 1.75rem;
      transition: background-color 0.3s ease, border-color 0.3s ease;
    }

    .auth-card-header {
      text-align: center;
      margin-bottom: 2rem;
    }

    .auth-eyebrow {
      font-size: 0.72rem;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.18em;
      color: var(--brown);
      display: block;
      margin-bottom: 0.75rem;
      transition: color 0.3s ease;
    }

    .auth-title {
      font-family: 'Archivo Black', sans-serif;
      font-size: min(2.2rem, 7.2vw);
      text-transform: uppercase;
      letter-spacing: -0.06em;
      line-height: 0.9;
      overflow-wrap: anywhere;
      color: var(--ink);
      margin-bottom: 0.6rem;
      transition: color 0.3s ease;
    }

    .auth-subtitle {
      font-size: 0.88rem;
      color: var(--muted);
      line-height: 1.55;
      transition: color 0.3s ease;
    }

    .auth-fields {
      display: flex;
      flex-direction: column;
      gap: 1.1rem;
    }

    .auth-label {
      display: block;
      font-size: 0.7rem;
      font-weight: 900;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--brown);
      margin-bottom: 0.4rem;
      transition: color 0.3s ease;
    }

    .auth-input {
      width: 100%;
      height: 50px;
      background: var(--cream);
      border: 2px solid var(--ink);
      border-radius: 0.85rem;
      padding: 0 1rem;
      color: var(--ink);
      font-size: 0.95rem;
      font-family: 'Inter', sans-serif;
      font-weight: 500;
      outline: none;
      box-sizing: border-box;
      transition: box-shadow 0.15s ease, background-color 0.3s ease,
        color 0.3s ease, border-color 0.3s ease;
    }

    .auth-input:focus {
      box-shadow: 4px 4px 0 var(--ink);
    }

    .auth-input::placeholder {
      color: var(--muted);
      font-weight: 400;
    }

    .auth-input-wrap {
      position: relative;
    }

    .auth-input-wrap .auth-input {
      padding-right: 3rem;
    }

    .auth-pw-toggle {
      position: absolute;
      right: 0.75rem;
      top: 50%;
      transform: translateY(-50%);
      background: none;
      border: none;
      color: var(--muted);
      cursor: pointer;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: color 0.15s ease;
    }

    .auth-pw-toggle:hover { color: var(--ink); }

    .auth-forgot {
      display: block;
      text-align: right;
      margin-top: 0.35rem;
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--orange);
      text-decoration: none;
      cursor: pointer;
      transition: text-decoration 0.15s ease;
    }
    .auth-forgot:hover { text-decoration: underline; }

    .auth-tos-row {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      cursor: pointer;
    }

    .auth-checkbox {
      appearance: none;
      width: 20px;
      height: 20px;
      min-width: 20px;
      margin-top: 1px;
      border: 2px solid var(--ink);
      border-radius: 6px;
      background: var(--cream);
      cursor: pointer;
      position: relative;
      transition: background-color 0.2s ease, border-color 0.3s ease;
    }

    .auth-checkbox:checked {
      background: var(--lime);
    }

    .auth-checkbox:checked::after {
      content: '';
      position: absolute;
      left: 4px;
      top: 1px;
      width: 7px;
      height: 11px;
      border: 2px solid var(--on-accent-dark);
      border-top: none;
      border-left: none;
      transform: rotate(45deg);
    }

    .auth-tos-text {
      font-size: 0.82rem;
      color: var(--muted);
      line-height: 1.55;
      transition: color 0.3s ease;
    }

    .auth-tos-text a {
      color: var(--orange);
      font-weight: 700;
      text-decoration: none;
    }
    .auth-tos-text a:hover { text-decoration: underline; }

    .auth-btn-primary {
      width: 100%;
      height: 52px;
      background: var(--orange);
      color: var(--on-accent-light);
      border: 2px solid var(--ink);
      border-radius: 999px;
      box-shadow: 5px 5px 0 var(--ink);
      font-family: 'Inter', sans-serif;
      font-weight: 900;
      font-size: 1rem;
      cursor: pointer;
      margin-top: 0.5rem;
      transition: transform 0.15s ease, box-shadow 0.15s ease,
        background-color 0.3s ease, color 0.3s ease, border-color 0.3s ease;
    }

    .auth-btn-primary:hover {
      transform: translate(3px, 3px);
      box-shadow: 2px 2px 0 var(--ink);
    }

    .auth-btn-primary:active {
      transform: translate(4px, 4px);
      box-shadow: 1px 1px 0 var(--ink);
    }

    .auth-btn-primary:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      transform: none;
      box-shadow: 5px 5px 0 var(--ink);
    }

    .auth-divider {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-size: 0.7rem;
      font-weight: 900;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--muted);
    }
    .auth-divider::before,
    .auth-divider::after {
      content: '';
      flex: 1;
      border-top: 2px solid var(--ink);
    }

    .auth-btn-google {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.6rem;
      background: var(--paper);
      color: var(--ink);
      margin-top: 0;
    }

    .auth-google-terms {
      text-align: center;
      margin-top: -0.4rem;
    }

    .auth-switch {
      text-align: center;
      margin-top: 1.5rem;
      font-size: 0.88rem;
      color: var(--muted);
      transition: color 0.3s ease;
    }

    .auth-switch-link {
      color: var(--orange);
      font-weight: 700;
      cursor: pointer;
      margin-left: 0.25rem;
    }

    .auth-trust-row {
      display: flex;
      justify-content: center;
      gap: 2rem;
      margin-top: 1.75rem;
    }

    .auth-trust-item {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: var(--muted);
      transition: color 0.3s ease;
    }
  </style>
`;

function renderForgotPassword(): void {
  (window as any).__root().innerHTML = `
    ${AUTH_STYLES}
    <div class="auth-root">

      <div class="auth-topbar">
        <span class="auth-logo">${t("splash_title")}</span>
        <div class="auth-topbar-actions">${langPicker()}${themeToggleBtn()}</div>
      </div>

      <div class="auth-body">
        <div class="auth-card">

          <div class="auth-card-header">
            <span class="auth-eyebrow">${t("auth_reset_eyebrow")}</span>
            <h1 class="auth-title">${t("auth_forgot_title")}</h1>
            <p class="auth-subtitle">${t("auth_forgot_subtitle")}</p>
          </div>

          <div class="auth-fields">
            <div>
              <label class="auth-label" for="reset-email">${t(
                "auth_email",
              )}</label>
              <input id="reset-email" class="auth-input" type="email" placeholder="${t(
                "auth_email_placeholder",
              )}" autocomplete="email" />
            </div>

            <button id="reset-btn" class="auth-btn-primary">${t(
              "auth_send_reset",
            )}</button>

            <div class="auth-switch">
              ${t("auth_remember")}
              <span id="back-to-login" class="auth-switch-link">${t(
                "auth_back_to_login",
              )}</span>
            </div>
          </div>

        </div>
      </div>

    </div>
  `;

  bindThemeToggle();
  bindLangPicker(renderForgotPassword);

  document.getElementById("reset-btn")!.addEventListener("click", async () => {
    const email = (
      document.getElementById("reset-email") as HTMLInputElement
    ).value.trim();
    if (!email) {
      showToast(t("toast_enter_email"), "error");
      return;
    }
    const btn = document.getElementById("reset-btn") as HTMLButtonElement;
    btn.disabled = true;
    btn.textContent = t("toast_sending");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${appOrigin()}/`,
      });
      if (error) {
        showError("err_reset_link", error);
      } else {
        showToast(t("toast_reset_sent"), "success");
      }
    } finally {
      btn.disabled = false;
      btn.textContent = t("auth_send_reset");
    }
  });

  document.getElementById("back-to-login")!.addEventListener("click", () => {
    renderAuth();
  });
}

async function signInWithUsername(
  username: string,
  password: string,
): Promise<void> {
  try {
    const res = await apiPost("/api/login", { username, password });
    const body = await res.json();
    if (res.ok) {
      const { error } = await supabase.auth.setSession(body);
      if (error) throw error;
      showToast(t("toast_welcome_back"), "success");
    } else if (body.code === "email_not_confirmed") {
      showToast(t("toast_verify_email"), "error");
    } else if (body.code === "invalid_credentials") {
      showToast(t("toast_incorrect_credentials"), "error");
    } else {
      showError("err_login", { code: body.code, status: res.status });
    }
  } catch (err) {
    showError("err_login", err);
  }
}

export function renderAuth(): void {
  let isLogin = true;
  let showPassword = false;
  let passwordValue = "";
  let pendingEmail = "";

  function validatePassword(p: string): { valid: boolean; error: string } {
    if (p.length < 8) return { valid: false, error: t("auth_min_password") };
    return { valid: true, error: "" };
  }

  function checkEmailHTML(): string {
    return `
      ${AUTH_STYLES}
      <div class="auth-root">
        <div class="auth-topbar">
          <span class="auth-logo">${t("splash_title")}</span>
          <div class="auth-topbar-actions">${langPicker()}${themeToggleBtn()}</div>
        </div>
        <div class="auth-body">
          <div class="auth-card">
            <div class="auth-card-header">
              <h1 class="auth-title">${t("auth_check_title")}</h1>
              <p class="auth-subtitle">${t("auth_check_body")}</p>
              <p class="auth-subtitle" id="pending-email" style="font-weight:800;color:var(--ink);word-break:break-all;"></p>
              <p class="auth-subtitle">${t(
                Capacitor.isNativePlatform()
                  ? "auth_check_app"
                  : "auth_check_spam",
              )}</p>
            </div>
            <button id="back-to-login" class="auth-btn-primary" type="button">${t(
              "auth_back_to_login",
            )}</button>
          </div>
        </div>
      </div>
    `;
  }

  function getHTML(): string {
    if (pendingEmail) return checkEmailHTML();
    return `
      ${AUTH_STYLES}
      <div class="auth-root">

        <div class="auth-topbar">
          <span class="auth-logo">${t("splash_title")}</span>
          <div class="auth-topbar-actions">${langPicker()}${themeToggleBtn()}</div>
        </div>

        <div class="auth-body">
          <div class="auth-card">

            <div class="auth-card-header">
              <span class="auth-eyebrow">${
                isLogin ? t("auth_welcome_back") : t("auth_get_started")
              }</span>
              <h1 class="auth-title">${
                isLogin ? t("auth_login_title") : t("auth_signup_title")
              }</h1>
              <p class="auth-subtitle">${
                isLogin ? t("auth_login_subtitle") : t("auth_signup_subtitle")
              }</p>
            </div>

            <div class="auth-fields">

              ${
                !isLogin
                  ? `
                <div>
                  <label class="auth-label" for="username">${t(
                    "auth_username",
                  )}</label>
                  <input id="username" class="auth-input" type="text" placeholder="${t(
                    "auth_username_placeholder",
                  )}" autocomplete="username" />
                </div>
              `
                  : ""
              }

              <div>
                <label class="auth-label" for="email">${
                  isLogin ? t("auth_email_or_username") : t("auth_email")
                }</label>
                <input id="email" class="auth-input" type="${
                  isLogin ? "text" : "email"
                }"
                  placeholder="${t("auth_email_placeholder")}"
                  autocomplete="${isLogin ? "username" : "email"}" />
              </div>

              <div>
                <label class="auth-label" for="password">${t(
                  "auth_password",
                )}</label>
                <div class="auth-input-wrap">
                  <input id="password" class="auth-input" type="${
                    showPassword ? "text" : "password"
                  }"
                    placeholder="${
                      isLogin
                        ? t("auth_password_placeholder")
                        : t("auth_new_password_placeholder")
                    }"
                    value="${esc(passwordValue)}"
                    autocomplete="${
                      isLogin ? "current-password" : "new-password"
                    }" />
                  <button id="toggle-pw" class="auth-pw-toggle" type="button" aria-label="Toggle password visibility">
                    <span class="material-symbols-outlined" style="font-size:1.1rem;">${
                      showPassword ? "visibility_off" : "visibility"
                    }</span>
                  </button>
                </div>
                ${
                  isLogin
                    ? `<a id="forgot-pw" class="auth-forgot" role="button" tabindex="0">${t(
                        "auth_forgot_link",
                      )}</a>`
                    : ""
                }
              </div>

              ${
                !isLogin
                  ? `
                <div>
                  <label class="auth-label" for="confirm-password">${t(
                    "auth_confirm_password",
                  )}</label>
                  <div class="auth-input-wrap">
                    <input id="confirm-password" class="auth-input" type="${
                      showPassword ? "text" : "password"
                    }"
                      placeholder="${t("auth_confirm_password_placeholder")}"
                      autocomplete="new-password" />
                    <button id="toggle-pw-confirm" class="auth-pw-toggle" type="button" aria-label="Toggle password visibility">
                      <span class="material-symbols-outlined" style="font-size:1.1rem;">${
                        showPassword ? "visibility_off" : "visibility"
                      }</span>
                    </button>
                  </div>
                </div>

                <label class="auth-tos-row">
                  <input id="tos" class="auth-checkbox" type="checkbox" />
                  <span class="auth-tos-text">
                    ${agreement("auth_agree")}
                  </span>
                </label>
              `
                  : ""
              }

              <button id="auth-btn" class="auth-btn-primary">
                ${isLogin ? t("auth_login_title") : t("auth_create_account")}
              </button>

              ${
                isLogin
                  ? `
              <div class="auth-divider">${t("auth_or")}</div>

              <button id="google-btn" class="auth-btn-primary auth-btn-google" type="button">
                <svg style="width:1.1rem;height:1.1rem;" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                </svg>
                ${t("auth_google")}
              </button>

              <p class="auth-tos-text auth-google-terms">
                ${agreement("auth_google_agree")}
              </p>
              `
                  : ""
              }

            </div>

            <div class="auth-switch">
              ${isLogin ? t("auth_no_account") : t("auth_have_account")}
              <span id="toggle-btn" class="auth-switch-link">${
                isLogin ? t("auth_create_one") : t("auth_login_link")
              }</span>
            </div>

            ${
              isLogin
                ? `
              <div class="auth-trust-row">
                <span class="auth-trust-item">
                  <svg style="width:0.9rem;height:0.9rem;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                    <polyline points="9 12 11 14 15 10"/>
                  </svg>
                  ${t("auth_secured")}
                </span>
                <span class="auth-trust-item">
                  <svg style="width:0.9rem;height:0.9rem;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 2a10 10 0 1 0 0 20A10 10 0 0 0 12 2z"/>
                    <path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>
                  </svg>
                  ${t("auth_synced")}
                </span>
                <span class="auth-trust-item">
                  <svg style="width:0.9rem;height:0.9rem;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                  </svg>
                  ${t("auth_private")}
                </span>
              </div>
            `
                : ""
            }

          </div>
        </div>

      </div>
    `;
  }

  function bindEvents(): void {
    bindThemeToggle();
    bindLangPicker(render);

    if (pendingEmail) {
      document.getElementById("pending-email")!.textContent = pendingEmail;
      document
        .getElementById("back-to-login")!
        .addEventListener("click", () => {
          const email = pendingEmail;
          pendingEmail = "";
          isLogin = true;
          render();
          (document.getElementById("email") as HTMLInputElement).value = email;
        });
      return;
    }

    document.getElementById("toggle-btn")!.addEventListener("click", () => {
      isLogin = !isLogin;
      passwordValue = "";
      render();
    });

    ["toggle-pw", "toggle-pw-confirm"].forEach((id) => {
      document.getElementById(id)?.addEventListener("click", () => {
        showPassword = !showPassword;
        document
          .querySelectorAll<HTMLInputElement>("#password, #confirm-password")
          .forEach(
            (input) => (input.type = showPassword ? "text" : "password"),
          );
        document
          .querySelectorAll(".auth-pw-toggle .material-symbols-outlined")
          .forEach(
            (icon) =>
              (icon.textContent = showPassword
                ? "visibility_off"
                : "visibility"),
          );
      });
    });

    document.getElementById("password")?.addEventListener("input", (e) => {
      passwordValue = (e.target as HTMLInputElement).value;
    });

    document.getElementById("forgot-pw")?.addEventListener("click", (e) => {
      e.preventDefault();
      renderForgotPassword();
    });
    document.getElementById("forgot-pw")?.addEventListener("keydown", (e) => {
      if ((e as KeyboardEvent).key === "Enter") renderForgotPassword();
    });

    document
      .getElementById("google-btn")
      ?.addEventListener("click", () => signInWithGoogle());

    document.getElementById("auth-btn")!.addEventListener("click", async () => {
      const email = (
        document.getElementById("email") as HTMLInputElement
      )?.value.trim();
      const password = (document.getElementById("password") as HTMLInputElement)
        ?.value;

      if (!email || !password) {
        showToast(t("toast_fill_fields"), "error");
        return;
      }

      const btn = document.getElementById("auth-btn") as HTMLButtonElement;
      const originalText = isLogin
        ? t("auth_login_title")
        : t("auth_create_account");
      btn.disabled = true;
      btn.textContent = isLogin
        ? t("toast_signin")
        : t("toast_creating_account");

      try {
        if (isLogin) {
          if (!email.includes("@")) {
            await signInWithUsername(email, password);
            return;
          }

          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
          });
          if (error) {
            if (error.message.toLowerCase().includes("invalid")) {
              showToast(t("toast_incorrect_credentials"), "error");
            } else if (
              error.message.toLowerCase().includes("email not confirmed")
            ) {
              showToast(t("toast_verify_email"), "error");
            } else {
              showError("err_login", error);
            }
          } else if (data.user && !data.user.email_confirmed_at) {
            showToast(t("toast_verify_email"), "error");
          } else {
            showToast(t("toast_welcome_back"), "success");
          }
        } else {
          const username = (
            document.getElementById("username") as HTMLInputElement
          )?.value.trim();
          const confirmPassword = (
            document.getElementById("confirm-password") as HTMLInputElement
          )?.value;
          const tos = (document.getElementById("tos") as HTMLInputElement)
            ?.checked;

          if (!username) {
            showToast(t("toast_fill_fields"), "error");
            return;
          }
          const v = validatePassword(password);
          if (!v.valid) {
            showToast(v.error, "error");
            return;
          }
          if (password !== confirmPassword) {
            showToast(t("toast_passwords_no_match"), "error");
            return;
          }
          if (!tos) {
            showToast(t("toast_accept_tos"), "error");
            return;
          }

          const { data: existingUsers } = await supabase
            .from("profiles")
            .select("username")
            .ilike("username", username.replace(/[\\%_]/g, "\\$&"))
            .limit(1);
          if (existingUsers && existingUsers.length > 0) {
            showToast(t("toast_username_taken"), "error");
            return;
          }

          const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: { data: { username } },
          });
          if (error) {
            if (error.message.toLowerCase().includes("already registered")) {
              showToast(t("toast_email_exists"), "error");
            } else {
              showError("err_signup", error);
            }
            return;
          }
          if (data.user?.identities?.length === 0) {
            showToast(t("toast_email_exists"), "error");
          } else if (data.user) {
            pendingEmail = email;
            passwordValue = "";
            render();
          }
        }
      } finally {
        btn.disabled = false;
        btn.textContent = originalText;
      }
    });
  }

  function render(): void {
    (window as any).__root().innerHTML = getHTML();
    bindEvents();
  }

  render();
}
