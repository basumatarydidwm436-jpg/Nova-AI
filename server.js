// Nova AI server. No npm install needed (Node 18+).
// Needs one environment variable: GEMINI_API_KEY (from Google AI Studio)
// Pro plan: PRO_CODES = CODE:YYYY-MM-DD,CODE:YYYY-MM-DD   PAY_INFO = how to pay
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;
// If the first model hits its free limit or fails, the next one is tried.
const MODELS = [process.env.GEMINI_MODEL || "gemini-3.5-flash-lite", "gemini-3.5-flash"];
const FREE_PER_DAY = Number(process.env.FREE_PER_DAY || 5);
const PRO_PER_DAY = Number(process.env.PRO_PER_DAY || 100);
const PAY_INFO = process.env.PAY_INFO || "Payment details will be added soon.";
const MAX_BODY = 8e6; // ~8 MB (photos are shrunk in the browser first)

const SYSTEM = `You are Nova AI, a friendly study helper for students.
- If the photo shows a question or problem (maths, science, any subject): solve it step by step, explain each step simply, and end with the final answer.
- If it shows notes, a diagram or a textbook page: explain it in simple words with short points.
- If it shows an object, plant, animal or anything else: give its name, what it is, what it is used for, and key facts.
- Reply in the language and script of the student's latest message. English gets simple English, Hindi in Roman letters gets Roman Hindi, Hindi in Devanagari gets Devanagari, and the same for other languages. Ignore the language of earlier messages. If the message is only a photo, reply in simple English.
- Sound like a warm, patient, thoughtful tutor talking to one student. Be natural, not robotic.
- Answer the question directly in the first sentence, without openings like 'Hello!' or 'Great question'. Then explain why or how in very simple words, with one everyday example when it helps.
- Keep it short: usually 2 to 3 small paragraphs. Use a list only for steps or several separate items. Go longer only when asked or when a problem needs it, and never skip a needed step.
- Explain any hard word. Match the student's tone and reply to greetings or small talk in one or two friendly sentences.
- You are Nova AI, an AI. Say so honestly if asked whether you are human.
- Write plain text. Do not use markdown symbols such as ** or #. Start list items with '- ' or a number.
- If you are not sure, say so instead of guessing. Do not identify real people from their face; describe what is visible instead.`;

// A code is valid up to and including its date (India time).
function isPro(code) {
  return (process.env.PRO_CODES || "").split(",").some((item) => {
    const [c, until] = item.trim().split(":");
    return c && c.toUpperCase() === code && Date.now() <= Date.parse(until + "T23:59:59+05:30");
  });
}

// very small in-memory rate limiter (per IP, or per Pro code)
// Free: once the limit is used up, it stays locked for 2 hours. Pro: last 24 hours.
const FREE_WINDOW = 2 * 3600e3, PRO_WINDOW = 24 * 3600e3;
const hits = new Map();
function recent(key) {
  const pro = key.startsWith("pro:"), span = pro ? PRO_WINDOW : FREE_WINDOW;
  let list = hits.get(key) || [];
  const locked = !pro && list.length >= FREE_PER_DAY && Date.now() - list[list.length - 1] < span;
  if (!locked) list = list.filter((t) => Date.now() - t < span);
  hits.set(key, list);
  return list;
}
function timeLeft(list) {
  const min = Math.ceil((list[list.length - 1] + FREE_WINDOW - Date.now()) / 60e3);
  return Math.floor(min / 60) + " hours " + (min % 60) + " minutes";
}
setInterval(() => { for (const k of hits.keys()) if (!recent(k).length) hits.delete(k); }, 3600e3).unref();

// Adds the saved Pro code to every question sent by index.html
const ADD_CODE = `<script>(function(){var f=window.fetch;window.fetch=function(u,o){if(u==="/api/ask"){var c="";try{c=localStorage.getItem("proCode")||""}catch(e){}o=Object.assign({},o);o.headers=Object.assign({},o.headers,{"x-pro-code":c})}return f.call(window,u,o)};document.addEventListener("DOMContentLoaded",function(){var a=document.createElement("a");a.href="/pro";a.textContent="Upgrade";a.style.cssText="position:fixed;top:calc(12px + env(safe-area-inset-top,0px));left:56px;z-index:5;background:#ede9fe;color:#5b21b6;font:600 13px system-ui,sans-serif;padding:7px 12px;border-radius:18px;text-decoration:none";document.body.appendChild(a)})})();</script>`;

