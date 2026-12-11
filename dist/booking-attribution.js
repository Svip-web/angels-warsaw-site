(() => {
  'use strict';
  const key = 'angels_booking_attribution_v1';
  const maxAge = 30 * 60 * 1000;
  const fields = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'campaign_name', 'campaign_id', 'adset_name', 'adset_id', 'ad_name', 'ad_id', 'placement', 'site_source_name'];
  const clean = value => typeof value === 'string' && !/[^\s@]+@[^\s@]+\.[^\s@]+/.test(value)
    ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 300) : '';
  const utmName = name => /^utm_[a-z0-9_.-]{1,80}$/i.test(name);
  function allUtm(entries) {
    const result = Object.create(null);
    for (const [name, raw] of entries) {
      if (!utmName(name)) continue;
      for (const item of Array.isArray(raw) ? raw : [raw]) {
        if (typeof item !== 'string') continue;
        const value = item.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 2048);
        const candidate = { ...result, [name]: [...(result[name] || []), value] };
        // Bound request size, without restricting UTM names to a fixed list.
        if (encodeURIComponent(JSON.stringify(candidate)).length > 12000) break;
        result[name] = candidate[name];
      }
    }
    return result;
  }
  const sourceName = value => ({ ig: 'instagram', instagram: 'instagram', fb: 'facebook', facebook: 'facebook', an: 'meta_audience_network', msg: 'messenger', google: 'google', bing: 'bing' }[value.toLowerCase()] || value.toLowerCase());
  function context() {
    const current = new URL(location.href);
    const result = {};
    for (const field of fields) { const value = clean(current.searchParams.get(field)); if (value) result[field] = value; }
    result.utm_all = allUtm(current.searchParams.entries());
    for (const [name, values] of Object.entries(result.utm_all)) {
      if (fields.includes(name.toLowerCase()) && !result[name.toLowerCase()]) result[name.toLowerCase()] = clean(values[0]);
    }
    let referrer = '';
    try { const ref = new URL(document.referrer); if (/^https?:$/.test(ref.protocol) && ref.origin !== current.origin) referrer = ref.origin; } catch { /* Direct visit. */ }
    const tagged = Object.keys(result.utm_all).length > 0 || fields.some(field => result[field]);
    // A first-party session retains the entry tags when menu links remove the query string.
    if (!tagged && !current.searchParams.has('gclid') && !current.searchParams.has('fbclid') && !referrer) {
      try {
        const stored = JSON.parse(sessionStorage.getItem(key));
        if (stored && Number.isFinite(stored.captured_at) && stored.captured_at <= Date.now() && Date.now() - stored.captured_at < maxAge) return stored;
      } catch { /* Forms must work when browser storage is unavailable. */ }
    }
    result.landing_page = `${current.origin}${current.pathname}`;
    result.referrer = referrer;
    result.captured_at = Date.now();
    result.source = sourceName(result.utm_source || result.site_source_name || '');
    const medium = (result.utm_medium || '').toLowerCase();
    if (!result.source) {
      if (current.searchParams.has('gclid')) result.source = 'google';
      else if (current.searchParams.has('fbclid')) result.source = 'meta';
      else if (referrer) {
        const host = new URL(referrer).hostname.replace(/^www\./, '');
        result.source = /(^|\.)instagram\.com$/.test(host) ? 'instagram' : /(^|\.)facebook\.com$/.test(host) ? 'facebook' : /(^|\.)google\.[a-z.]+$/.test(host) ? 'google' : host;
      } else result.source = tagged ? '(unknown)' : '(direct)';
    }
    if (medium) result.channel = /^(paid_social|paidsocial|social_paid)$/.test(medium) ? 'paid_social'
      : /^(cpc|ppc|paid_search|paidsearch)$/.test(medium) ? (['facebook','instagram','meta','messenger','meta_audience_network'].includes(result.source) ? 'paid_social' : 'paid_search')
      : /^(social|social_media|social-network)$/.test(medium) ? 'social' : medium;
    else if (current.searchParams.has('gclid')) result.channel = 'paid_search';
    else if (['facebook','instagram','meta','messenger','meta_audience_network'].includes(result.source)) result.channel = 'social_unspecified';
    else if (referrer && ['google','bing'].includes(result.source)) result.channel = 'organic';
    else result.channel = referrer ? 'referral' : result.source === '(direct)' ? 'direct' : 'unknown';
    try { sessionStorage.setItem(key, JSON.stringify(result)); } catch { /* In-memory fallback below. */ }
    return result;
  }
  let entry;
  try { entry = context(); } catch { entry = { source: '(unknown)', channel: 'unknown' }; }
  window.ANGELS_BOOKING_ATTRIBUTION = Object.freeze({
    get() {
      const result = {};
      for (const field of [...fields, 'source', 'channel', 'landing_page', 'referrer']) {
        const value = clean(entry[field]); if (value) result[field] = value;
      }
      result.utm_all = allUtm(Object.entries(entry.utm_all || entry));
      return result;
    },
  });
})();
