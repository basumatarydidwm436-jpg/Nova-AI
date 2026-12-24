import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, signOut, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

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
  #login { position:fixed; inset:0; z-index:20; overflow-y:auto; display:flex; flex-direction:column; gap:16px; padding:15vh 32px 32px; background:linear-gradient(#fff 80%, #dfeaff); }
  #login h2 { color:#111b44; text-align:center; font-size:30px; margin:0; }
  #login p { color:#667085; text-align:center; margin:0 0 16px; }
  #login input, #login .btn { flex:none; height:50px; border-radius:10px; font-size:16px; padding:0 16px; border:1px solid #d5dbe7; background:#fff; color:#111b44; }
  #login #in { background:#0956e8; border-color:#0956e8; color:#fff; font-weight:600; box-shadow:0 8px 20px #0956e833; }
  #login #google { border-color:#0956e8; font-weight:600; }
  #login .link { border:0; background:none; color:#0956e8; font-size:14px; padding:0; }
  #forgot { align-self:flex-end; }
  #login .or { margin:0; }
  #login .foot { margin:auto 0 0; padding-top:24px; }
  #logout { position:fixed; top:10px; right:10px; z-index:5; border:0; border-radius:16px; padding:8px 14px; background:#eaf2fc; color:#123f73; }
</style>
<form id="login">
  <h2 id="title">Welcome back</h2>
  <p>Sign in to continue</p>
  <input id="email" type="email" placeholder="Email address" autocomplete="email" required>
  <input id="pass" type="password" placeholder="Password" minlength="6" required>
  <button id="forgot" type="button" class="link">Forgot password?</button>
  <button id="in" class="btn">Log in</button>
  <p class="or">or</p>
  <button id="google" type="button" class="btn">Continue with Google</button>
  <p class="foot"><span id="ask">Don’t have an account?</span> <button id="up" type="button" class="link">Sign up</button></p>
</form>
<button id="logout" hidden>Log out</button>`);

const $ = (id) => document.getElementById(id);
const fail = (e) => alert("Something went wrong: " + e.code);
let signingUp = false;

$("up").onclick = () => {
  signingUp = !signingUp;
  $("title").textContent = signingUp ? "Create account" : "Welcome back";
  $("in").textContent = signingUp ? "Sign up" : "Log in";
  $("ask").textContent = signingUp ? "Already have an account?" : "Don’t have an account?";
  $("up").textContent = signingUp ? "Log in" : "Sign up";
  $("forgot").hidden = signingUp;
};
$("login").onsubmit = (e) => {
  e.preventDefault();
  const action = signingUp ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
  action(auth, $("email").value, $("pass").value).catch(fail);
};
$("forgot").onclick = () => {
  if ($("email").reportValidity())
    sendPasswordResetEmail(auth, $("email").value)
      .then(() => alert("If this email has an account, a reset link is on its way.")).catch(fail);
};
$("google").onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(fail);
$("logout").onclick = () => signOut(auth).then(() => location.reload());

onAuthStateChanged(auth, (user) => {
  $("login").style.display = user ? "none" : "flex";
  $("logout").hidden = !user;
});

// Pehle Sign up screen dikhao
$("up").onclick();
