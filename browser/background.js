browser.runtime.onMessage.addListener((message) => {
  return browser.runtime.sendNativeMessage("vault", message);
});
