import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithCredential, signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, signOut, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// Firebase web config
const config = {
  apiKey: "AIzaSyBWuM66CnqMSaxk1ho9Fn039u7CLKw3t00",
  authDomain: "nova-ai-app-2026.firebaseapp.com",
  projectId: "nova-ai-app-2026",
  appId: "1:447554323048:web:122a54292480cba62071dd"
};
const auth = getAuth(initializeApp(config));

document.body.insertAdjacentHTML("beforeend", `
<style>
  #login { position:fixed; inset:0; z-index:20; overflow-y:auto; display:flex; flex-direction:column; gap:12px; padding:12vh 24px 24px; background:#fff; color:#0d0d0d; }
  #login > * { flex:none; width:100%; max-width:360px; box-sizing:border-box; margin-left:auto; margin-right:auto; }
  #login h2 { text-align:center; font-size:28px; margin-top:0; margin-bottom:0; }
  #login p { color:#6e6e80; text-align:center; margin-top:0; margin-bottom:12px; }
  #login input, #login .btn { height:52px; border-radius:26px; font-size:16px; padding:0 20px; border:1px solid #d9d9e3; background:#fff; color:#0d0d0d; }
  #login input:focus { outline:2px solid #0d0d0d; border-color:transparent; }
  #login #in { background:#0d0d0d; border-color:#0d0d0d; color:#fff; font-weight:600; }
  #login #in:disabled { opacity:.5; }
  #login .link { border:0; background:none; color:#0956e8; font-size:14px; padding:4px; }
  #login #show, #login #forgot { width:auto; margin-right:max(0px, calc(50% - 180px)); align-self:flex-end; }
  #login #msg { margin-bottom:0; padding:10px 14px; border-radius:12px; background:#fef2f2; color:#b42318; font-size:14px; }
  #login #msg[hidden] { display:none; }
  #login .or { margin-bottom:0; font-size:13px; }
  #login .foot { margin-top:auto; margin-bottom:0; padding-top:24px; }
  #login { background:#fff; color:#111b44; padding:20px 20px 24px; font-family:system-ui,sans-serif; }
  #login .brand { font-size:24px; font-weight:700; color:#0956e8; }
  #login .hero { display:flex; align-items:center; justify-content:center; min-height:180px; height:32vh; border-radius:32px; background:linear-gradient(#eef4ff, #cfe0ff); }
  #login .hero img { width:110px; height:110px; border-radius:28px; box-shadow:0 12px 32px #0956e840; }
  #login h2 { text-align:left; font:700 30px/1.2 system-ui,sans-serif; margin:8px auto 4px; }
  #login input { background:#fff; border-color:#c8d6ea; color:#111b44; }
  #login input:focus { outline-color:#0956e8; }
  #login #google { background:#fff; border:1.5px solid #0956e8; color:#0956e8; font-weight:600; }
  #login #in { background:#0956e8; border-color:#0956e8; color:#fff; }
  #login p { color:#667085; }
  #login .link { color:#0956e8; }
  #login .mail { position:relative; }
  #login .mail input { width:100%; box-sizing:border-box; padding-right:60px; }
  #login #next { position:absolute; right:6px; top:6px; width:40px; height:40px; border:0; border-radius:50%; background:#0956e8; color:#fff; font-size:20px; }
  #login.step2 #next { display:none; }
  #login:not(.step2) #pass, #login:not(.step2) #show, #login:not(.step2) #forgot, #login:not(.step2) #in { display:none !important; }
  #login { user-select:none; -webkit-user-select:none; }
  #login input { user-select:text; -webkit-user-select:text; }
</style>
<style>
  #wait { position:fixed; inset:0; z-index:21; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; background:linear-gradient(#fff 60%, #dfeaff); }
  #wait img { width:88px; height:88px; border-radius:22px; box-shadow:0 10px 28px #0956e82e; }
  #wait b { color:#111b44; font-size:26px; }
  #wait span { color:#667085; font-size:14px; }
  #wait i { width:30px; height:30px; margin-top:18px; border-radius:50%; border:3px solid #0956e826; border-top-color:#0956e8; animation:spin .8s linear infinite; }
  @keyframes spin { to { transform:rotate(360deg); } }
</style>
<div id="wait" role="status" aria-label="Loading">
  <img src="/Main.png" alt="">
  <b>Nova AI</b>
  <span>Your study helper</span>
  <i></i>
</div>
<form id="login" style="display:none">
  <div class="brand">Nova AI</div>
  <div class="hero"><img src="/Main.png" alt=""></div>
  <h2 id="title">Welcome back</h2>
  <p id="msg" role="alert" hidden></p>
  <button id="google" type="button" class="btn">Continue with Google</button>
  <p class="or">OR</p>
  <div class="mail"><input id="email" type="email" placeholder="Enter your email" autocomplete="email" required><button id="next" type="button" aria-label="Next">→</button></div>
  <input id="pass" type="password" placeholder="Password" minlength="6" required>
  <button id="show" type="button" class="link">Show password</button>
  <button id="forgot" type="button" class="link">Forgot password?</button>
  <button id="in" class="btn">Log in</button>
  <p class="foot"><span id="ask">Don’t have an account?</span> <button id="up" type="button" class="link">Sign up</button></p>
</form>`);

