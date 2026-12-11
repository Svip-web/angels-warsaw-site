# Booking delivery

Both forms (`index.html` and `menu.html`) use `dist/booking.js` and POST JSON to
`https://angelskaraoke.pl/api/booking.php` on home.pl. No layout or styling changed.

The PHP handler validates the request and uses the existing Telegram bot to send
to the same group directly from home.pl. Only after Telegram acknowledges delivery
does it create a booking ID and queue Google Sheets and Meta Conversions API.
The same ID is returned to the thank-you page for Meta deduplication. Incomplete
forms and honeypot submissions do not create rows or Meta Lead events. The former
booking API is retained as a rollback option; its bot/settings are unchanged.

Google spreadsheet: `1T4A_NTEsCT7QemxgSS2CBBc2vTz9RR_VVT_sKBoiQFo`,
tab ID `1146231629` (`Лиды с сайта`). The first 12 columns remain compatible with
the client's tracking sheet; the following columns record source/channel, guests,
booking time, language, UTM and campaign/ad IDs, landing page, referrer and booking
ID. Manual status/comment columns are left blank. Dates use Warsaw time.

Attribution is retained in the browser session for 30 minutes when navigating
between pages. Tags must be present on incoming advertising URLs; the site
cannot recover campaign/ad names that were not supplied. A new tagged visit
replaces earlier session attribution. Contact fields are not sent to Meta.

Google Apps Script project:
`1Q2iKjm5_imv8K0ZfDvWNBd8gSXh2l2YDiYtVqgboGdHjcU-Ci4ecH312`.
The public receiver checks an RSA-SHA256 signature, a five-minute timestamp window,
and the unique booking ID. It cannot read or return guest records. Its source
contains only the public verification key. Private keys must never be committed.

`.booking-private/key.php` on the server stores the private signing key. The
directory is protected by `Require all denied`; the key is also wrapped as a
PHP return value rather than a downloadable PEM. Pending rows are stored in the
same protected directory with PHP exit guards. GitHub deployment preserves this
directory and reuses its key. Bot and Meta tokens are stored separately in
`.booking-private/config.php`, provisioned from encrypted GitHub environment
secrets `HOMEPL_TELEGRAM_BOT_TOKEN` and `HOMEPL_META_CAPI_ACCESS_TOKEN`.
Do not delete or rotate the signing key without updating the
Apps Script public key. `api/health.php` exposes only a public key and readiness.

If Google or Meta is unavailable, the booking still succeeds in Telegram and a
durable pending record remains on home.pl. `retry-sheets.yml` wakes the retry endpoint about
every ten minutes (GitHub schedules may be delayed). This endpoint accepts no lead
data, returns no contacts, processes at most three pending records per call and is
globally limited to once a minute. It never resends Telegram. Each downstream
delivery is acknowledged separately. Google and Meta deduplicate by booking ID.
Queue files are removed after both required deliveries have been acknowledged.

Deploy through `deploy-homepl.yml`. The manual `backend_only=true` option installs
the PHP files and private runtime without changing the live frontend. Normal main
publication includes PHP. Never enable a destructive clean-slate FTP upload.

Diagnostic messages contain only booking IDs and delivery status, not contacts,
request bodies or keys. Existing table sharing was not changed by this integration.

UTM update: standard fields remain in R–V, while the full arbitrary utm_* map
(including repeated names) is stored as JSON in AE (Усі UTM). The browser retains
it when navigating to the menu. Telegram now includes a UTM section. Long UTM
sets are abbreviated only in the Telegram preview to fit its message limit; the
full accepted map remains in the sheet. Non-UTM arbitrary query parameters are
not collected. Existing contacts, statuses, and columns are not shifted.
