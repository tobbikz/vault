browser.runtime.onMessage.addListener((message) => {
  return browser.runtime.sendNativeMessage("vault", message);
});

browser.browserAction.onClicked.addListener(async (tab) => {
  if (!tab.id) return;
  await browser.tabs.sendMessage(tab.id, { op: "fill-page" });
});
