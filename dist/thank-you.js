(() => {
  "use strict";
  const copy = {
    ru: { label: "Заявка отправлена", title: "Спасибо!", message: "Мы получили вашу заявку и свяжемся с вами в ближайшее время.", home: "На главную", menu: "Посмотреть меню", city: "Варшава" },
    pl: { label: "Zgłoszenie wysłane", title: "Dziękujemy!", message: "Otrzymaliśmy Twoje zgłoszenie i wkrótce się z Tobą skontaktujemy.", home: "Strona główna", menu: "Zobacz menu", city: "Warszawa" },
    en: { label: "Request sent", title: "Thank you!", message: "We have received your request and will contact you shortly.", home: "Back to home", menu: "View menu", city: "Warsaw" },
    uk: { label: "Заявку надіслано", title: "Дякуємо!", message: "Ми отримали вашу заявку та зв’яжемося з вами найближчим часом.", home: "На головну", menu: "Переглянути меню", city: "Варшава" },
  };
  let lang = new URL(location.href).searchParams.get("lang");
  if (lang === "ua") lang = "uk";
  try { if (!Object.hasOwn(copy, lang)) lang = localStorage.getItem("angels-language"); } catch {}
  if (!Object.hasOwn(copy, lang)) lang = "ru";
  document.documentElement.lang = lang;
  document.title = `${copy[lang].title} — Angel's`;
  window.ANGELS_I18N = Object.freeze({ lang });
  document.querySelectorAll("[data-confirmation-copy]").forEach(node => { node.textContent = copy[lang][node.dataset.confirmationCopy]; });
  document.querySelectorAll("[data-confirmation-home]").forEach(node => { node.href = `index.html?lang=${lang}`; });
  document.querySelectorAll("[data-confirmation-menu]").forEach(node => { node.href = `menu.html?lang=${lang}`; });
})();
