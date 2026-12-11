<?php
require __DIR__ . '/common.php';
angels_headers();
try {
    $details = openssl_pkey_get_details(openssl_pkey_get_private(angels_key()));
    angels_storage();
    if (isset($_GET['transport'])) {
        $probe = angels_post(ANGELS_UPSTREAM, [], ['Origin: https://angelskaraoke.pl', 'User-Agent: Angels transport check'], 8);
        angels_json(['ok'=>true,'upstream_status'=>$probe['status'],'curl_errno'=>$probe['errno']]);
    }
    angels_json(['ok'=>true,'service'=>'angels-booking-homepl','public_key'=>['n'=>bin2hex($details['rsa']['n']),'e'=>bin2hex($details['rsa']['e'])]]);
} catch (Throwable $e) { angels_json(['ok'=>false],503); }
