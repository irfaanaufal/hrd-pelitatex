<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('crew_payroll_items', function (Blueprint $table): void {
            $table->timestamp('paid_at')->nullable()->after('gross_pay');
            $table->foreignId('paid_by')->nullable()->after('paid_at')->constrained('users')->nullOnDelete();
        });

        // Backfill already-paid weekly payrolls onto their items.
        $paidPayrolls = DB::table('crew_payrolls')
            ->where('status', 'paid')
            ->get(['id', 'paid_at', 'paid_by']);

        foreach ($paidPayrolls as $payroll) {
            DB::table('crew_payroll_items')
                ->where('crew_payroll_id', $payroll->id)
                ->update([
                    'paid_at' => $payroll->paid_at ?? now(),
                    'paid_by' => $payroll->paid_by,
                ]);
        }
    }

    public function down(): void
    {
        Schema::table('crew_payroll_items', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('paid_by');
            $table->dropColumn('paid_at');
        });
    }
};
