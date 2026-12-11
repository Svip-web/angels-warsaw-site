<?php
require __DIR__ . '/../dist/api/common.php';
function ensure($value): void { if (!$value) throw new RuntimeException('Attribution check failed'); }
$a=angels_attribution(['utm_source'=>'ig','utm_all'=>['utm_source'=>['ig'],'utm_custom'=>['one','two'],'UTM_ID'=>['123'],'name'=>['private']]]);
ensure($a['utm_all']['utm_custom']===['one','two']); ensure($a['utm_all']['UTM_ID']===['123']); ensure(!isset($a['utm_all']['name']));
ensure(str_contains(angels_utm_text($a),'utm_custom=one')); ensure(str_contains(angels_utm_text($a),'utm_custom=two'));
$old=angels_attribution(['utm_source'=>'utm_source','utm_content'=>'utm_content']);ensure($old['utm_all']['utm_content']===['utm_content']);
$long=angels_utm_text(['utm_all'=>['utm_emoji'=>[str_repeat('😀',2000)]]],300);
ensure(strlen(mb_convert_encoding($long,'UTF-16LE','UTF-8'))/2<=300);ensure(str_contains($long,'Усі мітки'));
echo "PHP attribution checks passed: custom/repeated names, old clients, exclusion and Telegram Unicode size budget.\n";
