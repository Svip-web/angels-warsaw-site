// New Year's Eve 2026/27 page (new-year.html): fills the offer in the chosen language
// and prefills the booking form with 31.12.
(function () {
  "use strict";

  const page = document.querySelector("[data-ny-page]");
  if (!page) return;

  const EVENT_DATE = "2026-12-31";
  const root = document.documentElement;

  const copy = {
    ru: {
      pageTitle: "Новый год 2027 — Angel's Варшава",
      eyebrow: "Новогодняя ночь · 31.12",
      title: "Тот самый Новый\u00a0год",
      accent: "по\u2011новому",
      tagline: "Снаружи — дорого, внутри — по\u2011родному.",
      per: "с человека",
      terms: "+ 10% сервис · бронь по предоплате",
      included: "Всё это уже входит",
      items: [
        "Moët & Chandon — бутылка на стол",
        "Новогоднее застолье: оливье, шуба, мимоза, холодец, печёночный паштет, канапе со шпротами, с икрой и с лососем",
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
      pageTitle: "Sylwester 2026/27 — Angel's Warszawa",
      eyebrow: "Sylwester · 31.12",
      title: "Ten Sylwester z\u00a0dzieciństwa",
      accent: "po nowemu",
      tagline: "Z zewnątrz luksusowo, w środku jak w domu.",
      per: "od osoby",
      terms: "+ 10% serwisu · rezerwacja z przedpłatą",
      included: "W cenie",
      items: [
        "Moët & Chandon — butelka na stolik",
        "Noworoczny stół: sałatka Olivier, śledź w futerku, sałatka Mimoza, galareta mięsna, pasztet z wątróbki, kanapki ze szprotkami, z kawiorem i z łososiem",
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
      pageTitle: "New Year's Eve 2026/27 — Angel's Warsaw",
      eyebrow: "New Year's Eve · 31.12",
      title: "The New Year you remember,",
      accent: "made new",
      tagline: "Luxurious outside, homely within.",
      per: "per person",
      terms: "+ 10% service · prepayment required",
      included: "Included",
      items: [
        "Moët & Chandon — a bottle per table",
        "New Year's feast: Olivier salad, herring under a fur coat, Mimosa salad, meat aspic, liver pâté, canapés with sprats, caviar and salmon",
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
      pageTitle: "Новий рік 2027 — Angel's Варшава",
      eyebrow: "Новорічна ніч · 31.12",
      title: "Той самий Новий\u00a0рік",
      accent: "по\u2011новому",
      tagline: "Зовні — розкішно, всередині — по\u2011рідному.",
      per: "з особи",
      terms: "+ 10% сервіс · бронювання за передоплатою",
      included: "Усе це вже входить",
      items: [
        "Moët & Chandon — пляшка на стіл",
        "Новорічне застілля: олів’є, оселедець під шубою, мімоза, холодець, печінковий паштет, канапе зі шпротами, з ікрою та з лососем",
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
    page.setAttribute("lang", lang);
    document.title = text.pageTitle;
    page.querySelectorAll("[data-ny]").forEach((node) => {
      node.textContent = text[node.dataset.ny] || "";
    });
    page.querySelectorAll("[data-ny-list]").forEach((list) => {
      list.replaceChildren(...text.items.map((item) => {
        const li = document.createElement("li");
        li.textContent = item;
        return li;
      }));
    });
  }

  function prefillBooking() {
    const form = document.querySelector(".booking-form");
    if (!form) return;
    const { date, note } = form.elements;
    if (date) date.value = EVENT_DATE;
    if (note && !note.value.trim()) note.value = copy[language()].bookingNote;
  }

  // booking.js opens the booking form for every link to #booking.
  document.querySelectorAll('a[href="#booking"]').forEach((link) => {
    link.addEventListener("click", prefillBooking);
  });
  window.addEventListener("hashchange", () => {
    if (location.hash === "#booking") prefillBooking();
  });

  window.addEventListener("angels:languagechange", render);
  render();
  if (location.hash === "#booking") prefillBooking();
})();
