<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('probation_payrolls', function (Blueprint $table): void {
            $table->id();
            $table->date('month_start');
            $table->date('month_end');
            $table->string('status', 20)->default('draft')->index();
            $table->text('notes')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('paid_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['month_start', 'month_end']);
        });

        Schema::create('probation_payroll_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('probation_payroll_id')->constrained()->cascadeOnDelete();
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
            $table->timestamp('paid_at')->nullable();
            $table->foreignId('paid_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['probation_payroll_id', 'employee_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('probation_payroll_items');
        Schema::dropIfExists('probation_payrolls');
    }
};
