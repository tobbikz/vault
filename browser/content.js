function passwordField() {
  const fields = Array.from(document.querySelectorAll("input[type=password]"));
  return fields.find((field) => field.offsetParent !== null) || fields[0] || null;
}

function userField(pass) {
  const root = pass && pass.form ? pass.form : document;
  const fields = Array.from(root.querySelectorAll("input")).filter((field) => {
    const type = (field.getAttribute("type") || "text").toLowerCase();
    return type === "text" || type === "email" || type === "tel" || type === "";
  });
  return fields[0] || null;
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

document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  const pass = form.querySelector("input[type=password]");
  if (!pass || !pass.value) return;
  const user = userField(pass);
  const saved = window.confirm("Save this login in Vault?");
  if (!saved) return;
  const answer = await ask({
    op: "save",
    url: location.href,
    user: user ? user.value : "",
    pass: pass.value,
    name: location.hostname
  });
  if (!answer || !answer.ok) {
    window.alert(answer && answer.error ? answer.error : "Vault did not save this login");
  }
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
