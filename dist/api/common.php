<?php
declare(strict_types=1);
const ANGELS_UPSTREAM = 'https://angels-warsaw-booking-api.svip201517.chatgpt.site/api/booking';
const ANGELS_SHEETS = 'https://script.google.com/macros/s/AKfycbz-4fNDcsuDMFZRnBtVboZ1mvw92FNbfLWLWsgnCWly3Dgz5xenvZvtZ5Q_Wps4XbPx/exec';
const ANGELS_ORIGINS = ['https://angelskaraoke.pl','https://www.angelskaraoke.pl','https://angelskaraoke.com','https://www.angelskaraoke.com','https://svip-web.github.io'];
function angels_headers(): void {
    header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff'); header('Vary: Origin');
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if (in_array($origin, ANGELS_ORIGINS, true)) header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Headers: Content-Type'); header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
}
function angels_json(array $data, int $status=200): never { http_response_code($status); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }
function angels_clean($value, int $limit): string { return is_scalar($value) ? mb_substr(trim(preg_replace('/[\x00-\x1f\x7f]/u', '', (string)$value) ?? ''), 0, $limit) : ''; }
function angels_key(): string {
    $path = dirname(__DIR__, 2) . '/.booking-private/key.php';
    if (!is_file($path)) throw new RuntimeException('not_configured');
    $key = require $path;
    if (!is_string($key) || !openssl_pkey_get_private($key)) throw new RuntimeException('invalid_key');
    return $key;
}
function angels_storage(): string {
    $path = dirname(__DIR__, 2) . '/.booking-private/outbox';
    if (!is_dir($path) && !mkdir($path, 0700, true) && !is_dir($path)) throw new RuntimeException('storage_unavailable');
    return $path;
}
function angels_attribution($input): array {
    if (!is_array($input)) return [];
    $result = [];
    foreach (['source','channel','utm_source','utm_medium','utm_campaign','utm_content','utm_term','campaign_name','campaign_id','adset_name','adset_id','ad_name','ad_id','placement','site_source_name'] as $key) {
        $value = angels_clean($input[$key] ?? '', 300);
        if ($value !== '' && !preg_match('/[^\s@]+@[^\s@]+\.[^\s@]+/u', $value)) $result[$key] = $value;
    }
    foreach (['landing_page','referrer'] as $key) {
        $url = parse_url(angels_clean($input[$key] ?? '', 1500));
        if (!is_array($url) || !in_array($url['scheme'] ?? '', ['https','http'], true) || empty($url['host']) || isset($url['user']) || isset($url['pass'])) continue;
        $origin = $url['scheme'] . '://' . $url['host'] . (isset($url['port']) ? ':' . $url['port'] : '');
        if ($key === 'landing_page' && (!in_array($origin, ANGELS_ORIGINS, true) || !in_array($url['path'] ?? '/', ['/', '/index.html', '/menu.html'], true))) continue;
        $result[$key] = $origin . ($key === 'landing_page' ? ($url['path'] ?? '/') : '');
    }
    return $result;
}
function angels_post(string $url, array $data, array $headers=[], int $timeout=8): array {
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_POST=>true, CURLOPT_POSTFIELDS=>json_encode($data, JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR), CURLOPT_HTTPHEADER=>array_merge(['Content-Type: application/json'], $headers), CURLOPT_RETURNTRANSFER=>true, CURLOPT_CONNECTTIMEOUT=>4, CURLOPT_TIMEOUT=>$timeout, CURLOPT_FOLLOWLOCATION=>true, CURLOPT_MAXREDIRS=>4, CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS, CURLOPT_REDIR_PROTOCOLS=>CURLPROTO_HTTPS]);
    $raw = curl_exec($ch); $status = (int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE); $errno = curl_errno($ch); curl_close($ch);
    return ['status'=>$status,'errno'=>$errno,'json'=>is_string($raw) ? (json_decode($raw,true) ?: []) : []];
}
function angels_deliver(array $lead): bool {
    try {
        $payload = json_encode($lead, JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
        $timestamp = time(); $signature = '';
        if (!openssl_sign($timestamp . '.' . $payload, $signature, angels_key(), OPENSSL_ALGO_SHA256)) return false;
        $response = angels_post(ANGELS_SHEETS, ['timestamp'=>$timestamp,'payload'=>$payload,'signature'=>base64_encode($signature)]);
        $ok = ($response['json']['ok'] ?? false) === true && ($response['json']['id'] ?? '') === $lead['id'];
        error_log('angels-sheets id=' . $lead['id'] . ' status=' . ($ok ? 'accepted' : 'queued'));
        return $ok;
    } catch (Throwable $e) { return false; }
}
function angels_drain(): void {
    $dir = angels_storage();
    $lock = fopen($dir . '/drain.php','c+');
    if (!$lock || !flock($lock,LOCK_EX|LOCK_NB)) return;
    try {
        $last = (int)stream_get_contents($lock);
        if (time()-$last < 60) return;
        ftruncate($lock,0); rewind($lock); fwrite($lock,(string)time()); fflush($lock);
        foreach (array_slice(glob($dir . '/booking_*.php') ?: [],0,3) as $file) {
            $record = file_get_contents($file);
            $lead = json_decode(substr($record ?: '',strlen('<?php exit; ?>')+1),true);
            if (is_array($lead) && angels_deliver($lead)) unlink($file);
        }
    } finally { flock($lock,LOCK_UN); fclose($lock); }
}
