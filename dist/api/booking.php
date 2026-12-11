<?php
declare(strict_types=1);
require __DIR__ . '/common.php';
angels_headers();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') angels_json(['ok' => true], 204);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') angels_json(['ok' => false], 405);
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (!in_array($origin, ANGELS_ORIGINS, true)) angels_json(['ok' => false], 403);
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 20000) angels_json(['ok' => false], 413);
$raw = file_get_contents('php://input', false, null, 0, 20001);
$p = json_decode($raw ?: '', true);
if (!is_array($p) || strlen($raw ?: '') > 20000) angels_json(['ok' => false], 400);
if (angels_clean($p['website'] ?? '', 200) !== '') angels_json(['ok' => true]);
$lead = [];
foreach (['date'=>20,'time'=>20,'guests'=>8,'name'=>100,'phone'=>60,'comment'=>700,'source'=>100,'lang'=>2] as $key=>$limit) $lead[$key] = angels_clean($p[$key] ?? ($key === 'comment' ? ($p['note'] ?? '') : ''), $limit);
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/D', $lead['date']) || !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D', $lead['time']) || !preg_match('/^[1-9]\d{0,2}$/D', $lead['guests']) || $lead['name'] === '' || strlen(preg_replace('/\D/', '', $lead['phone'])) < 7) angels_json(['ok'=>false], 400);
if (!in_array($lead['lang'], ['uk','ru','pl','en'], true)) $lead['lang'] = 'ru';
$lead['attribution'] = angels_attribution($p['attribution'] ?? []);
try {
    angels_key(); // Fail before Telegram if the private runtime is unavailable.
    $dir = angels_storage();
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    $rate = fopen($dir . '/rate-' . hash('sha256', $ip) . '.php', 'c+');
    if (!$rate || !flock($rate, LOCK_EX)) throw new RuntimeException('rate_storage');
    $previous = (int)stream_get_contents($rate);
    if (time() - $previous < 12) { flock($rate, LOCK_UN); fclose($rate); angels_json(['ok'=>false],429); }
    ftruncate($rate, 0); rewind($rate); fwrite($rate, (string)time()); fflush($rate); flock($rate, LOCK_UN); fclose($rate);
    // Reserve durable storage before sending; ambiguous upstream errors are never automatically resent.
    $reservation = $dir . '/reservation-' . bin2hex(random_bytes(12)) . '.php';
    if (file_put_contents($reservation, '<?php exit; ?>', LOCK_EX) === false) throw new RuntimeException('queue_storage');
    $headers = ['Origin: ' . $origin, 'User-Agent: ' . angels_clean($_SERVER['HTTP_USER_AGENT'] ?? '', 1000), 'CF-Connecting-IP: ' . $ip];
    foreach (['DNT'=>'HTTP_DNT','Sec-GPC'=>'HTTP_SEC_GPC'] as $name=>$key) if (($_SERVER[$key] ?? '') === '1') $headers[] = $name . ': 1';
    $upstream = angels_post(ANGELS_UPSTREAM, $p, $headers, 18);
    $result = $upstream['json'];
    if ($upstream['status'] < 200 || $upstream['status'] >= 300 || ($result['ok'] ?? false) !== true) {
        unlink($reservation);
        angels_json(['ok'=>false], $upstream['status'] === 429 ? 429 : 502);
    }
    $id = $result['meta_event_id'] ?? '';
    if (!preg_match('/^booking_[0-9a-f-]{36}$/D', $id)) { unlink($reservation); angels_json(['ok'=>false],502); }
    $lead['id'] = $id;
    $lead['received_at'] = gmdate('c');
    $file = $dir . '/' . $id . '.php';
    $encoded = '<?php exit; ?>' . "\n" . json_encode($lead, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    if (file_put_contents($reservation, $encoded, LOCK_EX) === false || !rename($reservation, $file)) {
        // Telegram already accepted it. Do not invite a duplicate submission.
        error_log('angels-booking durable_queue_failed id=' . $id);
        angels_json(['ok'=>true,'meta_event_id'=>$id]);
    }
    if (angels_deliver($lead)) unlink($file);
    angels_json(['ok'=>true,'meta_event_id'=>$id]);
} catch (Throwable $e) {
    error_log('angels-booking request_failed');
    angels_json(['ok'=>false], 503);
}
