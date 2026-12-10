import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

const cached = new Map();
export async function requestProductPreview(url, token, signal) {
  const hit = cached.get(url);
  if (hit && hit.until > Date.now()) return hit.data;
  if (!token) throw new Error("SIGN_IN_REQUIRED");
  const response = await fetch(`${SUPABASE_URL}/functions/v1/preview`, {
    method: "POST", signal,
    headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
    body: JSON.stringify({ url }),
  });
  let data;
  try { data = await response.json(); } catch { throw new Error("PREVIEW_UNAVAILABLE"); }
  if (!response.ok || data.error) throw new Error(data.error || (response.status === 404 ? "SETUP_REQUIRED" : "PREVIEW_UNAVAILABLE"));
  if (!data || typeof data !== "object") throw new Error("PREVIEW_UNAVAILABLE");
  if (cached.size >= 50) cached.delete(cached.keys().next().value);
  cached.set(url, { until: Date.now() + 600000, data });
  return data;
}

// Two rendered lines at the current textarea width, preserving editable text.
// Recomputed on resize until the user edits the generated description.
export function twoLineDescription(text, element) {
  const value = String(text || "").replace(/\s+/g, " ").trim().slice(0, 240);
  if (!value) return "";
  const style = getComputedStyle(element);
  const width = element.clientWidth - parseFloat(style.paddingLeft || "0") - parseFloat(style.paddingRight || "0") - 4;
  if (width < 20) return value.slice(0, 70);
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return value.slice(0, 70);
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const lines = []; let line = ""; let clipped = false;
  outer: for (const word of value.split(" ")) {
    const candidate = line ? line + " " + word : word;
    if (ctx.measureText(candidate).width <= width) { line = candidate; continue; }
    if (line) {
      lines.push(line); line = "";
      if (lines.length === 2) { clipped = true; break; }
    }
    for (const char of word) {
      if (ctx.measureText(line + char).width > width && line) {
        lines.push(line); line = "";
        if (lines.length === 2) { clipped = true; break outer; }
      }
      line += char;
    }
  }
  if (line) lines.push(line.trim());
  if (clipped) {
    let last = lines[1];
    while (last && ctx.measureText(last + "…").width > width) last = last.slice(0, -1);
    lines[1] = last.trimEnd() + "…";
  }
  return lines.slice(0, 2).join("\n");
}

export const previewMessages = {
  REDIRECT_LOOP: "The shop keeps redirecting this request. Add the missing details manually.",
  REDIRECT_LIMIT: "The shop sent too many redirects. Add the missing details manually.",
  REDIRECT_WITHOUT_LOCATION: "The shop sent an incomplete redirect. Add the missing details manually.",
  SHOP_BLOCKED: "The shop blocked automatic reading. Add the missing details manually.",
  SHOP_UNAVAILABLE: "The shop page is unavailable. You can still add this wish manually.",
  UNSUPPORTED_SHOP: "Automatic filling is not available for this shop yet. Add its details manually.",
  INVALID_URL: "Paste a complete HTTPS link to a product.",
  TIMEOUT: "The shop took too long. Try Refill in a moment, or enter the details manually.",
  COOLDOWN: "Please wait 15 seconds before requesting another preview.",
  SIGN_IN_REQUIRED: "Sign in again to fill details from a link.",
  NO_METADATA: "The shop did not share product details. Add them manually.",
  SETUP_REQUIRED: "Link filling is not connected yet. Add the details manually.",
  PREVIEW_UNAVAILABLE: "Could not read this page. Try again later or add the details manually.",
};
