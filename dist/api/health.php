<?php
require __DIR__ . '/common.php';
angels_headers();
try {
    $details = openssl_pkey_get_details(openssl_pkey_get_private(angels_key()));
    angels_storage();
    $config = angels_config();
    if (isset($_GET['telegram'])) {
        $probe = angels_post('https://api.telegram.org/bot' . $config['telegram_token'] . '/getMe', [], [], 8);
        angels_json(['ok'=>($probe['json']['ok'] ?? false) === true && ($probe['json']['result']['username'] ?? '') === 'angels_warsaw_booking_svip_bot']);
    }
    angels_json(['ok'=>true,'service'=>'angels-booking-homepl','public_key'=>['n'=>bin2hex($details['rsa']['n']),'e'=>bin2hex($details['rsa']['e'])]]);
} catch (Throwable $e) { angels_json(['ok'=>false],503); }