const $ = (id) => document.getElementById(id);
const errors = {
  "auth/email-already-in-use": "This email already has an account. Please log in.",
  "auth/invalid-credential": "Wrong email or password.",
  "auth/weak-password": "Password must be at least 6 characters.",
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/too-many-requests": "Too many tries. Please wait a little and try again.",
  "auth/network-request-failed": "No internet connection. Please try again."
};
const note = (text) => { $("msg").textContent = text; $("msg").hidden = !text; };
const fail = (e) => {
  if (e.code === "auth/popup-closed-by-user") return;
  if (e.code === "auth/email-already-in-use" && signingUp) $("up").onclick();
  note(errors[e.code] || "Something went wrong. Please try again.");
};
let signingUp = false;

$("up").onclick = () => {
  signingUp = !signingUp;
  note("");
  $("title").textContent = signingUp ? "Create your account" : "Welcome back";
  $("in").textContent = "Continue";
  $("ask").textContent = signingUp ? "Already have an account?" : "Don’t have an account?";
  $("up").textContent = signingUp ? "Log in" : "Sign up";
  $("forgot").hidden = signingUp;
};
$("login").onsubmit = (e) => {
  e.preventDefault();
  const action = signingUp ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
  note("");
  $("in").disabled = true;
  action(auth, $("email").value, $("pass").value).catch(fail).finally(() => { $("in").disabled = false; });
};
$("forgot").onclick = () => {
  if ($("email").reportValidity())
    sendPasswordResetEmail(auth, $("email").value)
      .then(() => alert("If this email has an account, a reset link is on its way.")).catch(fail);
};
$("show").onclick = () => {
  const hidden = $("pass").type === "password";
  $("pass").type = hidden ? "text" : "password";
  $("show").textContent = hidden ? "Hide password" : "Show password";
};
$("google").onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(fail);

// pehle sirf email, phir password
const nextStep = () => {
  if (!$("email").reportValidity()) return;
  $("login").classList.add("step2");
  $("pass").focus();
};
$("next").onclick = nextStep;
$("email").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !$("login").classList.contains("step2")) { e.preventDefault(); nextStep(); }
});

// ---------- Google One Tap: account list bina safed page ke ----------
const gsi = document.createElement("script");
gsi.src = "https://accounts.google.com/gsi/client";
gsi.onload = () => {
  google.accounts.id.initialize({
    client_id: "447554323048-rvh6gdugsrjlqjc83qide94ipg9fgqj3.apps.googleusercontent.com",
    callback: (r) => signInWithCredential(auth, GoogleAuthProvider.credential(r.credential)).catch(fail),
    use_fedcm_for_prompt: true,
    use_fedcm_for_button: true
  });
  const holder = document.createElement("div");
  holder.style.cssText = "display:flex;justify-content:center;align-items:center;min-height:52px;margin-top:20px";
  const inner = document.createElement("div");
  inner.style.transform = "scale(1.3)";
  holder.appendChild(inner);
  $("google").after(holder);
  $("google").hidden = true;
  $("google").style.display = "none";
  google.accounts.id.renderButton(inner, { theme: "outline", size: "medium", shape: "pill", text: "continue_with", width: Math.round(Math.min(360, window.innerWidth - 40) / 1.3) });
  onAuthStateChanged(auth, (user) => user ? google.accounts.id.cancel() : google.accounts.id.prompt());
};
document.head.appendChild(gsi);

