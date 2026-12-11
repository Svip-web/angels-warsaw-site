/** Angels booking receiver. Only the home.pl public verification key lives here. */
const ANGELS_SHEET_ID = '1T4A_NTEsCT7QemxgSS2CBBc2vTz9RR_VVT_sKBoiQFo';
const ANGELS_TAB_ID = 1146231629;
const ANGELS_EXTRA_HEADERS = ['Источник', 'Канал', 'Количество гостей', 'Время бронирования', 'Язык', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'campaign_id', 'adset_id', 'ad_name', 'ad_id', 'Страница входа', 'Referrer', 'ID заявки', 'Источник формы'];

function doGet() { return angelsJson_({ ok: true, service: 'angels-sheets' }); }

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > 30000) return angelsJson_({ ok: false, code: 'invalid_request' });
    const envelope = JSON.parse(raw);
    if (!/^[0-9a-f]{512}$/.test(ANGELS_RSA_N)) return angelsJson_({ ok: false, code: 'not_configured' });
    if (typeof envelope.payload !== 'string' || envelope.payload.length > 20000 || !Number.isInteger(envelope.timestamp) || Math.abs(Date.now() / 1000 - envelope.timestamp) > 300) return angelsJson_({ ok: false, code: 'invalid_request' });
    if (!angelsVerify_(envelope.timestamp + '.' + envelope.payload, envelope.signature)) return angelsJson_({ ok: false, code: 'unauthorized' });
    const lead = JSON.parse(envelope.payload);
    if (!/^booking_[0-9a-f-]{36}$/.test(lead.id || '') || !lead.name || !lead.phone || !/^\d{4}-\d{2}-\d{2}$/.test(lead.date || '') || !/^\d{2}:\d{2}$/.test(lead.time || '') || !Number.isFinite(Date.parse(lead.received_at))) return angelsJson_({ ok: false, code: 'invalid_lead' });
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(20000)) return angelsJson_({ ok: false, code: 'busy' });
    try {
      const tab = SpreadsheetApp.openById(ANGELS_SHEET_ID).getSheetById(ANGELS_TAB_ID);
      if (!tab) return angelsJson_({ ok: false, code: 'missing_tab' });
      if (tab.getMaxColumns() < 30 || tab.getRange(1, 29).getDisplayValue() !== 'ID заявки') return angelsJson_({ ok: false, code: 'schema_not_ready' });
      const last = Math.max(tab.getLastRow(), 2);
      if (last >= 3 && tab.getRange(3, 29, last - 2, 1).createTextFinder(lead.id).matchEntireCell(true).findNext()) return angelsJson_({ ok: true, id: lead.id, duplicate: true });
      const row = last + 1;
      if (row > tab.getMaxRows()) tab.insertRowsAfter(tab.getMaxRows(), 100);
      // Preserve the client's dropdowns and appearance. Never copy row-specific values or notes.
      if (row !== 3) {
        tab.getRange(3, 1, 1, 30).copyTo(tab.getRange(row, 1, 1, 30), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
        tab.getRange(3, 1, 1, 30).copyTo(tab.getRange(row, 1, 1, 30), SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
      }
      const a = lead.attribution || {};
      const received = new Date(lead.received_at);
      const localParts = Utilities.formatDate(received, 'Europe/Warsaw', 'yyyy-MM-dd|HH:mm:ss').split('|');
      const dateSerial = angelsDateSerial_(localParts[0]);
      const timeParts = localParts[1].split(':').map(Number);
      const timeSerial = (timeParts[0] * 3600 + timeParts[1] * 60 + timeParts[2]) / 86400;
      const bookingDate = angelsDateSerial_(lead.date);
      const values = [lead.name, lead.phone, a.campaign_name || a.utm_campaign, a.placement, a.adset_name, lead.comment,
        dateSerial, timeSerial, '', '', bookingDate, '', a.source || 'Не определён', a.channel || 'Не определён',
        lead.guests, lead.time, lead.lang, a.utm_source, a.utm_medium, a.utm_campaign, a.utm_content, a.utm_term,
        a.campaign_id, a.adset_id, a.ad_name, a.ad_id, a.landing_page, a.referrer, lead.id, lead.source];
      const cells = values.map(angelsCell_);
      if (tab.getMaxColumns() >= 31 && tab.getRange(1, 31).getDisplayValue() === 'Усі UTM') {
        const all = a.utm_all || Object.fromEntries(Object.entries(a).filter(([name]) => /^utm_/i.test(name)));
        cells.push(Object.keys(all).length ? JSON.stringify(all).slice(0,16000) : '');
      }
      tab.getRange(row, 1, 1, cells.length).setValues([cells]);
      tab.getRange(row, 2).setNumberFormat('@');
      tab.getRange(row, 7).setNumberFormat('dd.MM.yyyy');
      tab.getRange(row, 8).setNumberFormat('HH:mm:ss');
      tab.getRange(row, 11).setNumberFormat('dd.MM.yyyy');
      SpreadsheetApp.flush();
      return angelsJson_({ ok: true, id: lead.id, duplicate: false });
    } finally { lock.releaseLock(); }
  } catch (_) { return angelsJson_({ ok: false, code: 'write_failed' }); }
}

