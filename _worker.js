// GRENARKO AI serveri (Cloudflare Pages + D1): ro'yxatdan o'tish va kirish. Boshqa so'rovlar oddiy sayt fayllari.
const SESSION = 30 * 24 * 3600;
const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL, blocked INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user INTEGER NOT NULL, expires INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS attempts (k TEXT NOT NULL, at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS attempts_k ON attempts (k, at)",
];
let ready = false;

const reply = (status, body) => new Response(JSON.stringify(body), {status, headers: {
  "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}});
const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");
const sha = async text => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % b.length); return d === 0; };

async function count(db, k, since) {
  return (await db.prepare("SELECT COUNT(*) AS n FROM attempts WHERE k = ? AND at > ?").bind(k, since).first()).n;
}
const note = (db, k, now) => db.prepare("INSERT INTO attempts (k, at) VALUES (?, ?)").bind(k, now).run();

async function credentials(request) {
  const text = await request.text();
  if (text.length > 1000) return null;
  let body;
  try { body = JSON.parse(text); } catch { return null; }
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const key = typeof body?.key === "string" ? body.key : "";
  if (!/^[^@\s]{1,64}@[^@\s]{1,190}\.[a-z]{2,24}$/.test(email) || !/^[0-9a-f]{64}$/.test(key)) return null;
  return {email, key};
}

async function open(db, user, now) {
  const token = random();
  await db.prepare("INSERT INTO sessions (token, user, expires) VALUES (?, ?, ?)").bind(await sha(token), user, now + SESSION).run();
  return token;
}

async function api(request, db, path) {
  const now = Math.floor(Date.now() / 1000);
  const ip = request.headers.get("CF-Connecting-IP") || "?";
  if (!ready) {
    for (const q of SCHEMA) await db.prepare(q).run();
    ready = true;
  }
  if (path === "/api/health" && request.method === "GET") return reply(200, {ok: true});

  if ((path === "/api/register" || path === "/api/login") && request.method === "POST") {
    if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) return reply(415, {error: "format"});
    const c = await credentials(request);
    if (!c) return reply(400, {error: "format"});
    await db.prepare("DELETE FROM attempts WHERE at < ?").bind(now - 3600).run();
    if (path === "/api/register") {
      if (await count(db, "reg:" + ip, now - 3600) >= 5) return reply(429, {error: "limit"});
      await note(db, "reg:" + ip, now);
      const salt = random();
      const made = await db.prepare("INSERT OR IGNORE INTO users (email, salt, hash, created, seen) VALUES (?, ?, ?, ?, ?)")
        .bind(c.email, salt, await sha(salt + c.key), now, now).run();
      if (!made.meta.changes) return reply(409, {error: "exists"});
      const u = await db.prepare("SELECT id FROM users WHERE email = ?").bind(c.email).first();
      return reply(201, {token: await open(db, u.id, now), email: c.email});
    }
    const mine = "log:" + ip + ":" + c.email;
    if (await count(db, mine, now - 900) >= 5 || await count(db, "log:" + ip, now - 900) >= 30) return reply(429, {error: "limit"});
    const u = await db.prepare("SELECT id, salt, hash, blocked FROM users WHERE email = ?").bind(c.email).first();
    const ok = same(await sha((u ? u.salt : "-") + c.key), u ? u.hash : "-".repeat(64));
    if (!ok) {
      await note(db, mine, now);
      await note(db, "log:" + ip, now);
      return reply(401, {error: "wrong"});
    }
    if (u.blocked) return reply(403, {error: "blocked"});
    await db.prepare("DELETE FROM sessions WHERE expires < ?").bind(now).run();
    await db.prepare("UPDATE users SET seen = ? WHERE id = ?").bind(now, u.id).run();
    return reply(200, {token: await open(db, u.id, now), email: c.email});
  }

  const token = (request.headers.get("Authorization") || "").replace(/^Bearer /, "");
  if (!/^[0-9a-f]{64}$/.test(token)) return reply(401, {error: "token"});
  if (path === "/api/me" && request.method === "GET") {
    const u = await db.prepare("SELECT u.email FROM sessions s JOIN users u ON u.id = s.user WHERE s.token = ? AND s.expires > ? AND u.blocked = 0")
      .bind(await sha(token), now).first();
    return u ? reply(200, {email: u.email}) : reply(401, {error: "token"});
  }
  if (path === "/api/logout" && request.method === "POST") {
    await db.prepare("DELETE FROM sessions WHERE token = ?").bind(await sha(token)).run();
    return reply(200, {ok: true});
  }
  return reply(404, {error: "not found"});
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (!path.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (!env.DB) return reply(503, {error: "server sozlanmagan"});
    try {
      return await api(request, env.DB, path);
    } catch (e) {
      console.error(e.message);
      return reply(500, {error: "server"});
    }
  },
};