// ---------- App UI: top bar, side menu, saved chats, copy ----------
document.body.insertAdjacentHTML("afterbegin", `
<style>
  #top { flex:none; display:flex; align-items:center; justify-content:space-between; padding:8px 8px; border-bottom:1px solid #edf0f5; font-weight:600; color:#111b44; }
  #top button { width:44px; height:44px; border:0; background:none; font-size:22px; color:#111b44; }
  #shade { position:fixed; inset:0; z-index:15; background:#0006; }
  #side { position:absolute; top:0; bottom:0; left:0; width:80%; max-width:320px; background:#fff; display:flex; flex-direction:column; padding:16px; gap:8px; }
  #side button { border:0; background:none; font-size:15px; color:#111b44; text-align:left; padding:12px; border-radius:10px; }
  #side #newSide { background:#0956e8; color:#fff; text-align:center; font-weight:600; }
  #list { flex:1; overflow-y:auto; }
  #list div { display:flex; border-radius:10px; }
  #list div.on { background:#eef3ff; }
  #list .name { flex:1; min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
  #me { border-top:1px solid #edf0f5; padding-top:12px; font-size:14px; color:#667085; overflow-wrap:anywhere; }
  .copy { display:block; margin-top:8px; border:1px solid #d5dbe7; border-radius:8px; background:#fff; color:#667085; padding:6px 12px; font-size:13px; }
</style>
<div id="top"><button id="openSide" aria-label="Menu">☰</button><span>Nova AI</span><button id="newTop" aria-label="New chat">✎</button></div>
<div id="shade" hidden><nav id="side">
  <button id="newSide">+ New chat</button>
  <div id="list"></div>
  <div id="me"></div>
  <button id="logout">Log out</button>
</nav></div>`);

const heading = $("chat").querySelector(".empty h1");
if (heading) heading.textContent = "Ask anything";
$("q").placeholder = "Ask anything";
const box = $("chat"), welcome = box.innerHTML, hint = $("q").placeholder;
let key = null, chats = [], current = null;
const store = () => { try { localStorage.setItem(key, JSON.stringify(chats)); } catch {} };
const busy = () => $("send").disabled;

function drawList() {
  const sorted = [...chats].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  $("list").replaceChildren(...sorted.map((c) => {
    const row = document.createElement("div"), name = document.createElement("button"), more = document.createElement("button");
    row.className = c.id === current ? "on" : "";
    name.className = "name"; name.textContent = (c.pinned ? "📌 " : "") + c.title; name.onclick = () => show(c);
    more.textContent = "⋯"; more.setAttribute("aria-label", "Chat options"); more.onclick = () => chatMenu(c);
    row.append(name, more);
    return row;
  }));
}

// Pin, Rename, Delete wala menu (neeche se khulta hai)
document.body.insertAdjacentHTML("beforeend", `
<style>
  #sheet { position:fixed; inset:0; z-index:16; background:#0006; display:flex; align-items:flex-end; padding:12px; }
  #sheet[hidden] { display:none; }
  #card { width:100%; background:#fff; color:#111b44; border-radius:20px; padding:12px; display:flex; flex-direction:column; gap:8px; }
  #card b { padding:8px; overflow-wrap:anywhere; }
  #card button, #card input { height:48px; border:0; border-radius:12px; background:#f2f4f8; color:#111b44; font-size:16px; padding:0 16px; }
  #card input { border:1px solid #d5dbe7; background:#fff; }
  #card .red { background:#d92d20; color:#fff; }
</style>
<div id="sheet" hidden><div id="card"></div></div>`);
$("sheet").onclick = (e) => { if (e.target.id === "sheet") $("sheet").hidden = true; };

