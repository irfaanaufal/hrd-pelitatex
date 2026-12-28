<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('probation_reviews', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('month_number');
            $table->date('period_start');
            $table->date('period_end');
            $table->string('status', 20)->default('draft')->index();

            $table->unsignedSmallInteger('working_days')->default(0);
            $table->unsignedSmallInteger('present_days')->default(0);
            $table->unsignedSmallInteger('late_days')->default(0);
            $table->unsignedSmallInteger('wfh_days')->default(0);
            $table->unsignedSmallInteger('leave_days')->default(0);
            $table->unsignedSmallInteger('sick_days')->default(0);
            $table->unsignedSmallInteger('absent_days')->default(0);
            $table->unsignedSmallInteger('early_leave_days')->default(0);

            $table->decimal('attendance_score', 5, 2)->default(0);
            $table->decimal('discipline_score', 5, 2)->default(0);
            $table->decimal('objective_weighted_score', 5, 2)->default(0);
            $table->decimal('qualitative_weighted_score', 5, 2)->default(0);
            $table->decimal('total_score', 5, 2)->default(0);

            $table->string('recommendation', 20)->default('pass');
            $table->string('final_decision', 20)->nullable();
            $table->text('strengths')->nullable();
            $table->text('improvements')->nullable();
            $table->text('notes')->nullable();

            $table->foreignId('evaluated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('finalized_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('finalized_at')->nullable();
            $table->timestamp('promoted_at')->nullable();
            $table->timestamps();

            $table->unique(['employee_id', 'month_number']);
        });

        Schema::create('probation_review_scores', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('probation_review_id')->constrained()->cascadeOnDelete();
            $table->string('criterion_key', 60);
            $table->string('criterion_label', 120);
            $table->unsignedTinyInteger('weight');
            $table->unsignedTinyInteger('score');
            $table->decimal('weighted_score', 5, 2)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['probation_review_id', 'criterion_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('probation_review_scores');
        Schema::dropIfExists('probation_reviews');
    }
};
