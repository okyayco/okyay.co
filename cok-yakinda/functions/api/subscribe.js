const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  }
});

export async function onRequestPost({ request, env }) {
  const requestUrl = new URL(request.url);
  const origin = request.headers.get("Origin");
  if (!origin || origin !== requestUrl.origin) return jsonResponse({ ok: false }, 403);
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) {
    return jsonResponse({ ok: false }, 415);
  }

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 4096) return jsonResponse({ ok: false }, 413);

  let payload;
  try {
    const reader = request.body?.getReader();
    if (!reader) return jsonResponse({ ok: false }, 400);
    const chunks = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > 4096) {
        await reader.cancel();
        return jsonResponse({ ok: false }, 413);
      }
      chunks.push(value);
    }
    const bodyBytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bodyBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    payload = JSON.parse(new TextDecoder().decode(bodyBytes));
  } catch {
    return jsonResponse({ ok: false }, 400);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse({ ok: false }, 400);
  }
  if (typeof payload.website === "string" && payload.website.trim()) {
    return jsonResponse({ ok: true }, 202);
  }

  const email = typeof payload.email === "string" ? payload.email.trim() : "";
  const token = typeof payload.turnstileToken === "string" ? payload.turnstileToken : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || token.length === 0 || token.length > 2048) {
    return jsonResponse({ ok: false }, 400);
  }

  const { TURNSTILE_SECRET_KEY, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = env;
  if (!TURNSTILE_SECRET_KEY || !TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    return jsonResponse({ ok: false }, 503);
  }

  try {
    const siteverifyResponse = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: TURNSTILE_SECRET_KEY,
        response: token,
        remoteip: request.headers.get("CF-Connecting-IP") || undefined,
        idempotency_key: crypto.randomUUID()
      }),
      signal: AbortSignal.timeout(8000)
    });
    const verification = await siteverifyResponse.json();
    if (!siteverifyResponse.ok || !verification.success || verification.hostname !== requestUrl.hostname || verification.action !== "new_registration") {
      return jsonResponse({ ok: false }, 400);
    }

    const sentAt = new Intl.DateTimeFormat("tr-TR", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "Europe/Istanbul"
    }).format(new Date());
    const telegramResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: `Okyay.co Yeni Kayıt\nE-posta: ${email}\nGönderilme tarihi: ${sentAt}`
      }),
      signal: AbortSignal.timeout(8000)
    });
    const telegramResult = await telegramResponse.json();
    if (!telegramResponse.ok || !telegramResult.ok) return jsonResponse({ ok: false }, 502);

    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: false }, 502);
  }
}
