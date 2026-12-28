<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('attendances', function (Blueprint $table) {
            $table->unsignedInteger('late_seconds')->default(0)->after('status');
            $table->unsignedInteger('early_leaving_seconds')->default(0)->after('late_seconds');
            $table->unsignedInteger('overtime_seconds')->default(0)->after('early_leaving_seconds');
        });
    }

    public function down(): void
    {
        Schema::table('attendances', function (Blueprint $table) {
            $table->dropColumn([
                'late_seconds',
                'early_leaving_seconds',
                'overtime_seconds',
            ]);
        });
    }
};
