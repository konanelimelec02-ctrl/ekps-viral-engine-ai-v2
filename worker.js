const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function isConfigured(env) {
  return Boolean(env.DB && env.ADMIN_API_KEY);
}

function isAuthorized(request, env) {
  const provided = request.headers.get("x-ekps-admin-key");
  const expected = env.ADMIN_API_KEY;
  if (!provided || !expected || provided.length !== expected.length) return false;
  // Constant-time comparison for equal-length values.
  let mismatch = 0;
  for (let i = 0; i < expected.length; i += 1) {
    mismatch |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}

function requireAdmin(request, env) {
  if (!env.ADMIN_API_KEY) {
    return json({ ok: false, error: "admin_key_not_configured", message: "La cle administrateur n'est pas encore configuree." }, 503);
  }
  if (!isAuthorized(request, env)) {
    return json({ ok: false, error: "unauthorized", message: "Cle administrateur incorrecte ou absente." }, 401);
  }
  if (!env.DB) {
    return json({ ok: false, error: "database_not_configured", message: "La base D1 n'est pas encore connectee." }, 503);
  }
  return null;
}

async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path === "/api/health" && request.method === "GET") {
    let databaseReady = false;
    if (env.DB) {
      try {
        await env.DB.prepare("SELECT 1 AS ok").first();
        databaseReady = true;
      } catch {
        databaseReady = false;
      }
    }
    return json({
      ok: true,
      app: "EKPS VIRAL ENGINE AI V2",
      brand: "EK POINT SERVICES",
      databaseConfigured: Boolean(env.DB),
      databaseReady,
      adminKeyConfigured: Boolean(env.ADMIN_API_KEY),
      facebookConnected: false,
      timestamp: new Date().toISOString(),
    });
  }

  if (path === "/api/posts" && request.method === "GET") {
    const authError = requireAdmin(request, env);
    if (authError) return authError;
    try {
      const result = await env.DB.prepare(
        "SELECT id, title, content, platform, format, status, scheduled_at, published_at, created_at, updated_at FROM posts ORDER BY created_at DESC LIMIT 50"
      ).all();
      return json({ ok: true, posts: result.results || [] });
    } catch {
      return json({ ok: false, error: "database_query_failed", message: "Lecture impossible. Verifie que la migration D1 a ete appliquee." }, 500);
    }
  }

  if (path === "/api/posts" && request.method === "POST") {
    const authError = requireAdmin(request, env);
    if (authError) return authError;
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: "invalid_json", message: "Le corps de la requete doit etre un JSON valide." }, 400);
    }

    const title = typeof body.title === "string" ? body.title.trim().slice(0, 120) : "";
    const content = typeof body.content === "string" ? body.content.trim() : "";
    const format = ["post", "reel", "story"].includes(body.format) ? body.format : "post";

    if (!content) return json({ ok: false, error: "content_required", message: "Le contenu de la publication est obligatoire." }, 400);
    if (content.length > 5000) return json({ ok: false, error: "content_too_long", message: "Le contenu ne doit pas depasser 5 000 caracteres." }, 400);

    try {
      const result = await env.DB.prepare(
        "INSERT INTO posts (title, content, platform, format, status) VALUES (?, ?, 'facebook', ?, 'draft')"
      ).bind(title, content, format).run();
      const post = await env.DB.prepare(
        "SELECT id, title, content, platform, format, status, created_at FROM posts WHERE id = ?"
      ).bind(result.meta.last_row_id).first();
      return json({ ok: true, post }, 201);
    } catch {
      return json({ ok: false, error: "database_write_failed", message: "Enregistrement impossible. Verifie la migration D1." }, 500);
    }
  }

  if (path === "/api/summary" && request.method === "GET") {
    const authError = requireAdmin(request, env);
    if (authError) return authError;
    try {
      const row = await env.DB.prepare(
        "SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS drafts, SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) AS scheduled, SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published FROM posts"
      ).first();
      return json({ ok: true, summary: {
        total: Number(row?.total || 0),
        drafts: Number(row?.drafts || 0),
        scheduled: Number(row?.scheduled || 0),
        published: Number(row?.published || 0),
      }});
    } catch {
      return json({ ok: false, error: "database_query_failed", message: "Resume indisponible. Verifie la migration D1." }, 500);
    }
  }

  return json({ ok: false, error: "not_found", message: "Route API introuvable." }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: {
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "content-type, x-ekps-admin-key",
          "access-control-max-age": "86400",
        }});
      }
      return handleApi(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
