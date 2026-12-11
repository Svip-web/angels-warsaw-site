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
    $config = angels_config();
    $dir = angels_storage();
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    $rate = fopen($dir . '/rate-' . hash('sha256', $ip) . '.php', 'c+');
    if (!$rate || !flock($rate, LOCK_EX)) throw new RuntimeException('rate_storage');
    $previous = (int)stream_get_contents($rate);
    if (time() - $previous < 12) { flock($rate, LOCK_UN); fclose($rate); angels_json(['ok'=>false],429); }
    ftruncate($rate, 0); rewind($rate); fwrite($rate, (string)time()); fflush($rate); flock($rate, LOCK_UN); fclose($rate);
    // Reserve durable storage before sending; ambiguous Telegram errors are never automatically resent.
    $reservation = $dir . '/reservation-' . bin2hex(random_bytes(12)) . '.php';
    if (file_put_contents($reservation, '<?php exit; ?>', LOCK_EX) === false) throw new RuntimeException('queue_storage');
    $escape = fn($v) => htmlspecialchars((string)$v,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
    $lines = ["<b>Новая заявка Angel's Warsaw</b>", '', '<b>Дата:</b> ' . $escape($lead['date']), '<b>Время:</b> ' . $escape($lead['time']), '<b>Гостей:</b> ' . $escape($lead['guests']), '<b>Имя:</b> ' . $escape($lead['name']), '<b>Телефон:</b> ' . $escape($lead['phone'])];
    if ($lead['comment'] !== '') $lines[] = '<b>Комментарий:</b> ' . $escape($lead['comment']);
    $lines[] = '<b>Язык:</b> ' . strtoupper($lead['lang']); $lines[] = '<b>Источник:</b> ' . $escape($lead['source']);
    $mainText = html_entity_decode(strip_tags(implode("\n",$lines)),ENT_QUOTES|ENT_HTML5,'UTF-8');
    $remaining = max(100,4000-(int)(strlen(mb_convert_encoding($mainText,'UTF-16LE','UTF-8'))/2)-20);
    $utmText = angels_utm_text($lead['attribution'],min(1800,$remaining));
    if ($utmText !== '') $lines[] = "\n<b>UTM:</b>\n" . $escape($utmText);
    $upstream = angels_post('https://api.telegram.org/bot' . $config['telegram_token'] . '/sendMessage', ['chat_id'=>$config['telegram_chat_id'],'text'=>implode("\n",$lines),'parse_mode'=>'HTML','disable_web_page_preview'=>true],[],18);
    $result = $upstream['json'];
    if ($upstream['status'] < 200 || $upstream['status'] >= 300 || ($result['ok'] ?? false) !== true) {
        unlink($reservation);
        angels_json(['ok'=>false], $upstream['status'] === 429 ? 429 : 502);
    }
    $uuid = random_bytes(16); $uuid[6] = chr((ord($uuid[6]) & 15) | 64); $uuid[8] = chr((ord($uuid[8]) & 63) | 128);
    $hex = bin2hex($uuid); $id = 'booking_' . substr($hex,0,8) . '-' . substr($hex,8,4) . '-' . substr($hex,12,4) . '-' . substr($hex,16,4) . '-' . substr($hex,20);
    $lead['id'] = $id;
    $lead['received_at'] = gmdate('c');
    $file = $dir . '/' . $id . '.php';
    $record = ['lead'=>$lead,'meta'=>angels_meta_event($p,$id,$lead['lang']),'sheets_done'=>false,'meta_done'=>false];
    $encoded = '<?php exit; ?>' . "\n" . json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    if (file_put_contents($reservation, $encoded, LOCK_EX) === false || !rename($reservation, $file)) {
        // Telegram already accepted it. Do not invite a duplicate submission.
        error_log('angels-booking durable_queue_failed id=' . $id);
        angels_json(['ok'=>true,'meta_event_id'=>$id]);
    }
    $delivery = ['sheets'=>false,'meta'=>false];
    try { $delivery = angels_process($file); } catch (Throwable $e) { error_log('angels-booking queued id=' . $id); }
    angels_json(['ok'=>true,'meta_event_id'=>$id,'delivery'=>['telegram'=>true]+$delivery]);
} catch (Throwable $e) {
    error_log('angels-booking request_failed');
    angels_json(['ok'=>false], 503);
}