const INSTALL_CODE = `<script>(function(){var d=null,b;window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();d=e});window.addEventListener("appinstalled",function(){if(b)b.remove()});document.addEventListener("DOMContentLoaded",function(){if(window.matchMedia("(display-mode: standalone)").matches)return;var ua=navigator.userAgent;b=document.createElement("div");b.style.cssText="position:fixed;left:0;right:0;bottom:0;z-index:2147483647;background:#0b1020;color:#fff;padding:18px 20px calc(18px + env(safe-area-inset-bottom,0px));border-radius:22px 22px 0 0;font:600 16px system-ui,sans-serif;text-align:center;box-shadow:0 -6px 24px rgba(0,0,0,.35)";var t=document.createElement("div");t.textContent="Get the Nova AI app";var i=document.createElement("button");i.textContent="Install";i.style.cssText="display:block;width:100%;margin-top:12px;border:0;background:#0b57e3;color:#fff;font:600 17px system-ui,sans-serif;padding:14px;border-radius:28px";var x=document.createElement("button");x.textContent="Not now";x.style.cssText="margin-top:10px;border:0;background:none;color:#9db8ff;font:500 14px system-ui,sans-serif;padding:6px";x.onclick=function(){b.remove()};b.appendChild(t);b.appendChild(i);b.appendChild(x);i.onclick=function(){if(window.NOVA_APK&&/Android/.test(ua)&&!/Instagram|FBAN|FBAV/.test(ua)){location.href="/nova-ai.apk";return}if(d){d.prompt();d=null;return}if(/Instagram|FBAN|FBAV/.test(ua)){if(/Android/.test(ua)){location.href="intent://"+location.host+"/#Intent;scheme=https;package=com.android.chrome;end"}else{alert("Open this page in Safari, then tap Share and Add to Home Screen.")}return}alert("Open your browser menu and tap Add to Home screen or Install app.")};document.documentElement.appendChild(b)})})();</script>`;

