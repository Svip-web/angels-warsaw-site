<?php
require __DIR__ . '/common.php';
angels_headers();
try {
    $details = openssl_pkey_get_details(openssl_pkey_get_private(angels_key()));
    angels_storage();
    angels_json(['ok'=>true,'service'=>'angels-booking-homepl','public_key'=>['n'=>bin2hex($details['rsa']['n']),'e'=>bin2hex($details['rsa']['e'])]]);
} catch (Throwable $e) { angels_json(['ok'=>false],503); }