/** Run once during installation; does not copy or transmit existing guest data. */
function verifyConnection() {
  const sheet = SpreadsheetApp.openById(ANGELS_SHEET_ID).getSheetById(ANGELS_TAB_ID);
  if (!sheet) throw new Error('Target tab not found');
  console.log('Verified target tab: ' + sheet.getName());
}

const ANGELS_RSA_N = '9d01ccadce64202c37d00b98fc144a253804ce56321a0ba047f91df7c7a598c20fac720a7706849bd70a4198ed4b663bf7e3085624f1bd8e4dbf94e21337c95fbc3c191612a16746ced43d0a9bf8937fc7dd525f28c1c0019dc5b26e475d61b11f98d0bb25f29de14e9e5112853763472b4840c5de896b4440adf07ada6b5bf1c24cbae168ba141d3594fcaece6e27df5f68403950d1e1f575e2d1c574197acd23806653c9117426ab6dbfe7df61be95a1d0c3b9f8d6cc02e76a3b77146e5e37d172698d8f73e83af21861a1ce2a8f95ce81530c12370186ad537e7d2619e7ca27a3a2f0fa80b8b63b3705cd26e43764f52a61abb5f2c26e08f6c691fd4669cf';
function angelsVerify_(message, signature) {
  try {
    if (typeof signature !== 'string' || !/^[A-Za-z0-9+/]{342}==$/.test(signature)) return false;
    const bytes = Utilities.base64Decode(signature);
    const hex = bytes.map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
    let value = BigInt('0x' + hex), exponent = BigInt(65537), result = BigInt(1), modulus = BigInt('0x' + ANGELS_RSA_N);
    if (value >= modulus) return false;
    while (exponent > BigInt(0)) {
      if (exponent % BigInt(2) === BigInt(1)) result = result * value % modulus;
      value = value * value % modulus; exponent = exponent / BigInt(2);
    }
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, message, Utilities.Charset.UTF_8).map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
    const digestInfo = '3031300d060960864801650304020105000420' + digest;
    const expected = '0001' + 'ff'.repeat(256 - 3 - digestInfo.length / 2) + '00' + digestInfo;
    return result.toString(16).padStart(512, '0') === expected;
  } catch (_) { return false; }
}
function angelsDateSerial_(date) {
  const parts = date.split('-').map(Number);
  return (Date.UTC(parts[0], parts[1] - 1, parts[2]) - Date.UTC(1899, 11, 30)) / 86400000;
}
function angelsCell_(value) {
  if (typeof value === 'number') return value;
  const text = String(value == null ? '' : value).slice(0, 2000);
  return /^[=+\-@\t\r\n]/.test(text) ? "'" + text : text;
}
function angelsJson_(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
