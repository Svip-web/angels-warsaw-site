<?php
declare(strict_types=1);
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
function angels_config(): array {
    $path = dirname(__DIR__, 2) . '/.booking-private/config.php';
    if (!is_file($path)) throw new RuntimeException('not_configured');
    $config = require $path;
    if (!is_array($config) || empty($config['telegram_token']) || empty($config['telegram_chat_id']) || empty($config['meta_token'])) throw new RuntimeException('not_configured');
    return $config;
}
function angels_storage(): string {
    $path = dirname(__DIR__, 2) . '/.booking-private/outbox';
    if (!is_dir($path) && !mkdir($path, 0700, true) && !is_dir($path)) throw new RuntimeException('storage_unavailable');
    return $path;
}
function angels_attribution($input): array {
    if (!is_array($input)) return [];
    $result = [];
    $all = [];
    $rawUtm = is_array($input['utm_all'] ?? null) ? $input['utm_all'] : $input;
    foreach ($rawUtm as $key=>$rawValues) {
        if (!is_string($key) || !preg_match('/^utm_[a-z0-9_.-]{1,80}$/iD', $key)) continue;
        foreach (is_array($rawValues) ? $rawValues : [$rawValues] as $rawValue) {
            if (!is_string($rawValue)) continue;
            $value = angels_clean($rawValue,2048);
            $candidate = $all; $candidate[$key][] = $value;
            if (strlen(json_encode($candidate,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES)) > 12000) break;
            $all = $candidate;
        }
    }
    if ($all) $result['utm_all'] = $all;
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
function angels_utm_text(array $attribution, int $budget=1800): string {
    $lines = [];
    foreach ($attribution['utm_all'] ?? [] as $key=>$values) foreach ($values as $value) $lines[] = $key . '=' . $value;
    $text = implode("\n",$lines);
    $utf16 = mb_convert_encoding($text,'UTF-16LE','UTF-8');
    if (strlen($utf16)/2 > $budget) {
        $suffix = "\n… Усі мітки збережено в таблиці.";
        $bytes = max(0,$budget-mb_strlen($suffix))*2;
        // Cut on Unicode character boundaries; Telegram counts UTF-16 units.
        $text = mb_convert_encoding(mb_strcut($utf16,0,$bytes,'UTF-16LE'),'UTF-8','UTF-16LE') . $suffix;
    }
    return $text;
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
function angels_meta_event(array $p, string $id, string $lang): ?array {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if (!in_array($origin, ['https://angelskaraoke.pl','https://www.angelskaraoke.pl'],true) || ($p['meta']['allowed'] ?? false) !== true || ($_SERVER['HTTP_DNT'] ?? '') === '1' || ($_SERVER['HTTP_SEC_GPC'] ?? '') === '1') return null;
    $url = parse_url(angels_clean($p['meta']['source_url'] ?? '',1500));
    if (!is_array($url) || (($url['scheme'] ?? '') . '://' . ($url['host'] ?? '')) !== $origin || !in_array($url['path'] ?? '/', ['/', '/index.html', '/menu.html'],true)) return null;
    $ip = $_SERVER['REMOTE_ADDR'] ?? ''; $ua = angels_clean($_SERVER['HTTP_USER_AGENT'] ?? '',1000);
    if (!filter_var($ip,FILTER_VALIDATE_IP) || $ua === '') return null;
    $user = ['client_ip_address'=>$ip,'client_user_agent'=>$ua];
    foreach (['fbp','fbc'] as $key) if (is_string($p['meta'][$key] ?? null) && preg_match('/^fb\.\d\.\d{10,16}\.[A-Za-z0-9._-]{1,512}$/D', $p['meta'][$key])) $user[$key]=$p['meta'][$key];
    return ['event_name'=>'Lead','event_time'=>time(),'event_id'=>$id,'action_source'=>'website','event_source_url'=>$origin . ($url['path'] ?? '/') . '?lang=' . $lang,'user_data'=>$user,'custom_data'=>['form_id'=>'booking','page_type'=>($url['path'] ?? '/') === '/menu.html' ? 'menu' : 'home','language'=>$lang]];
}
function angels_meta_deliver(array $event, array $config): bool {
    try {
        $response = angels_post('https://graph.facebook.com/v25.0/1583813716406623/events', ['data'=>[$event]], ['Authorization: Bearer ' . $config['meta_token']],6);
        $ok = ($response['json']['events_received'] ?? 0) === 1;
        error_log('angels-meta id=' . $event['event_id'] . ' status=' . ($ok ? 'accepted' : 'queued'));
        return $ok;
    } catch (Throwable $e) { return false; }
}
function angels_process(string $file): array {
    $record = json_decode(substr(file_get_contents($file) ?: '', strlen('<?php exit; ?>')+1),true);
    if (!is_array($record) || empty($record['lead'])) return ['sheets'=>false,'meta'=>false];
    if (empty($record['sheets_done'])) $record['sheets_done'] = angels_deliver($record['lead']);
    if (empty($record['meta_done'])) $record['meta_done'] = empty($record['meta']) || angels_meta_deliver($record['meta'],angels_config());
    if ($record['sheets_done'] && $record['meta_done']) unlink($file);
    else file_put_contents($file,'<?php exit; ?>' . "\n" . json_encode($record,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR),LOCK_EX);
    return ['sheets'=>$record['sheets_done'],'meta'=>$record['meta_done']];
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
            angels_process($file);
        }
    } finally { flock($lock,LOCK_UN); fclose($lock); }
}
