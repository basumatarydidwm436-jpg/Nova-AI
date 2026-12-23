// Nova AI server. No npm install needed (Node 18+).
// Needs one environment variable: ANTHROPIC_API_KEY
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.MODEL || "claude-sonnet-5-5";
const LIMIT_PER_HOUR = Number(process.env.LIMIT_PER_HOUR || 20); // requests per person per hour
const MAX_BODY = 8e6; // ~8 MB (photos are shrunk in the browser first)

const SYSTEM = `You are Nova AI, a friendly study helper for students.
- If the photo shows a question or problem (maths, science, any subject): solve it step by step, explain each step simply, and end with the final answer.
- If it shows notes, a diagram or a textbook page: explain it in simple words with short points.
- If it shows an object, plant, animal or anything else: give its name, what it is, what it is used for, and key facts.
- Always reply in simple English, even if the student writes in another language.
- Use short lines starting with '- '. Do not use markdown symbols such as ** or #.
- If you are not sure, say so instead of guessing. Do not identify real people from their face; describe what is visible instead.`;

// very small in-memory rate limiter (per IP)
const hits = new Map();
function allowed(ip) {
  const now = Date.now(), hour = 3600e3;
  const list = (hits.get(ip) || []).filter((t) => now - t < hour);
  if (list.length >= LIMIT_PER_HOUR) { hits.set(ip, list); return false; }
  list.push(now); hits.set(ip, list); return true;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some((t) => now - t < 3600e3)) hits.delete(k); }, 600e3).unref();

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "Content-Type": type });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    return send(res, 200, fs.readFileSync(path.join(__dirname, "index.html")), "text/html; charset=utf-8");
  }
  if (req.method === "GET" && req.url === "/health") return send(res, 200, { ok: true });

  if (req.method === "POST" && req.url === "/api/ask") {
    if (!API_KEY) return send(res, 500, { error: "Server has no ANTHROPIC_API_KEY set." });
    const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
    if (!allowed(ip)) return send(res, 429, { error: "Limit reached for this hour. Please try again later." });

    let raw = "", tooBig = false;
    req.on("data", (c) => { raw += c; if (raw.length > MAX_BODY) { tooBig = true; req.destroy(); } });
    req.on("end", async () => {
      if (tooBig) return;
      try {
        const { messages } = JSON.parse(raw);
        if (!Array.isArray(messages) || messages.length === 0 || messages.length > 20) return send(res, 400, { error: "Bad request." });
        const r = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "content-type": "application/json", "x-api-key": API_KEY, "anthropic-version": "2023-06-01" },
          body: JSON.stringify({ model: MODEL, max_tokens: 1024, system: SYSTEM, messages }),
        });
        const data = await r.json();
        if (!r.ok) return send(res, 502, { error: "The AI is busy right now. Please try again." });
        const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
        send(res, 200, { text });
      } catch (e) {
        send(res, 500, { error: "Something went wrong. Please try again." });
      }
    });
    return;
  }
  send(res, 404, { error: "Not found" });
});

server.listen(PORT, () => console.log("Nova AI running on port " + PORT));
