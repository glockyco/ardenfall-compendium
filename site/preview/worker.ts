// Asks for the password before every file of the preview. Whoever knows it gets a cookie that opens the site for
// 30 days. The cookie is signed with the password, so a new password closes the site for everyone.
import page from "../.svelte-kit/password.txt";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  ATTEMPTS: { limit(options: { key: string }): Promise<{ success: boolean }> };
  PASSWORD: string;
}

const LASTS = 30 * 24 * 60 * 60;
const bytes = (text: string) => new TextEncoder().encode(text);

const keyOf = (password: string) =>
  crypto.subtle.importKey("raw", bytes(password), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);

/** What the cookie holds: the second in which it ends, and that number signed with a password. */
async function ticketFor(password: string): Promise<string> {
  const end = String(Math.floor(Date.now() / 1000) + LASTS);
  const signed = await crypto.subtle.sign("HMAC", await keyOf(password), bytes(end));
  return `${end}.${new Uint8Array(signed).toHex()}`;
}

async function isValid(ticket: string, password: string): Promise<boolean> {
  const [, end, signed] = /^(\d{1,12})\.([\da-f]{64})$/.exec(ticket) ?? [];
  if (!end || !signed || Number(end) * 1000 < Date.now()) return false;
  // `verify` takes the same time for every wrong signature.
  return crypto.subtle.verify(
    "HMAC",
    await keyOf(password),
    Uint8Array.fromHex(signed),
    bytes(end),
  );
}

const closed = {
  "Cache-Control": "no-store",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "Referrer-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

/** The same page for every address, so that it doesn't tell which ones exist. */
const ask = (status: 401 | 429, problem = "") =>
  new Response(page.replace("%problem%", problem), {
    status,
    headers: { ...closed, "Content-Type": "text/html; charset=utf-8" },
  });

async function enter(request: Request, env: Env): Promise<Response> {
  const { success } = await env.ATTEMPTS.limit({
    key: request.headers.get("CF-Connecting-IP") ?? "",
  });
  if (!success) return ask(429, "Too many attempts. Try again in a minute.");
  // A password copied from a message often brings a space along.
  const typed = new URLSearchParams(await request.text()).get("password")?.trim();
  const ticket = typed ? await ticketFor(typed) : "";
  if (!(await isValid(ticket, env.PASSWORD))) return ask(401, "That password is wrong.");
  return new Response(null, {
    status: 303,
    headers: {
      ...closed,
      Location: request.url,
      "Set-Cookie": `__Host-preview=${ticket}; Max-Age=${LASTS}; Path=/; Secure; HttpOnly; SameSite=Lax`,
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!env.PASSWORD) throw new Error("The secret PASSWORD is missing.");
    if (request.method === "POST") return enter(request, env);
    const cookies = request.headers.get("Cookie") ?? "";
    const ticket = /(?:^|;\s*)__Host-preview=([^;]*)/.exec(cookies)?.[1] ?? "";
    if (!(await isValid(ticket, env.PASSWORD))) return ask(401);

    const file = await env.ASSETS.fetch(request);
    const response = new Response(file.body, file);
    const caching = response.headers.get("Cache-Control");
    if (caching) response.headers.set("Cache-Control", caching.replace("public", "private"));
    response.headers.set("X-Robots-Tag", closed["X-Robots-Tag"]);
    // Links to other sites don't tell them this address.
    response.headers.set("Referrer-Policy", closed["Referrer-Policy"]);
    return response;
  },
};
