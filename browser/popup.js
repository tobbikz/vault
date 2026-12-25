async function native(message) {
  try {
    return await browser.runtime.sendNativeMessage("vault", message);
  } catch (error) {
    return { ok: false, error: "start Vault" };
  }
}

function show(text) {
  document.getElementById("status").textContent = text;
}

async function fill(tabId, user) {
  const answer = await browser.tabs.sendMessage(tabId, { op: "fill-page", user: user });
  if (!answer || !answer.ok) {
    show(answer && answer.error ? answer.error : "Vault could not fill this page");
    return;
  }
  window.close();
}

async function start() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab || !tab.id || !tab.url) {
    show("No page to fill");
    return;
  }
  const ping = await native({ op: "ping" });
  if (!ping || !ping.ok) {
    show(ping && ping.error ? ping.error : "start Vault");
    return;
  }
  const found = await native({ op: "matches", url: tab.url });
  const items = found && found.items ? found.items : [];
  if (!found || !found.ok) {
    show(found && found.error ? found.error : "Vault could not read this site");
    return;
  }
  if (items.length === 0) {
    show("No login for this site");
    return;
  }
  show(items.length === 1 ? "1 login for this site" : items.length + " logins for this site");
  const list = document.getElementById("list");
  items.forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.name || "Login";
    const user = document.createElement("span");
    user.textContent = item.user || "";
    button.appendChild(user);
    button.addEventListener("click", () => fill(tab.id, item.user || ""));
    list.appendChild(button);
  });
}

start();
