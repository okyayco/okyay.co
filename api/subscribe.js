const { randomUUID } = require("node:crypto");

const ALLOWED_HOSTS = new Set(["okyay.co", "www.okyay.co"]);

function respond(response, status, payload) {
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  return response.status(status).json(payload);
}

function parsePayload(body) {
  if (typeof body === "string") return JSON.parse(body);
  if (Buffer.isBuffer(body)) return JSON.parse(body.toString("utf8"));
  return body;
}

module.exports = async function subscribe(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return respond(response, 405, { ok: false });
  }

  if (!request.headers["content-type"]?.toLowerCase().startsWith("application/json")) {
    return respond(response, 415, { ok: false });
  }

  const contentLength = Number(request.headers["content-length"] || 0);
  if (contentLength > 4096) return respond(response, 413, { ok: false });

  let originHost;
  try {
    const origin = new URL(request.headers.origin);
    if (origin.protocol !== "https:" || !ALLOWED_HOSTS.has(origin.hostname)) {
      return respond(response, 403, { ok: false });
    }
    originHost = origin.hostname;
  } catch {
    return respond(response, 403, { ok: false });
  }

  let payload;
  try {
    payload = parsePayload(request.body);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return respond(response, 400, { ok: false });
    }
    if (Buffer.byteLength(JSON.stringify(payload), "utf8") > 4096) {
      return respond(response, 413, { ok: false });
    }
  } catch {
    return respond(response, 400, { ok: false });
  }

  if (typeof payload.website === "string" && payload.website.trim()) {
    return respond(response, 202, { ok: true });
  }

  const email = typeof payload.email === "string" ? payload.email.trim() : "";
  const token = typeof payload.turnstileToken === "string" ? payload.turnstileToken : "";
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ||
    token.length === 0 ||
    token.length > 2048
  ) {
    return respond(response, 400, { ok: false });
  }

  const { TURNSTILE_SECRET_KEY, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env;
  if (!TURNSTILE_SECRET_KEY || !TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    return respond(response, 503, { ok: false });
  }

  try {
    const verificationResponse = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: TURNSTILE_SECRET_KEY,
          response: token,
          idempotency_key: randomUUID()
        }),
        signal: AbortSignal.timeout(8000)
      }
    );
    const verification = await verificationResponse.json();
    if (
      !verificationResponse.ok ||
      !verification.success ||
      verification.hostname !== originHost ||
      verification.action !== "new_registration"
    ) {
      return respond(response, 400, { ok: false });
    }

    const sentAt = new Intl.DateTimeFormat("tr-TR", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "Europe/Istanbul"
    }).format(new Date());
    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: TELEGRAM_CHAT_ID,
          text: `Okyay.co Yeni Kayıt\nE-posta: ${email}\nGönderilme tarihi: ${sentAt}`
        }),
        signal: AbortSignal.timeout(8000)
      }
    );
    const telegramResult = await telegramResponse.json();
    if (!telegramResponse.ok || !telegramResult.ok) {
      return respond(response, 502, { ok: false });
    }

    return respond(response, 200, { ok: true });
  } catch {
    return respond(response, 502, { ok: false });
  }
};
