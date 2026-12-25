const REMEMBER = "vault-login-user";
let offering = false;
let offeredAt = 0;
let passing = false;

function isPassword(field) {
  if (!(field instanceof HTMLInputElement)) return false;
  const type = (field.getAttribute("type") || "text").toLowerCase();
  const auto = (field.getAttribute("autocomplete") || "").toLowerCase();
  const name = (field.getAttribute("name") || "").toLowerCase();
  if (type === "password") return true;
  if (auto.includes("current-password") || auto.includes("new-password")) return true;
  return name === "passwd" || name === "password" || name === "pass";
}

function passwordField() {
  const fields = Array.from(document.querySelectorAll("input")).filter(isPassword);
  return fields.find((field) => field.offsetParent !== null && field.value)
    || fields.find((field) => field.offsetParent !== null)
    || fields[0]
    || null;
}

function rememberUser(value) {
  if (!value) return;
  try { sessionStorage.setItem(REMEMBER, value); } catch (error) {}
}

function rememberedUser() {
  try { return sessionStorage.getItem(REMEMBER) || ""; } catch (error) { return ""; }
}

function userField(pass) {
  const root = pass && pass.form ? pass.form : document;
  const fields = Array.from(root.querySelectorAll("input")).filter((field) => {
    if (isPassword(field)) return false;
    const type = (field.getAttribute("type") || "text").toLowerCase();
    const auto = (field.getAttribute("autocomplete") || "").toLowerCase();
    return type === "text" || type === "email" || type === "tel" || type === "" || auto.includes("username");
  });
  const filled = fields.find((field) => field.value);
  return filled || fields[0] || null;
}

function codeField() {
  return document.querySelector("input[autocomplete='one-time-code'], input[name*='otp'], input[name*='totp'], input[id*='otp']");
}

function setValue(field, value) {
  if (!field || !value) return;
  field.focus();
  field.value = value;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
}

async function ask(message) {
  try {
    return await browser.runtime.sendMessage(message);
  } catch (error) {
    return { ok: false, error: "start Vault" };
  }
}

function looksLikeLogin(button) {
  if (!button) return false;
  const id = (button.id || "").toLowerCase();
  const text = ((button.innerText || button.value || button.getAttribute("aria-label") || "") + " " + id).toLowerCase();
  if (id === "passwordnext" || id === "identifiernext") return id === "passwordnext";
  if (button.closest && button.closest("#passwordNext")) return true;
  if (button.getAttribute("type") === "submit") return true;
  return /next|sign in|signin|log in|login|continue|siguiente|entrar|iniciar|acceder/.test(text);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function ensureUnlocked() {
  let ping = await ask({ op: "ping" });
  if (ping && ping.ok) return true;
  if (!ping || ping.error !== "unlock Vault") {
    window.alert(ping && ping.error ? ping.error : "start Vault");
    return false;
  }
  window.alert("Vault is locked. Open the Vault button, enter the master password, then return here. This page will wait and then ask to save the login.");
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    await wait(500);
    ping = await ask({ op: "ping" });
    if (ping && ping.ok) return true;
  }
  window.alert("Vault is still locked. This login was not saved.");
  return false;
}

async function offerSave(pass) {
  if (!pass || !pass.value) return;
  const now = Date.now();
  if (offering || now - offeredAt < 1500) return;
  offering = true;
  offeredAt = now;
  const user = userField(pass);
  const userValue = (user && user.value) || rememberedUser();
  if (userValue) rememberUser(userValue);
  const passValue = pass.value;
  const ready = await ensureUnlocked();
  if (!ready) {
    offering = false;
    return;
  }
  const saved = window.confirm("Save this login in Vault?");
  if (!saved) {
    offering = false;
    return;
  }
  const answer = await ask({
    op: "save",
    url: location.href,
    user: userValue,
    pass: passValue,
    name: location.hostname
  });
  offering = false;
  if (!answer || !answer.ok) {
    window.alert(answer && answer.error ? answer.error : "Vault did not save this login");
  }
}

async function holdLogin(event, pass, resume) {
  if (passing) return false;
  if (!pass || !pass.value) return false;
  event.preventDefault();
  event.stopImmediatePropagation();
  await offerSave(pass);
  passing = true;
  resume();
  passing = false;
  return true;
}

document.addEventListener("input", (event) => {
  const field = event.target;
  if (!(field instanceof HTMLInputElement) || isPassword(field)) return;
  const type = (field.getAttribute("type") || "text").toLowerCase();
  const auto = (field.getAttribute("autocomplete") || "").toLowerCase();
  if (type === "email" || type === "text" || type === "" || auto.includes("username") || field.id === "identifierId" || field.name === "identifier") {
    rememberUser(field.value);
  }
}, true);

document.addEventListener("submit", (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  const pass = Array.from(form.querySelectorAll("input")).find((field) => isPassword(field) && field.value);
  if (!pass) return;
  holdLogin(event, pass, () => form.requestSubmit());
}, true);

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest("button, input[type=submit], [role=button], #passwordNext");
  if (!looksLikeLogin(button)) return;
  holdLogin(event, passwordField(), () => button.click());
}, true);

document.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  const field = event.target;
  if (!isPassword(field) || !field.value) return;
  const button = document.querySelector("#passwordNext button, #passwordNext, button[type=submit]");
  holdLogin(event, field, () => {
    if (button) button.click();
    else if (field.form) field.form.requestSubmit();
  });
}, true);

browser.runtime.onMessage.addListener(async (message) => {
  if (!message || message.op !== "fill-page") return;
  const answer = await ask({ op: "fill", url: location.href, user: message.user || "" });
  if (!answer || !answer.ok) {
    return { ok: false, error: answer && answer.error ? answer.error : "Vault could not fill this page" };
  }
  const pass = passwordField();
  setValue(userField(pass), answer.user);
  setValue(pass, answer.pass);
  setValue(codeField(), answer.totp);
  return { ok: true };
});
