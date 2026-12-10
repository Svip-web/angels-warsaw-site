// New Year's Eve 2026/27 promo banner on the home page.
// Shows once per browser session, after the language choice, until 1 January 2027 05:00 (Warsaw).
// Preview at any time with ?promo=ny
(function () {
  "use strict";

  const promo = document.querySelector("[data-ny-promo]");
  if (!promo) return;

  const ENDS_AT = Date.parse("2027-01-01T05:00:00+01:00");
  const SEEN_KEY = "angels-ny-2027-seen";
  const EVENT_DATE = "2026-12-31";
  const root = document.documentElement;
  const dialog = promo.querySelector(".ny-promo__dialog");
  const list = promo.querySelector("[data-ny-list]");
  const bookButton = promo.querySelector("[data-ny-book]");
  const forced = new URLSearchParams(location.search).get("promo") === "ny";
  let returnFocus = null;

  const copy = {
    ru: {
      eyebrow: "Новогодняя ночь · 31.12",
      title: "Тот самый Новый\u00a0год",
      accent: "по\u2011новому",
      tagline: "Снаружи — дорого, внутри — по\u2011родному.",
      lead: "Красный бархат, золото и шоу — и тот самый стол из детства. Резать оливье не нужно, и никто не отругает, если съешь его раньше времени.",
      per: "с человека",
      terms: "+ 10% сервис · бронь по предоплате",
      included: "Всё это уже входит",
      items: [
        "Moët & Chandon — бутылка на стол",
        "Новогоднее застолье: оливье, шуба, мимоза, холодец, канапе с икрой и лососем",
        "Шоу-программа: живой вокал, шоу двойников, флешмоб от нашей команды",
        "Встречаем Новый год дважды: в 23:00 по Киеву и в 00:00 по Варшаве",
        "Фото и видео вашей ночи",
        "Лотерея подарков",
      ],
      giftTitle: "Оливье после",
      giftText: "Подарок на 1 января: оливье с собой, мандарины, Боржоми и шот от похмелья.",
      cta: "Забронировать стол",
      note: "Начало в 21:00 · Вход после 00:00 — 200 zł",
      close: "Закрыть",
      bookingNote: "Новый год 31.12",
    },
    pl: {
      eyebrow: "Sylwester · 31.12",
      title: "Ten Sylwester z\u00a0dzieciństwa",
      accent: "po nowemu",
      tagline: "Z zewnątrz luksusowo, w środku jak w domu.",
      lead: "Czerwony aksamit, złoto i show, a na stole smaki z dzieciństwa. Nie musisz kroić sałatki i nikt nie skarci Cię, jeśli zjesz ją przed północą.",
      per: "od osoby",
      terms: "+ 10% serwisu · rezerwacja z przedpłatą",
      included: "W cenie",
      items: [
        "Moët & Chandon — butelka na stolik",
        "Noworoczny stół: sałatka Olivier, śledź w futerku, sałatka Mimoza, galareta mięsna, kanapki z kawiorem i łososiem",
        "Show: wokal na żywo, sobowtóry gwiazd, flash mob naszego zespołu",
        "Nowy Rok witamy dwa razy: o 23:00 czasu kijowskiego i o 00:00 w Warszawie",
        "Zdjęcia i wideo z Twojej nocy",
        "Loteria z nagrodami",
      ],
      giftTitle: "Olivier na 1 stycznia",
      giftText: "Prezent na Nowy Rok: sałatka Olivier na wynos, mandarynki, Borjomi i shot na kaca.",
      cta: "Zarezerwuj stolik",
      note: "Start o 21:00 · Wejście po 00:00 — 200 zł",
      close: "Zamknij",
      bookingNote: "Sylwester 31.12",
    },
    en: {
      eyebrow: "New Year's Eve · 31.12",
      title: "The New Year you remember,",
      accent: "made new",
      tagline: "Luxurious outside, homely within.",
      lead: "Red velvet, gold and a show, plus the festive table from your childhood. No chopping Olivier salad, and no one will scold you for eating it before midnight.",
      per: "per person",
      terms: "+ 10% service · prepayment required",
      included: "Included",
      items: [
        "Moët & Chandon — a bottle per table",
        "New Year's feast: Olivier salad, herring under a fur coat, Mimosa salad, meat aspic, canapés with caviar and salmon",
        "Show: live vocals, celebrity look-alikes, a flash mob by our team",
        "We ring in the New Year twice: at 23:00 Kyiv time and at 00:00 in Warsaw",
        "Photos and video of your night",
        "Prize lottery",
      ],
      giftTitle: "Olivier for the morning after",
      giftText: "A gift for 1 January: Olivier salad to take home, tangerines, Borjomi and a hangover shot.",
      cta: "Book a table",
      note: "Starts at 21:00 · Entry after 00:00 — 200 zł",
      close: "Close",
      bookingNote: "New Year's Eve 31.12",
    },
    uk: {
      eyebrow: "Новорічна ніч · 31.12",
      title: "Той самий Новий\u00a0рік",
      accent: "по\u2011новому",
      tagline: "Зовні — розкішно, всередині — по\u2011рідному.",
      lead: "Червоний оксамит, золото й шоу — і той самий стіл із дитинства. Різати олів’є не треба, і ніхто не насварить, якщо з’їси його раніше часу.",
      per: "з особи",
      terms: "+ 10% сервіс · бронювання за передоплатою",
      included: "Усе це вже входить",
      items: [
        "Moët & Chandon — пляшка на стіл",
        "Новорічне застілля: олів’є, оселедець під шубою, мімоза, холодець, канапе з ікрою та лососем",
        "Шоу-програма: живий вокал, шоу двійників, флешмоб від нашої команди",
        "Зустрічаємо Новий рік двічі: о 23:00 за Києвом і о 00:00 за Варшавою",
        "Фото та відео вашої ночі",
        "Лотерея подарунків",
      ],
      giftTitle: "Олів’є після",
      giftText: "Подарунок на 1 січня: олів’є з собою, мандарини, Боржомі та шот від похмілля.",
      cta: "Забронювати столик",
      note: "Початок о 21:00 · Вхід після 00:00 — 200 zł",
      close: "Закрити",
      bookingNote: "Новий рік 31.12",
    },
  };

  const language = () => {
    const lang = window.ANGELS_I18N?.lang || root.lang;
    return copy[lang] ? lang : "ru";
  };

  function render() {
    const lang = language();
    const text = copy[lang];
    promo.setAttribute("lang", lang);
    promo.querySelectorAll("[data-ny]").forEach((node) => {
      node.textContent = text[node.dataset.ny] || "";
    });
    promo.querySelectorAll("[data-ny-attr]").forEach((node) => {
      const [attribute, key] = node.dataset.nyAttr.split(":");
      node.setAttribute(attribute, text[key]);
    });
    list.replaceChildren(...text.items.map((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      return li;
    }));
  }

  function remember() {
    try { sessionStorage.setItem(SEEN_KEY, "1"); } catch (error) {}
  }

  function alreadySeen() {
    try { return sessionStorage.getItem(SEEN_KEY) === "1"; } catch (error) { return false; }
  }

  function open() {
    if (promo.classList.contains("is-open")) return;
    if (document.body.classList.contains("is-booking-open") || location.hash === "#booking") return;
    render();
    returnFocus = document.activeElement;
    promo.hidden = false;
    root.classList.add("ny-promo-open");
    remember();
    window.requestAnimationFrame(() => {
      promo.classList.add("is-open");
      dialog.focus({ preventScroll: true });
    });
  }

  function close({ restoreFocus = true } = {}) {
    if (!promo.classList.contains("is-open")) return;
    promo.classList.remove("is-open");
    root.classList.remove("ny-promo-open");
    window.setTimeout(() => { promo.hidden = true; }, 420);
    if (restoreFocus && returnFocus instanceof HTMLElement) returnFocus.focus({ preventScroll: true });
  }

  function prefillBooking() {
    const form = document.querySelector(".booking-form");
    if (!form) return;
    const { date, note } = form.elements;
    if (date) date.value = EVENT_DATE;
    if (note && !note.value.trim()) note.value = copy[language()].bookingNote;
  }

  promo.querySelectorAll("[data-ny-close]").forEach((button) => {
    button.addEventListener("click", () => close());
  });

  // booking.js opens the booking form for every link to #booking.
  bookButton.addEventListener("click", () => {
    prefillBooking();
    close({ restoreFocus: false });
  });

  document.addEventListener("keydown", (event) => {
    if (!promo.classList.contains("is-open")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...dialog.querySelectorAll("button, a[href]")].filter((node) => node.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  window.addEventListener("angels:languagechange", render);
  render();

  const shouldShow = forced || (Date.now() < ENDS_AT && !alreadySeen());
  if (!shouldShow) return;

  // Wait for the first-visit language choice, then show the banner.
  if (root.classList.contains("language-gate-open")) {
    const watcher = new MutationObserver(() => {
      if (root.classList.contains("language-gate-open")) return;
      watcher.disconnect();
      window.setTimeout(open, 700);
    });
    watcher.observe(root, { attributes: true, attributeFilter: ["class"] });
  } else {
    window.setTimeout(open, 1200);
  }
})();
