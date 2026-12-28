<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('zk_devices', function (Blueprint $table) {
            $table->id();
            $table->string('device_sn', 100)->unique();
            $table->string('device_name')->nullable();
            $table->foreignId('branch_id')->nullable()->constrained()->nullOnDelete();
            $table->string('ip_address', 45)->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();
        });

        Schema::create('zk_attendance_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->nullable()->constrained()->nullOnDelete();
            $table->string('employee_code', 50)->index();
            $table->string('device_sn', 100)->nullable()->index();
            $table->dateTime('punch_time')->index();
            $table->string('punch_state', 30)->nullable();
            $table->string('verify_type', 30)->nullable();
            $table->string('work_code', 50)->nullable();
            $table->text('raw_payload')->nullable();
            $table->timestamps();

            $table->unique(
                ['employee_code', 'punch_time', 'device_sn', 'punch_state'],
                'zk_att_logs_unique_event',
            );
            $table->index(['employee_id', 'punch_time']);
        });

        Schema::create('zk_adms_commands', function (Blueprint $table) {
            $table->id();
            $table->string('device_sn', 100)->nullable()->index();
            $table->foreignId('employee_id')->nullable()->constrained()->nullOnDelete();
            $table->string('command', 80);
            $table->text('payload');
            $table->string('status', 20)->default('pending')->index();
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('acked_at')->nullable();
            $table->text('response_payload')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('zk_adms_commands');
        Schema::dropIfExists('zk_attendance_logs');
        Schema::dropIfExists('zk_devices');
    }
};
