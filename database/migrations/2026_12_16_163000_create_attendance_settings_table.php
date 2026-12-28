<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendance_settings', function (Blueprint $table) {
            $table->id();
            $table->string('start_time', 8)->default('09:00:00');
            $table->string('end_time', 8)->default('16:45:00');
            $table->unsignedInteger('late_grace_seconds')->default(59);
            $table->string('overtime_start_time', 8)->default('17:00:00');
            $table->unsignedInteger('overtime_min_minutes')->default(30);
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendance_settings');
    }
};
