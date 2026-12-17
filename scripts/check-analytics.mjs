import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const source = readFileSync(new URL("dist/analytics.js", root), "utf8");
const bookingSource = readFileSync(new URL("dist/booking.js", root), "utf8");
const confirmationSource = readFileSync(new URL("dist/booking-confirmation.js", root), "utf8");
const pixelSource = readFileSync(new URL("dist/index.html", root), "utf8")
  .match(/<script id="angels-meta-pixel-code">([\s\S]*?)<\/script>/)?.[1];
assert.ok(pixelSource, "The Pixel bootstrap must be present in the HTML source");

class Element {
  constructor() { this.listeners = {}; this.dataset = {}; this.hidden = false; this.checked = false; this.isConnected = true; this.nodes = new Map(); }
  addEventListener(name, callback) { (this.listeners[name] ||= []).push(callback); }
  dispatch(name, event = {}) { for (const callback of this.listeners[name] || []) callback(event); }
  querySelector(selector) { if (!this.nodes.has(selector)) this.nodes.set(selector, new Element()); return this.nodes.get(selector); }
  querySelectorAll() { return []; }
  setAttribute() {}
  focus() {}
  append(node) { (this.children ||= []).push(node); }
}

function environment({ saved, url = "https://angelskaraoke.pl/menu.html?lang=en", startAnalytics = true, existingFbq = false, sdkReady = false, sdkRequested = false, session = new Map(), storageBlocked = false } = {}) {
  const location = new URL(url);
  let reloads = 0;
  location.reload = () => reloads++;
  const redirects = [], replacements = [];
  location.assign = (url) => redirects.push(url);
  location.replace = (url) => replacements.push(url);
  const storage = new Map(saved ? [["angels-consent-v1", JSON.stringify(saved)]] : []);
  const head = new Element(), body = new Element(), footer = new Element(), form = new Element(), opener = new Element();
  const globalEvents = new Element();
  const document = {
    readyState: "complete", head, body, referrer: "https://example.com/?email=private@example.com",
    cookie: "", documentElement: { lang: "en" }, activeElement: new Element(),
    createElement: () => new Element(), getElementById: (id) => head.children?.find((n) => n.id === id),
    getElementsByTagName: () => [...(head.children || []), { parentNode: { insertBefore: (node) => head.append(node) } }],
    querySelector: (selector) => selector === ".booking-form" ? form : footer,
    querySelectorAll: () => [opener],
  };
  const context = vm.createContext({
    document, location, URL, Date, Set, Object,
    localStorage: { getItem: (key) => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
    sessionStorage: {
      getItem: (key) => { if (storageBlocked) throw new Error("Storage unavailable"); return session.get(key) || null; },
      setItem: (key, value) => { if (storageBlocked) throw new Error("Storage unavailable"); session.set(key, value); },
      removeItem: (key) => session.delete(key),
    },
  });
  context.window = context;
  context.ANGELS_I18N = { lang: "en" };
  context.addEventListener = globalEvents.addEventListener.bind(globalEvents);
  if (existingFbq) {
    // Reproduce an early helper wrapper around an otherwise unloaded queue.
    const queue = [];
    context.fbq = function () { queue.push(arguments); };
    context.fbq.queue = queue;
    context.fbq.loaded = true;
    context.fbq.version = "2.0";
    context.fbq.__phpro_patched = true;
    if (sdkReady) context.fbq.callMethod = function () {};
    context._fbq = context.fbq;
    context.existingFbq = context.fbq;
  }
  if (sdkRequested) head.append({ src: "https://connect.facebook.net/pl_PL/fbevents.js" });
  vm.runInContext(confirmationSource, context);
  vm.runInContext(pixelSource, context);
  if (startAnalytics) vm.runInContext(source, context);
  const panel = body.children?.[0];
  const choose = (action) => panel.dispatch("click", { target: { closest: () => ({ dataset: { consentAction: action } }) } });
  const googleEvents = () => Array.from(context.dataLayer || []).filter((item) => item.event?.startsWith("angels_"));
  const metaEvents = () => Array.from(context.fbq?.queue || []).filter((item) => ["track", "trackCustom"].includes(item[0]));
  const start = () => form.dispatch("focusin", { target: { matches: () => true } });
  return { context, document, panel, head, form, opener, globalEvents, choose, googleEvents, metaEvents, start, storage, session, redirects, replacements, get reloads() { return reloads; } };
}

const choice = (analytics, marketing) => ({ version: 1, analytics, marketing, savedAt: Date.now() });
let checks = 0;
function check(fn) { fn(); checks++; }

check(() => {
  const e = environment({ existingFbq: true, startAnalytics: false, url: "https://angelskaraoke.pl/?lang=uk#booking" });
  assert.equal(e.context.fbq, e.context.existingFbq, "Keep the existing helper wrapper and queue intact");
  assert.equal(e.context._fbq, e.context.fbq);
  assert.equal(e.head.children.filter((node) => node.src === "https://connect.facebook.net/en_US/fbevents.js").length, 1,
    "An existing fbq queue without callMethod must not prevent the SDK request");
  assert.deepEqual(e.metaEvents().map((call) => call[1]), ["PageView"]);
  vm.runInContext(source, e.context);
  vm.runInContext(pixelSource, e.context);
  e.context.ANGELS_ANALYTICS.bookingSuccess();
  assert.deepEqual(e.metaEvents().map((call) => call[1]), ["PageView"], "Legacy form callback must no longer emit Lead");
  assert.equal(e.head.children.filter((node) => node.id === "angels-meta-pixel").length, 1);
  assert.equal(Array.from(e.context.fbq.queue).filter((call) => call[0] === "init").length, 1);
});

for (const options of [{ sdkReady: true }, { sdkRequested: true }]) check(() => {
  const e = environment({ existingFbq: true, startAnalytics: false, ...options });
  assert.equal(e.head.children?.filter((node) => node.id === "angels-meta-pixel").length || 0, 0,
    "Do not request a second SDK if it is already running or loading");
  assert.equal(e.context.fbq, e.context.existingFbq);
});

check(() => {
  const e = environment();
  assert.equal(e.head.children?.length || 0, 2);
  assert.equal(e.head.children[0].id, "angels-meta-pixel");
  assert.equal(e.googleEvents().length, 2);
  assert.equal(e.metaEvents().length, 2);
  assert.equal(e.context.dataLayer[0][0], "consent");
  for (const key of ["analytics_storage", "ad_storage", "ad_user_data", "ad_personalization"]) assert.equal(e.context.dataLayer[0][2][key], "denied");
  e.choose("reject"); e.start(); e.context.ANGELS_ANALYTICS.bookingSuccess();
  assert.equal(e.googleEvents().length, 3); assert.equal(e.metaEvents().length, 3);
});

check(() => {
  const e = environment({ startAnalytics: false, url: "https://angelskaraoke.pl/?lang=uk#booking" });
  assert.equal(e.head.children.length, 1, "Meta must load directly from head before analytics.js");
  assert.equal(e.head.children[0].src, "https://connect.facebook.net/en_US/fbevents.js");
  assert.deepEqual(e.metaEvents().map((call) => call[1]), ["PageView"]);
  assert.equal(e.metaEvents()[0][2].language, "uk");
  assert.equal(e.metaEvents()[0][2].page_type, "home");
  vm.runInContext(source, e.context);
  vm.runInContext(pixelSource, e.context);
  assert.deepEqual(e.metaEvents().map((call) => call[1]), ["PageView"], "Controller and duplicate bootstrap must not add a second PageView");
  assert.equal(e.head.children.filter((n) => n.id === "angels-meta-pixel").length, 1);
  assert.equal(Array.from(e.context.fbq.queue).filter((call) => call[0] === "init").length, 1);
});

for (const analytics of [false, true]) for (const marketing of [false, true]) check(() => {
  const e = environment({ saved: choice(analytics, marketing) });
  assert.equal(e.head.children?.some((n) => n.id === "angels-gtm") || false, true);
  assert.equal(e.head.children?.some((n) => n.id === "angels-meta-pixel") || false, true);
  e.opener.dispatch("click"); e.start(); e.start(); e.start();
  e.context.ANGELS_ANALYTICS.bookingSuccess();
  const g = e.googleEvents().map((event) => event.event);
  const m = e.metaEvents().map((event) => event[1]);
  assert.deepEqual(g, ["angels_page_view", "angels_view_menu", "angels_booking_click", "angels_form_start"]);
  assert.deepEqual(m, ["PageView", "ViewMenu", "BookingClick", "FormStart"]);
  const payload = JSON.stringify(e.googleEvents()) + JSON.stringify(e.metaEvents().map((event) => event[2]));
  assert.ok(!payload.includes("private@example.com"));
  for (const command of e.context.fbq?.queue || []) assert.notEqual(command[0], "userData");
});

check(() => {
  const e = environment();
  e.context.ANGELS_ANALYTICS.bookingSuccess();
  e.choose("accept"); e.choose("accept");
  assert.deepEqual(e.googleEvents().map((x) => x.event), ["angels_page_view", "angels_view_menu"]);
  assert.deepEqual(e.metaEvents().map((x) => x[1]), ["PageView", "ViewMenu"]);
  assert.equal(Array.from(e.context.fbq.queue).filter((call) => call[0] === "init").length, 1);
  assert.equal(e.head.children.filter((node) => node.id === "angels-meta-pixel").length, 1);
});

check(() => {
  const e = environment({ saved: choice(true, true), url: "https://angelskaraoke.pl/?lang=pl&email=private@example.com" });
  assert.equal(e.context.fbq, undefined);
  assert.equal(e.googleEvents()[0].page_location, "https://angelskaraoke.pl/?lang=pl");
  assert.equal(e.googleEvents()[0].page_referrer, "https://example.com");
});

check(() => {
  const e = environment({ saved: choice(true, true), url: "https://angelskaraoke.pl/menu.html?lang=pl&utm_source=instagram&utm_campaign=evening&fbclid=abcdefghijklmno#bar" });
  assert.equal(e.metaEvents().length, 2);
});

for (const query of ["v=1", "v=latest", "gtm_debug=x", "lang=uk&utm_campaign=Winter+Warsaw"]) check(() => {
  const e = environment({ url: `https://angelskaraoke.pl/menu.html?${query}#booking` });
  assert.equal(e.head.children.filter((node) => node.id === "angels-meta-pixel").length, 1);
  assert.deepEqual(e.metaEvents().map((event) => event[1]), ["PageView", "ViewMenu"]);
});

check(() => {
  const e = environment({ saved: choice(false, true) });
  const calls = Array.from(e.context.fbq.queue);
  const initIndex = calls.findIndex((call) => call[0] === "init");
  const estOptOutIndex = calls.findIndex((call) => call[0] === "optOut" && call[1] === "1583813716406623" && call[2] === "ESTRuleEngine");
  assert.ok(estOptOutIndex >= 0 && estOptOutIndex < initIndex, "Disable Meta's automatic click-rule engine before init");
  assert.ok(!calls.slice(0, initIndex).some((call) => call[0] === "consent" && call[1] === "revoke"), "Do not suspend init behind a revoked consent command");
  e.choose("reject");
  assert.equal(e.context.fbq.queue.length, calls.length, "Google controls must not change Meta's queue or resend PageView");
  assert.equal(e.reloads, 0);
});

check(() => {
  const e = environment({ saved: choice(true, true) });
  e.choose("reject");
  assert.equal(e.reloads, 1);
  e.start(); e.context.ANGELS_ANALYTICS.bookingSuccess();
  assert.equal(e.googleEvents().length, 3); assert.equal(e.metaEvents().length, 3);
  const saved = JSON.parse(e.storage.get("angels-consent-v1"));
  assert.equal(saved.analytics, false); assert.equal(saved.marketing, false);
  assert.ok(!Array.from(e.context.fbq.queue).some((call) => call[0] === "consent" && call[1] === "revoke"));
});

check(() => {
  const expired = choice(true, true); expired.savedAt -= 181 * 86400000;
  const e = environment({ saved: expired });
  assert.equal(e.head.children?.length || 0, 2); assert.equal(e.panel.hidden, false);
});

check(() => {
  const e = environment({ saved: choice(true, true) });
  assert.equal(e.context.ANGELS_ANALYTICS.googleReady, true);
  assert.equal(e.head.children.filter((n) => n.id === "angels-gtm").length, 1);
  assert.equal(e.head.children.find((n) => n.id === "angels-gtm").src, "https://www.googletagmanager.com/gtm.js?id=GTM-5Z32PTTB");
  assert.equal(typeof e.context.gtag, "function");
  assert.equal(Object.prototype.toString.call(e.context.dataLayer[0]), "[object Arguments]");
  const settings = e.context.dataLayer.find((item) => item[0] === "set" && item[1]?.page_location);
  assert.equal(settings[1].page_location, "https://angelskaraoke.pl/menu.html?lang=en");
  assert.equal(e.metaEvents().length, 2);
});

check(() => {
  const e = environment({ saved: choice(true, true) });
  const states = [];
  e.context.ANGELS_ANALYTICS.onConsentChange((state) => states.push(state));
  e.choose("reject");
  assert.equal(states[0].analytics_storage, "denied");
  e.globalEvents.dispatch("storage", { key: "angels-consent-v1" });
  assert.equal(e.reloads, 2);
});

check(() => {
  const e = environment({ saved: choice(true, false) });
  const defaults = [], updates = [];
  let completed = false;
  const sandbox = {
    require(name) {
      if (name === "setDefaultConsentState") return (state) => defaults.push(state);
      if (name === "updateConsentState") return (state) => updates.push(state);
      if (name === "callInWindow") return (path, ...args) => e.context.ANGELS_ANALYTICS[path.split(".")[1]](...args);
      throw new Error(`Unexpected GTM sandbox API: ${name}`);
    },
    data: { gtmOnSuccess() { completed = true; } },
  };
  vm.runInNewContext(readFileSync(new URL("analytics/gtm-consent-template.js", root), "utf8"), sandbox);
  assert.equal(completed, true);
  assert.equal(defaults[0].analytics_storage, "denied");
  assert.equal(updates[0].analytics_storage, "granted");
  assert.equal(updates[0].ad_storage, "denied");
  e.choose("reject");
  assert.equal(updates[1].analytics_storage, "denied");
});

check(() => {
  assert.ok(bookingSource.indexOf('if (!response.ok || result.ok !== true)') < bookingSource.indexOf('ANGELS_BOOKING_CONFIRMATION?.redirect(bookingLanguage(), result.meta_event_id)'));
  assert.ok(!bookingSource.includes('bookingSuccess()'), "The form must not send a second Lead");
  assert.ok(bookingSource.includes('if (bookingSubmit.disabled) return;'));
  assert.ok(bookingSource.includes('if (!String(payload.website || "").trim())'));
  for (const page of ["index.html", "menu.html", "new-year.html", "thank-you.html"]) {
    const html = readFileSync(new URL(`dist/${page}`, root), "utf8");
    assert.equal([...html.matchAll(/src="analytics\.js(?:\?[^\"]*)?"/g)].length, 1);
    assert.equal([...html.matchAll(/href="consent\.css(?:\?[^\"]*)?"/g)].length, 1);
    assert.ok(html.indexOf(page === "thank-you.html" ? 'src="thank-you.js' : 'src="i18n.js') < html.indexOf('src="analytics.js'), "Language must be initialized before tracking");
    assert.ok(html.indexOf('src="booking-confirmation.js') < html.indexOf('src="analytics.js'), "Receipt must be available before tracking");
    if (page !== "thank-you.html") assert.ok(html.indexOf('src="analytics.js') < html.indexOf('src="booking.js'), "Analytics must be available to the booking handler");
    assert.ok(!html.includes("facebook.com/tr?"));
    const inline = html.match(/<script id="angels-meta-pixel-code">([\s\S]*?)<\/script>/)?.[1];
    assert.equal(inline, pixelSource, "Both pages must use the same inline Pixel bootstrap");
    assert.ok(inline.includes('"1583813716406623"'));
    assert.equal([...inline.matchAll(/fbq\("init"/g)].length, 1, "Initialize the Pixel in one place only");
    assert.ok(!inline.includes("ANGELS_META_PIXEL"), "Do not restore the deferred custom Pixel loader");
    assert.equal([...inline.matchAll(/fbq\("track", "PageView"/g)].length, 1, "Send the one PageView directly in the head bootstrap");
    assert.ok(html.indexOf('id="angels-meta-pixel-code"') < html.indexOf("</head>"));
  }
  assert.ok(!source.includes('fbq("init"'), "Do not duplicate the inline init in analytics.js");
});

check(() => {
  const formPage = environment({ url: "https://angelskaraoke.pl/menu.html?lang=uk#booking" });
  assert.equal(formPage.context.ANGELS_BOOKING_CONFIRMATION.redirect("uk"), true);
  assert.deepEqual(formPage.redirects, ["https://angelskaraoke.pl/thank-you.html?lang=uk"]);
  assert.equal(formPage.metaEvents().filter(call => call[1] === "Lead").length, 0);
  const e = environment({ url: formPage.redirects[0], session: formPage.session });
  assert.deepEqual(e.metaEvents().map(call => call[1]), ["PageView", "Lead"]);
  assert.deepEqual(e.googleEvents().map(call => call.event), ["angels_page_view", "angels_generate_lead"]);
  assert.equal(e.metaEvents()[1][2].page_type, "thank_you");
  assert.equal(e.googleEvents()[1].form_location, "menu");
  assert.equal(e.metaEvents()[1][3].eventID, e.context.ANGELS_BOOKING_CONFIRMATION.receipt.id);
  e.choose("accept"); e.choose("reject");
  assert.equal(e.metaEvents().filter(call => call[1] === "Lead").length, 1);
  const refreshed = environment({ url: formPage.redirects[0], session: e.session });
  assert.equal(refreshed.metaEvents().length, 0);
  assert.equal(refreshed.googleEvents().length, 0);
  assert.deepEqual(refreshed.replacements, ["https://angelskaraoke.pl/index.html?lang=uk"]);
});

for (const createdAt of [Date.now() - 11 * 60 * 1000, Date.now() + 60_000]) check(() => {
  const session = new Map([["angels-booking-confirmation-v1", JSON.stringify({ id: "confirmation_expired", source: "home", createdAt })]]);
  const e = environment({ url: "https://angelskaraoke.pl/thank-you.html?lang=pl", session });
  assert.equal(e.metaEvents().length, 0); assert.equal(e.googleEvents().length, 0);
  assert.equal(e.replacements.length, 1);
});

check(() => {
  const e = environment({ storageBlocked: true });
  assert.equal(e.context.ANGELS_BOOKING_CONFIRMATION.redirect("en"), false, "Blocked storage must not throw or report a fake conversion");
  assert.equal(e.redirects.length, 0);
  assert.equal(e.metaEvents().some(call => call[1] === "Lead"), false);
});

check(() => {
  const e = environment();
  const eventId = "booking_11111111-1111-4111-8111-111111111111";
  e.context.ANGELS_BOOKING_CONFIRMATION.redirect("en", eventId);
  const thanks = environment({ url: e.redirects[0], session: e.session });
  assert.equal(thanks.metaEvents().find(call => call[1] === "Lead")[3].eventID, eventId,
    "The thank-you Pixel must use the server Lead ID to deduplicate the booking");
});

console.log(`Analytics check passed: ${checks} consent, event, privacy and integration scenarios. No network or real bookings.`);
