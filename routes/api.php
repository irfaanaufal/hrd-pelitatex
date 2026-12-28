<?php

use App\Http\Controllers\ZkAdmsController;
use Illuminate\Support\Facades\Route;

Route::middleware('throttle:120,1')->group(function (): void {
    Route::match(['get', 'post'], 'iclock/cdata', [ZkAdmsController::class, 'receive']);
    Route::match(['get', 'post'], 'iclock/getrequest', [ZkAdmsController::class, 'receive']);
    Route::match(['get', 'post'], 'iclock/devicecmd', [ZkAdmsController::class, 'commandAck']);

    Route::match(['get', 'post'], 'zk/adms/push', [ZkAdmsController::class, 'receive']);
    Route::match(['get', 'post'], 'zk/adms/push/iclock/cdata', [ZkAdmsController::class, 'receive']);
    Route::match(['get', 'post'], 'zk/adms/push/iclock/getrequest', [ZkAdmsController::class, 'receive']);
    Route::match(['get', 'post'], 'zk/adms/command/ack', [ZkAdmsController::class, 'commandAck']);
});
