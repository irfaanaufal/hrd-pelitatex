<?php

$defaultInsecureDev = in_array(env('APP_ENV', 'local'), ['local', 'testing'], true);

return [
    'adms_key' => env('ZK_ADMS_KEY', ''),
    'allow_insecure_local' => (bool) env('ZK_ALLOW_UNAUTHENTICATED_LOCAL', $defaultInsecureDev),
    'auto_register_devices' => (bool) env('ZK_AUTO_REGISTER_DEVICES', $defaultInsecureDev),
    'sync_on_create' => (bool) env('ZK_SYNC_ON_CREATE', true),
    'sync_on_update' => (bool) env('ZK_SYNC_ON_UPDATE', true),
    'sync_on_deactivate' => (bool) env('ZK_SYNC_ON_DEACTIVATE', true),
];
