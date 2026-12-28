<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('crew_payrolls', function (Blueprint $table): void {
            $table->id();
            $table->date('week_start');
            $table->date('week_end');
            $table->string('status', 20)->default('draft')->index();
            $table->text('notes')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('paid_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['week_start', 'week_end']);
        });

        Schema::create('crew_payroll_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('crew_payroll_id')->constrained()->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
            $table->decimal('daily_rate', 15, 2)->default(0);
            $table->unsignedTinyInteger('work_days')->default(0);
            $table->unsignedTinyInteger('present_days')->default(0);
            $table->unsignedTinyInteger('late_days')->default(0);
            $table->unsignedTinyInteger('wfh_days')->default(0);
            $table->unsignedTinyInteger('leave_days')->default(0);
            $table->unsignedTinyInteger('sick_days')->default(0);
            $table->unsignedTinyInteger('absent_days')->default(0);
            $table->decimal('gross_pay', 15, 2)->default(0);
            $table->timestamps();

            $table->unique(['crew_payroll_id', 'employee_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('crew_payroll_items');
        Schema::dropIfExists('crew_payrolls');
    }
};
