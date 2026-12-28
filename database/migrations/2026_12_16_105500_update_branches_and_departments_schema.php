<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('branches', function (Blueprint $table) {
            $table->time('check_in_time')->default('08:00:00')->after('address');
            $table->time('check_out_time')->default('17:00:00')->after('check_in_time');
        });

        Schema::table('departments', function (Blueprint $table) {
            $table->foreignId('branch_id')->nullable()->after('id')->constrained()->cascadeOnDelete();
            $table->dropUnique(['name']);
            $table->dropUnique(['code']);
            $table->string('code', 20)->nullable()->change();
            $table->unique(['branch_id', 'name']);
        });
    }

    public function down(): void
    {
        Schema::table('departments', function (Blueprint $table) {
            $table->dropUnique(['branch_id', 'name']);
            $table->dropConstrainedForeignId('branch_id');
            $table->string('code', 20)->nullable(false)->change();
            $table->unique('code');
            $table->unique('name');
        });

        Schema::table('branches', function (Blueprint $table) {
            $table->dropColumn(['check_in_time', 'check_out_time']);
        });
    }
};
