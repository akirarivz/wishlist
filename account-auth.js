const messages = {
  ACCOUNT_EXISTS: "You already have an account. This nickname is already taken. Sign in or choose another nickname.",
  INVALID_CREDENTIALS: "The nickname or PIN is incorrect. Please try again.",
  WEAK_PASSWORD: "Enter exactly 4 digits.",
  TOO_MANY_ATTEMPTS: "Too many attempts. Please wait before trying again.",
  AUTH_SETUP_REQUIRED: "Registration is not available yet. Please contact the site owner.",
  ACCOUNT_NOT_READY: "Your profile could not be loaded. Please try signing in again.",
  TRY_AGAIN: "Could not connect. Check your connection and try again.",
};
const escape = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function createAccountAuth({ sb, onReady, onSignedOut, openSheet, closeSheets, toggleTheme }) {
  let busy = false, activeId = null, activating = null, guest = false, returnFocus = null, epoch = 0;
  let state = { mode: "login", username: "", message: "", resend: false };
  const sheet = document.getElementById("form");
  const $ = id => document.getElementById(id);

  const claimKey = "wishlist.guest-claim";
  const readClaim = () => { try { return sessionStorage.getItem(claimKey); } catch { return null; } };
  function saveClaim(value) { try { value ? sessionStorage.setItem(claimKey, value) : sessionStorage.removeItem(claimKey); } catch {} }
  async function prepareGuestClaim() {
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    if (!data.session?.user.is_anonymous) return;
    const result = await sb.rpc("wishlist_guest_claim_token");
    if (result.error) throw new Error("ACCOUNT_NOT_READY");
    saveClaim(result.data);
  }
  function authMessage(error) {
    if (["user_already_exists", "email_exists"].includes(error.code) || /already registered/i.test(error.message || "")) return "ACCOUNT_EXISTS";
    if (error.status === 429 || /rate_limit/.test(error.code || "")) return "TOO_MANY_ATTEMPTS";
    if (error.code === "invalid_credentials") return "INVALID_CREDENTIALS";
    if (error.code === "weak_password") return "WEAK_PASSWORD";
    if (["signup_disabled", "email_not_confirmed"].includes(error.code)) return "AUTH_SETUP_REQUIRED";
    return "TRY_AGAIN";
  }

  async function restore() {
    if (activating) return activating;
    const revision = epoch;
    activating = (async () => {
      const { data, error } = await sb.auth.getSession();
      if (error) throw error;
      const session = data.session;
      guest = !!session?.user.is_anonymous;
      if (!session || guest) return false;
      if (activeId === session.user.id) return true;
      const verified = await sb.auth.getUser();
      if (verified.error || !verified.data.user?.email || verified.data.user.is_anonymous) return false;
      const profile = await sb.rpc("wishlist_profile", { p_claim_token: readClaim() });
      if (profile.error && /Guest claim expired/.test(profile.error.message || "")) saveClaim(null);
      if (profile.error || !profile.data) throw new Error("ACCOUNT_NOT_READY");
      saveClaim(null);
      if (revision !== epoch) return false;
      await onReady(verified.data.user, profile.data);
      if (revision !== epoch) return false;
      activeId = session.user.id;
      return true;
    })();
    try { return await activating; } finally { activating = null; }
  }

  function showMessage(code, error = true) {
    const msg = $("a-message");
    if (!msg) return;
    msg.textContent = messages[code] || (error ? "Something went wrong. Please try again." : code);
    msg.setAttribute("role", error ? "alert" : "status");
    msg.focus();
  }
  function setBusy(value) {
    busy = value;
    $("account-form")?.setAttribute("aria-busy", String(value));
    sheet.querySelectorAll("button, input").forEach(control => { control.disabled = value; });
    if ($("a-submit")) $("a-submit").textContent = value ? "Please wait…" : state.mode === "register" ? "Create account" : "Sign in";
  }

  function render() {
    const register = state.mode === "register";
    sheet.classList.add("account-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-labelledby", "a-title");
    sheet.innerHTML = `
      <div class="account-head">
        <button class="btn" id="a-theme" type="button" aria-label="Switch light or dark theme">◐</button>
        <button class="btn" id="a-close" type="button" aria-label="Close account access">✕</button>
      </div>
      <h2 class="f-title" id="a-title">${register ? "Create your account" : "Welcome back"}</h2>
      <p class="account-copy">${register ? "Choose a unique nickname. You do not need an email address." : "Enter your nickname and 4-digit PIN."}</p>
      ${register && guest ? `<p class="account-copy">Register in this browser to keep your current wishes.</p>` : ""}
      <form id="account-form">
        
        <label class="field" for="a-username"><span>Nickname</span><input id="a-username" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" minlength="3" maxlength="24" pattern="[A-Za-z0-9_]{3,24}" value="${escape(state.username)}" required aria-describedby="a-message"></label>
        <label class="field" for="a-password"><span>4-digit PIN</span><input id="a-password" name="password" type="password" inputmode="numeric" pattern="[0-9]{4}" minlength="4" maxlength="4" autocomplete="${register ? "new-password" : "current-password"}" required aria-describedby="a-password-help a-message"></label>
        ${register ? `<label class="field" for="a-confirm"><span>Repeat PIN</span><input id="a-confirm" type="password" inputmode="numeric" pattern="[0-9]{4}" minlength="4" maxlength="4" autocomplete="new-password" required aria-describedby="a-message"></label>` : ""}
        <p class="account-copy" id="a-password-help">Nickname: 3–24 Latin letters, numbers or underscores. PIN: exactly 4 digits. No email needed.</p>
        <p class="account-message" id="a-message" tabindex="-1" role="status" aria-live="polite">${escape(state.message)}</p>
        <button class="btn dark" type="submit" id="a-submit">${register ? "Create account" : "Sign in"}</button>
        <button class="btn" type="button" id="a-switch">${register ? "Already have an account? Sign in" : "New here? Create an account"}</button>
      </form>`;
    $("a-theme").onclick = toggleTheme;
    $("a-close").onclick = () => { if (!busy) closeSheets(); };
    $("a-switch").onclick = () => {
      state = { mode: register ? "login" : "register", username: $("a-username").value, message: "", resend: false };
      render();
    };
    $("account-form").onsubmit = submit;
    // Visible, labelled native controls, Enter submission and keyboard focus trap.
    sheet.onkeydown = event => {
      if (event.key === "Escape") { event.preventDefault(); if (!busy) closeSheets(); return; }
      if (event.key !== "Tab") return;
      const controls = [...sheet.querySelectorAll("button:not([disabled]):not([hidden]), input:not([disabled])")];
      const first = controls[0], last = controls.at(-1);
      if (!first) return;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    (state.username ? $("a-password") : $("a-username")).focus({ preventScroll: true });
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const register = state.mode === "register";
    const username = $("a-username").value.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(username)) { $("a-username").focus(); return; }
    // A reserved, non-deliverable Auth identifier; no real email is collected.
    const email = `${username}@wishlist.invalid`;
    const pin = $("a-password").value;
    if (!/^[0-9]{4}$/.test(pin)) {
      $("a-message").textContent = "Enter exactly 4 digits.";
      $("a-password").focus(); return;
    }
    if (register && pin !== $("a-confirm").value) {
      $("a-confirm").setAttribute("aria-invalid", "true");
      $("a-message").textContent = "The PINs don't match.";
      $("a-confirm").focus(); return;
    }
    const name = username;
    state.username = username;
    setBusy(true);
    try {
      if (register) await prepareGuestClaim();
      // Native Auth requires a longer credential. This encoding preserves all
      // four digits (including leading zeros); it does not add PIN entropy.
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`wishlist-pin-v1:${username}:${pin}`));
      const password = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
      const { data, error } = register
        ? await sb.auth.signUp({ email, password, options: { data: { display_name: name, username, credential_version: "pin-v1" } } })
        : await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(authMessage(error));
      if (register && data.user?.identities?.length === 0) throw new Error("ACCOUNT_EXISTS");
      if (!data.session) throw new Error("AUTH_SETUP_REQUIRED");
      if (!await restore()) throw new Error("ACCOUNT_NOT_READY");
      setBusy(false); closeSheets();
    } catch (error) {
      if (error.message === "ACCOUNT_EXISTS") {
        state = { mode: "login", username, message: messages.ACCOUNT_EXISTS };
        setBusy(false); render(); showMessage("ACCOUNT_EXISTS"); return;
      }
      showMessage(error.message);
    } finally { setBusy(false); }
  }

  const api = {
    restore,
    isBusy: () => busy,
    open(mode = "login") {
      if (busy) return;
      returnFocus = document.activeElement;
      state = { mode: mode === "register" ? "register" : "login", username: "", message: "", resend: false };
      openSheet("form"); render();
    },
    closed() {
      sheet.classList.remove("account-sheet");
      sheet.removeAttribute("role"); sheet.removeAttribute("aria-modal"); sheet.removeAttribute("aria-labelledby");
      sheet.onkeydown = null;
      sheet.innerHTML = "";
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      returnFocus = null;
    },
    async logout() {
      if (busy) return;
      const previousId = activeId;
      epoch++;
      activeId = null;
      const { error } = await sb.auth.signOut({ scope: "local" });
      if (error) { activeId = previousId; throw error; }
      guest = false;
      await onSignedOut();
    },
  };
  sb.auth.onAuthStateChange((event) => {
    // Never await Supabase methods inside an Auth callback (SDK lock).
    if (["SIGNED_IN", "USER_UPDATED"].includes(event)) {
      setTimeout(() => { if (!busy) restore().catch(() => {}); }, 0);
    }
    if (event === "SIGNED_OUT" && activeId) {
      epoch++;
      activeId = null;
      setTimeout(() => onSignedOut(), 0);
    }
  });
  return api;
}