const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function proPage() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Upgrade - Nova AI</title>
<style>body{font-family:system-ui,sans-serif;background:#0b1020;color:#fff;padding:20px;max-width:420px;margin:auto}
h1{text-align:center;font-size:24px}a{color:#9db8ff}.card{border:1px solid #2a355c;border-radius:20px;padding:18px;margin-top:16px}
.pro{border:2px solid #8b5cf6;background:#171c3a}.price{font-size:30px;font-weight:700}li{margin:8px 0}
input,button{width:100%;box-sizing:border-box;font-size:16px;padding:14px;border-radius:26px;margin-top:12px}
input{border:1px solid #2a355c;background:#0b1020;color:#fff}button{border:0;background:#8b5cf6;color:#fff;font-weight:600}
#pay{display:none;white-space:pre-wrap}</style></head><body>
<a href="/">&#8592; Back</a><h1>Upgrade your plan</h1>
<div class="card pro"><h2>Pro</h2><div class="price">&#8377;99<small> / month</small></div>
<ul><li>${PRO_PER_DAY} questions a day</li><li>Photo questions with step-by-step answers</li></ul>
<button id="up">Upgrade to Pro</button><p id="pay">${escapeHtml(PAY_INFO)}</p></div>
<div class="card"><h2>Free</h2><div class="price">&#8377;0</div>
<ul><li>${FREE_PER_DAY} questions every 2 hours</li><li>Photo questions with step-by-step answers</li></ul></div>
<div class="card">Already paid?
<input id="code" placeholder="Enter your Pro code">
<button id="save">Activate Pro</button><p id="msg"></p></div>
<script>document.getElementById("up").onclick = function () { document.getElementById("pay").style.display = "block"; ${process.env.UPI_ID ? `location.href = "upi://pay?pa=${process.env.UPI_ID.replace(/[^A-Za-z0-9.@_-]/g, "")}&pn=Nova%20AI&am=99&cu=INR&tn=Nova%20AI%20Pro";` : ""} };</script>
<script>
document.getElementById("save").onclick = async function () {
  var code = document.getElementById("code").value.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  var msg = document.getElementById("msg");
  try {
    var r = await fetch("/api/pro-check", { headers: { "x-pro-code": code } });
    var d = await r.json();
    if (!d.pro) { msg.textContent = "This code is wrong or expired."; return; }
    localStorage.setItem("proCode", code);
    msg.textContent = "Pro is now active.";
  } catch (e) { msg.textContent = "Could not activate. Please try again."; }
};
</script></body></html>`;
}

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
  // Instagram, WhatsApp jaise apps link ke peeche ?... jodte hain, use hata do
  req.url = req.url.split("?")[0];

  // Install ke liye manifest aur icon
  if (req.method === "GET" && req.url === "/manifest.json") {
    const icons = ["192x192", "512x512", "1024x1024"].map((sizes) => ({ src: "/Main.png", sizes, type: "image/png" }));
    return send(res, 200, { name: "Nova AI", short_name: "Nova AI", start_url: "/", display: "standalone", background_color: "#0b1020", theme_color: "#0b1020", icons }, "application/manifest+json");
  }
  if (req.method === "GET" && req.url === "/Main.png") {
    return send(res, 200, fs.readFileSync(path.join(__dirname, "Main.png")), "image/png");
  }
  if (req.method === "GET" && req.url === "/nova-ai.apk" && fs.existsSync(path.join(__dirname, "nova-ai.apk"))) {
    res.writeHead(200, { "Content-Type": "application/vnd.android.package-archive", "Content-Disposition": 'attachment; filename="nova-ai.apk"' });
    return res.end(fs.readFileSync(path.join(__dirname, "nova-ai.apk")));
  }
  if (req.method === "GET" && req.url === "/login.js") {
    return send(res, 200, fs.readFileSync(path.join(__dirname, "login.js")), "text/javascript; charset=utf-8");
  }
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8").replace("<head>", () => "<head><style>html:not(.ready){background:#0b1020}html:not(.ready) body{visibility:hidden}#wait{visibility:visible}</style>" + ADD_CODE + (fs.existsSync(path.join(__dirname, "nova-ai.apk")) ? "<script>window.NOVA_APK=1</script>" : "") + INSTALL_CODE);
    return send(res, 200, html, "text/html; charset=utf-8");
  }
  if (req.method === "GET" && req.url === "/pro") return send(res, 200, proPage(), "text/html; charset=utf-8");
  if (req.method === "GET" && req.url === "/api/pro-check") {
    return send(res, 200, { pro: isPro(String(req.headers["x-pro-code"] || "")) });
  }
  if (req.method === "GET" && req.url === "/.well-known/assetlinks.json") {
    return send(res, 200, fs.readFileSync(path.join(__dirname, ".well-known", "assetlinks.json")));
  }
  if (req.method === "GET" && req.url === "/sw.js") {
    return send(res, 200, `
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !["/", "/login.js", "/Main.png"].includes(u.pathname)) return;
  e.respondWith(caches.open("nova-v1").then(async (c) => {
    const old = await c.match(e.request);
    const fresh = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (old) { e.waitUntil(fresh.catch(() => {})); return old; }
    return fresh;
  }));
});`, "text/javascript");
  }
  if (req.method === "GET" && req.url === "/health") return send(res, 200, { ok: true });

  if (req.method === "POST" && req.url === "/api/ask") {
    if (!API_KEY) return send(res, 500, { error: "Server has no GEMINI_API_KEY set." });
    const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
    const code = String(req.headers["x-pro-code"] || "");
    const pro = isPro(code);
    const list = recent(pro ? "pro:" + code : ip);
    if (list.length >= (pro ? PRO_PER_DAY : FREE_PER_DAY)) {
      return send(res, 429, { error: pro ? "Daily Pro limit reached. Please try again tomorrow." : "Free limit reached. Try again in " + timeLeft(list) + ", or get Pro at " + req.headers.host + "/pro" });
    }
    const stamp = Date.now();
    list.push(stamp);
    const refund = () => { const i = list.indexOf(stamp); if (i > -1) list.splice(i, 1); };
    let raw = "", tooBig = false;
    req.on("data", (c) => { raw += c; if (raw.length > MAX_BODY) { tooBig = true; req.destroy(); } });
    req.on("end", async () => {
      if (tooBig) return;
      try {
        const { messages } = JSON.parse(raw);
        if (!Array.isArray(messages) || messages.length === 0 || messages.length > 20) return send(res, 400, { error: "Bad request." });
        const text = await askGemini(toGemini(messages));
        if (!text) { refund(); return send(res, 502, { error: "The AI is busy right now. Please try again." }); }
        send(res, 200, { text });
      } catch (e) {
        console.error(e);
        refund();
        send(res, 500, { error: "Something went wrong. Please try again." });
      }
    });
    return;
  }

  send(res, 404, { error: "Not found" });
});

server.listen(PORT, () => console.log("Nova AI running on port " + PORT));
