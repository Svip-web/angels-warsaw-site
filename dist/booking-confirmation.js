(() => {
  "use strict";
  if (window.ANGELS_BOOKING_CONFIRMATION) return;
  const key = "angels-booking-confirmation-v1";
  const languages = ["ru", "pl", "en", "uk"];
  const isThankYou = /(?:^|\/)thank-you\.html$/.test(location.pathname);
  let receipt = null;

  if (isThankYou) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key));
      // Consume before tracking: refresh/back/direct visits cannot resend Lead.
      sessionStorage.removeItem(key);
      if (saved && /^[a-z0-9_-]{12,100}$/i.test(saved.id) &&
          ["home", "menu"].includes(saved.source) && Number.isFinite(saved.createdAt) &&
          saved.createdAt <= Date.now() && Date.now() - saved.createdAt < 10 * 60 * 1000) {
        receipt = Object.freeze({ id: saved.id, source: saved.source });
      }
    } catch { /* A booking must remain usable when browser storage is unavailable. */ }
  }

  function redirect(language, serverEventId) {
    const lang = languages.includes(language) ? language : "ru";
    const id = typeof serverEventId === "string" && /^booking_[0-9a-f-]{36}$/.test(serverEventId)
      ? serverEventId
      : `confirmation_${window.crypto?.randomUUID?.() || `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`}`;
    try {
      // No guest details are stored or added to the destination URL.
      sessionStorage.setItem(key, JSON.stringify({ id, createdAt: Date.now(), source: /(?:^|\/)menu\.html$/.test(location.pathname) ? "menu" : "home" }));
      location.assign(new URL(`thank-you.html?lang=${lang}`, location.href).href);
      return true;
    } catch { return false; }
  }

  window.ANGELS_BOOKING_CONFIRMATION = Object.freeze({ receipt, redirect });
  if (isThankYou && !receipt) {
    const lang = new URL(location.href).searchParams.get("lang");
    location.replace(new URL(`index.html?lang=${languages.includes(lang) ? lang : "ru"}`, location.href).href);
  }
})();
