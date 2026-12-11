<?php
require __DIR__ . '/common.php';
angels_headers();
// Public wake-up only: accepts no lead data, exposes no contacts, cannot resend Telegram.
// A global lock and one-minute interval bound work even when called by third parties.
if ($_SERVER['REQUEST_METHOD'] !== 'POST') angels_json(['ok'=>false],405);
try { angels_drain(); angels_json(['ok'=>true]); } catch (Throwable $e) { angels_json(['ok'=>false],503); }
