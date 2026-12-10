/**
 * Grazia Babys - API privada do painel administrativo
 *
 * Deploy: Cloudflare Workers (fora do GitHub Pages).
 * Secrets obrigatórios no Worker:
 *   ADMIN_PASSWORD  -> senha administrativa escolhida pela proprietária
 *   GITHUB_TOKEN    -> fine-grained PAT, somente este repositório, Contents: Read and write
 *   SESSION_SECRET  -> segredo aleatório longo (mínimo 32 caracteres)
 *
 * Variáveis:
 *   ALLOWED_ORIGINS -> https://graziababys.com.br,https://www.graziababys.com.br
 *
 * Não coloque os valores dos secrets neste arquivo nem no GitHub.
 */
const OWNER = "grazimirian30-bit";
const REPO = "grazia-babys-site";
const BRANCH = "main";
const COOKIE = "__Host-grazia_admin";
const SESSION_SECONDS = 60 * 60 * 8;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers }
  });
}
function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin") || "";
  const list = (env.ALLOWED_ORIGINS || "https://graziababys.com.br,https://www.graziababys.com.br")
    .split(",").map(x => x.trim()).filter(Boolean);
  return list.includes(origin) ? origin : "";
}
function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
function b64url(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function fromB64url(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  s += "=".repeat((4 - s.length % 4) % 4);
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}
async function hmac(value, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}
async function safeEqual(a, b) {
  const [x, y] = await Promise.all([
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(a))),
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(b)))
  ]);
  let diff = 0;
  const xa = new Uint8Array(x), ya = new Uint8Array(y);
  for (let i = 0; i < xa.length; i++) diff |= xa[i] ^ ya[i];
  return diff === 0;
}
async function makeSession(env) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })));
  const sig = b64url(await hmac(payload, env.SESSION_SECRET));
  return payload + "." + sig;
}
async function validSession(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.split(";").map(x => x.trim()).find(x => x.startsWith(COOKIE + "="));
  if (!match) return false;
  const token = match.slice(COOKIE.length + 1);
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const expected = b64url(await hmac(parts[0], env.SESSION_SECRET));
  if (!await safeEqual(parts[1], expected)) return false;
  try {
    const data = JSON.parse(new TextDecoder().decode(fromB64url(parts[0])));
    return Number(data.exp) > Math.floor(Date.now() / 1000);
  } catch { return false; }
}
function cookie(value, maxAge) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${maxAge}`;
}
async function github(path, env, init = {}) {
  const response = await fetch("https://api.github.com" + path, {
    ...init,
    headers: {
      "Authorization": "Bearer " + env.GITHUB_TOKEN,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "GraziaBabys-Admin-Worker",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {})
    }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.message || "Falha na comunicação com o GitHub.");
    error.status = response.status;
    throw error;
  }
  return body;
}
function encodeBase64Utf8(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
function decodeBase64Utf8(text) {
  const binary = atob(String(text || "").replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
function githubPath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}
async function handle(request, env) {
  const origin = allowedOrigin(request, env);
  if (request.method === "OPTIONS") {
    if (!origin) return new Response(null, { status: 403 });
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (!origin) return json({ error: "Origem não autorizada." }, 403);
  const url = new URL(request.url);
  const headers = corsHeaders(origin);
  if (!env.ADMIN_PASSWORD || !env.GITHUB_TOKEN || !env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
    return json({ error: "Configuração incompleta no servidor." }, 503, headers);
  }

  if (url.pathname === "/auth/login" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    if (typeof body.password !== "string" || !await safeEqual(body.password, env.ADMIN_PASSWORD)) {
      return json({ error: "Senha incorreta." }, 401, headers);
    }
    const session = await makeSession(env);
    return json({ ok: true }, 200, { ...headers, "Set-Cookie": cookie(session, SESSION_SECONDS) });
  }
  if (url.pathname === "/auth/logout" && request.method === "POST") {
    return json({ ok: true }, 200, { ...headers, "Set-Cookie": cookie("", 0) });
  }
  if (!url.pathname.startsWith("/api/")) return json({ error: "Rota não encontrada." }, 404, headers);
  if (!await validSession(request, env)) return json({ error: "Sessão expirada. Entre novamente." }, 401, headers);

  try {
    if (url.pathname === "/api/catalogo" && request.method === "GET") {
      const file = await github(`/repos/${OWNER}/${REPO}/contents/catalogo.json?ref=${BRANCH}`, env);
      return json({ content: decodeBase64Utf8(file.content), sha: file.sha }, 200, headers);
    }
    if (url.pathname === "/api/catalogo" && request.method === "PUT") {
      const body = await request.json();
      if (typeof body.content !== "string" || typeof body.sha !== "string") return json({ error: "Dados do catálogo inválidos." }, 400, headers);
      JSON.parse(body.content);
      const result = await github(`/repos/${OWNER}/${REPO}/contents/catalogo.json`, env, {
        method: "PUT",
        body: JSON.stringify({
          message: "catalogo: atualização pelo painel privado Grazia Babys",
          content: encodeBase64Utf8(body.content),
          sha: body.sha,
          branch: BRANCH
        })
      });
      return json({ sha: result.content.sha }, 200, headers);
    }
    if (url.pathname === "/api/image" && request.method === "PUT") {
      const body = await request.json();
      const path = String(body.path || "");
      if (!/^imagens\/produtos\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(path)) return json({ error: "Caminho de imagem não permitido." }, 400, headers);
      if (typeof body.content !== "string" || body.content.length > 3_000_000) return json({ error: "Imagem inválida ou muito grande." }, 400, headers);
      const result = await github(`/repos/${OWNER}/${REPO}/contents/${githubPath(path)}`, env, {
        method: "PUT",
        body: JSON.stringify({ message: "foto: envio pelo painel privado Grazia Babys", content: body.content, branch: BRANCH })
      });
      return json({ path, sha: result.content.sha }, 200, headers);
    }
    return json({ error: "Rota não encontrada." }, 404, headers);
  } catch (error) {
    return json({ error: error.message || "Erro interno." }, error.status || 500, headers);
  }
}
export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch { return json({ error: "Não foi possível concluir a solicitação." }, 500); }
  }
};
