// Nova AI server. No npm install needed (Node 18+).
// Needs one environment variable: GEMINI_API_KEY (from Google AI Studio)
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;
// If the first model hits its free limit or fails, the next one is tried.
const MODELS = [process.env.GEMINI_MODEL || "gemini-3.5-flash-lite", "gemini-3.5-flash"];
const LIMIT_PER_HOUR = Number(process.env.LIMIT_PER_HOUR || 20); // requests per person per hour
const MAX_BODY = 8e6; // ~8 MB (photos are shrunk in the browser first)

const SYSTEM = `You are Nova AI, a friendly study helper for students.
- If the photo shows a question or problem (maths, science, any subject): solve it step by step, explain each step simply, and end with the final answer.
- If it shows notes, a diagram or a textbook page: explain it in simple words with short points.
- If it shows an object, plant, animal or anything else: give its name, what it is, what it is used for, and key facts.
- Reply in the language and script of the student's latest message. English gets simple English, Hindi in Roman letters gets Roman Hindi, Hindi in Devanagari gets Devanagari, and the same for other languages. Ignore the language of earlier messages. If the message is only a photo, reply in simple English.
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

// index.html sends Claude-style messages; convert them to Gemini's format.
function toGemini(messages) {
  return messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: (typeof m.content === "string" ? [{ type: "text", text: m.content }] : m.content).map((b) =>
      b.type === "image" || b.type === "document"
        ? { inlineData: { mimeType: b.source.media_type, data: b.source.data } }
        : { text: b.text }),
  }));
}

async function askGemini(contents) {
  for (const model of MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": API_KEY },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents, generationConfig: { maxOutputTokens: 8192 } }),
    });
    const data = await r.json();
    if (!r.ok) { console.error(model, r.status, data.error && data.error.message); continue; }
    const text = (data.candidates?.[0]?.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join("");
    if (text) return text;
    console.error(model, "empty reply", data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason);
  }
  return null;
}

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "Content-Type": type });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  // Install ke liye manifest aur icon
  if (req.method === "GET" && req.url === "/manifest.json") {
    const icons = [{ src: "/Main.png", sizes: "1024x1024", type: "image/png" }];
    return send(res, 200, { name: "Nova AI", short_name: "Nova AI", start_url: "/", display: "standalone", background_color: "#0b1020", theme_color: "#0b1020", icons }, "application/manifest+json");
  }
  if (req.method === "GET" && req.url === "/Main.png") {
    return send(res, 200, fs.readFileSync(path.join(__dirname, "Main.png")), "image/png");
  }
  if (req.method === "GET" && req.url === "/login.js") {
    return send(res, 200, fs.readFileSync(path.join(__dirname, "login.js")), "text/javascript; charset=utf-8");
  }
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    return send(res, 200, fs.readFileSync(path.join(__dirname, "index.html")), "text/html; charset=utf-8");
  }
  if (req.method === "GET" && req.url === "/health") return send(res, 200, { ok: true });

  if (req.method === "POST" && req.url === "/api/ask") {
    if (!API_KEY) return send(res, 500, { error: "Server has no GEMINI_API_KEY set." });
    const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
    if (!allowed(ip)) return send(res, 429, { error: "Limit reached for this hour. Please try again later." });

    let raw = "", tooBig = false;
    req.on("data", (c) => { raw += c; if (raw.length > MAX_BODY) { tooBig = true; req.destroy(); } });
    req.on("end", async () => {
      if (tooBig) return;
      try {
        const { messages } = JSON.parse(raw);
        if (!Array.isArray(messages) || messages.length === 0 || messages.length > 20) return send(res, 400, { error: "Bad request." });
        const text = await askGemini(toGemini(messages));
        if (!text) return send(res, 502, { error: "The AI is busy right now. Please try again." });
        send(res, 200, { text });
      } catch (e) {
        console.error(e);
        send(res, 500, { error: "Something went wrong. Please try again." });
      }
    });
    return;
  }
  send(res, 404, { error: "Not found" });
});

server.listen(PORT, () => console.log("Nova AI running on port " + PORT));