function card(title, buttons, input) {
  const head = document.createElement("b");
  head.textContent = title;
  $("card").replaceChildren(head, ...(input ? [input] : []), ...buttons.map(([label, run, cls]) => {
    const b = document.createElement("button");
    b.textContent = label; b.className = cls || "";
    b.onclick = () => { $("sheet").hidden = true; run(); };
    return b;
  }));
  $("sheet").hidden = false;
}
function chatMenu(c) {
  if (busy()) return alert("Please wait for the answer first.");
  const cancel = ["Cancel", () => {}];
  card(c.title, [
    [c.pinned ? "Unpin" : "📌 Pin", () => { c.pinned = !c.pinned; store(); drawList(); }],
    ["✏️ Rename", () => {
      const input = document.createElement("input");
      input.value = c.title; input.maxLength = 40;
      card("Rename chat", [["Save", () => { c.title = input.value.trim() || c.title; store(); drawList(); }], cancel], input);
    }],
    ["🗑️ Delete", () => card("Delete this chat? It can't be undone.", [
      ["Delete", () => {
        chats = chats.filter((x) => x.id !== c.id); store();
        if (c.id === current) { show(null); $("shade").hidden = false; } else drawList();
      }, "red"], cancel]), ""],
    cancel
  ]);
}
function show(c) {
  if (busy()) return alert("Please wait for the answer first.");
  current = c ? c.id : null;
  history.splice(0, history.length, ...(c ? structuredClone(c.history) : []));
  setPending(null);
  box.innerHTML = c ? c.html : welcome;
  $("q").placeholder = c ? "Ask a follow-up" : hint;
  $("shade").hidden = true;
  drawList();
}
function save() {
  const first = box.querySelector(".user-msg");
  if (!key || busy() || !first || !history.length) return;
  const copy = box.cloneNode(true);
  copy.querySelectorAll(".copy").forEach((b) => b.remove());
  copy.querySelectorAll(".user-img").forEach((d) => { d.className = "file-chip"; d.textContent = "🖼️ Photo"; });
  const text = history.map((m) => ({ role: m.role, content: Array.isArray(m.content) ? m.content.filter((b) => b.type === "text") : m.content }));
  current = current || Date.now();
  const before = chats.find((x) => x.id === current);
  const chat = { id: current, title: before?.title || first.textContent.slice(0, 40), pinned: before?.pinned || false, html: copy.innerHTML, history: text };
  chats = [chat, ...chats.filter((x) => x.id !== current)];
  chats = chats.filter((x, i) => x.pinned || i < 30);
  store(); drawList();
}
function addCopy() {
  box.querySelectorAll(".ai:not(.typing)").forEach((el) => {
    if (el.querySelector(".copy")) return;
    const b = document.createElement("button");
    b.className = "copy"; b.textContent = "Copy";
    el.append(b);
  });
}
box.addEventListener("click", (e) => {
  if (!e.target.classList.contains("copy")) return;
  const answer = e.target.parentElement.cloneNode(true);
  answer.querySelectorAll("small, .copy").forEach((n) => n.remove());
  navigator.clipboard.writeText(answer.textContent).then(() => { e.target.textContent = "Copied"; });
});
new MutationObserver(() => { addCopy(); save(); }).observe(box, { childList: true, subtree: true, attributes: true });

$("openSide").onclick = () => { drawList(); $("shade").hidden = false; };
$("shade").onclick = (e) => { if (e.target.id === "shade") $("shade").hidden = true; };
$("newTop").onclick = $("newSide").onclick = () => show(null);
$("logout").onclick = () => signOut(auth).then(() => location.reload());

$("up").onclick(); // Sign up screen pehle

onAuthStateChanged(auth, (user) => {
  $("wait")?.remove();
    document.documentElement.classList.add("ready");
  $("login").style.display = user ? "none" : "flex";
  key = user ? "nova-chats-" + user.uid : null;
  try { chats = JSON.parse(localStorage.getItem(key)) || []; } catch { chats = []; }
  $("me").textContent = user ? user.email : "";
  drawList();
});
navigator.serviceWorker?.register("/sw.js");
