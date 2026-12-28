<?php

namespace Tests\Feature\Hrd;

use App\Enums\AttendanceStatus;
use App\Enums\EmploymentType;
use App\Models\Attendance;
use App\Models\Employee;
use App\Models\ProbationReview;
use App\Models\Role;
use App\Models\User;
use App\Services\ProbationKpiService;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProbationKpiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    private function userWithRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);

        return $user;
    }

    /**
     * @return list<array{criterion_key: string, score: int}>
     */
    private function uniformScores(int $score): array
    {
        return array_map(
            fn (string $key): array => ['criterion_key' => $key, 'score' => $score],
            array_keys(ProbationKpiService::CRITERIA),
        );
    }

    public function test_probation_kpi_respects_level_and_page_permissions(): void
    {
        $owner = $this->userWithRole(Role::OWNER);
        $hrd = $this->userWithRole(Role::HRD);
        $it = $this->userWithRole(Role::IT);
        $staff = User::factory()->create();

        $probation = Employee::factory()->create([
            'employment_type' => EmploymentType::Probation,
            'join_date' => '2026-11-30',
        ]);

        // Staff (level 4) is forbidden on all endpoints
        $this->actingAs($staff)->get(route('kpi.probation.index'))->assertForbidden();
        $this->actingAs($staff)->post(route('kpi.probation.evaluate', $probation), [
            'month_number' => 1,
            'action' => 'draft',
            'scores' => $this->uniformScores(4),
        ])->assertForbidden();
        $this->actingAs($staff)->post(route('kpi.probation.promote', $probation))->assertForbidden();
        $this->actingAs($staff)->get(route('kpi.probation.report', $probation))->assertForbidden();

        // Default level <= 3 users without custom permissions can access index
        foreach ([$owner, $hrd, $it] as $user) {
            $this->actingAs($user)
                ->get(route('kpi.probation.index'))
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('kpi/probation')
                    ->has('employees.data', 1));
        }

        // User with only assess permission can save draft but cannot finalize, promote, or export
        $assessorHrd = $this->userWithRole(Role::HRD);
        $assessorHrd->forceFill(['has_custom_permissions' => true])->save();
        $assessorHrd->syncPermissions(['kpi.probation.view', 'kpi.probation.assess']);

        $this->actingAs($assessorHrd)
            ->post(route('kpi.probation.evaluate', $probation), [
                'month_number' => 1,
                'action' => 'draft',
                'scores' => $this->uniformScores(4),
            ])
            ->assertRedirect();

        $this->actingAs($assessorHrd)
            ->post(route('kpi.probation.evaluate', $probation), [
                'month_number' => 1,
                'action' => 'finalize',
                'scores' => $this->uniformScores(4),
            ])
            ->assertForbidden();

        $this->actingAs($assessorHrd)->post(route('kpi.probation.promote', $probation))->assertForbidden();
        $this->actingAs($assessorHrd)->get(route('kpi.probation.report', $probation))->assertForbidden();
    }

    public function test_probation_kpi_computes_month_windows_and_objective_attendance_scores(): void
    {
        $this->travelTo(Carbon::create(2026, 12, 22, 10, 0, 0));

        $it = $this->userWithRole(Role::IT);
        $perfect = Employee::factory()->create([
            'employment_type' => EmploymentType::Probation,
            'name' => 'Irfaan Perfect',
            'join_date' => '2026-11-30',
        ]);

        // Seed all 20 Mon-Sat days from 2026-11-30 to 2026-12-22 (17 Present + 3 Wfh on Saturdays)
        for ($day = Carbon::create(2026, 11, 30); $day->lte(Carbon::create(2026, 12, 22)); $day = $day->addDay()) {
            if ($day->isSunday()) {
                continue;
            }

            Attendance::factory()->create([
                'employee_id' => $perfect->id,
                'work_date' => $day->toDateString(),
                'status' => $day->isSaturday() ? AttendanceStatus::Wfh : AttendanceStatus::Present,
                'early_leaving_seconds' => 0,
            ]);
        }

        // Probation employee with 1 Late and 1 Absent over 2 days
        $penalized = Employee::factory()->create([
            'employment_type' => EmploymentType::Probation,
            'name' => 'Penalized Prob',
            'join_date' => '2026-12-21',
        ]);

        Attendance::factory()->create([
            'employee_id' => $penalized->id,
            'work_date' => '2026-12-21',
            'status' => AttendanceStatus::Late,
            'late_seconds' => 600,
            'early_leaving_seconds' => 0,
        ]);
        Attendance::factory()->create([
            'employee_id' => $penalized->id,
            'work_date' => '2026-12-22',
            'status' => AttendanceStatus::Absent,
            'early_leaving_seconds' => 0,
        ]);

        $this->actingAs($it)
            ->get(route('kpi.probation.index'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($perfect, $penalized): void {
                $rows = collect($page->toArray()['props']['employees']['data']);

                $perfectRow = $rows->firstWhere('employee_id', $perfect->id);
                $this->assertNotNull($perfectRow);
                // Month 3 stays within February using addMonthsNoOverflow
                $this->assertSame('2026-11-30', $perfectRow['months'][0]['period_start']);
                $this->assertSame('2026-12-29', $perfectRow['months'][0]['period_end']);
                $this->assertSame('2027-01-30', $perfectRow['months'][2]['period_start']);
                $this->assertSame('2027-02-27', $perfectRow['months'][2]['period_end']);
                $this->assertSame(20, $perfectRow['months'][0]['objective']['working_days']);
                $this->assertSame(100, (int) $perfectRow['months'][0]['objective']['attendance_score']);
                $this->assertSame(100, (int) $perfectRow['months'][0]['objective']['discipline_score']);
                $this->assertSame(30, (int) $perfectRow['months'][0]['objective']['objective_weighted_score']);
                $this->assertSame(20, $perfectRow['cumulative_attendance']['working_days']);
                $this->assertSame(20, $perfectRow['cumulative_attendance']['paid_days']);
                $this->assertSame(100, (int) $perfectRow['cumulative_attendance']['attendance_score']);

                $penRow = $rows->firstWhere('employee_id', $penalized->id);
                $this->assertNotNull($penRow);
                // 1 paid out of 2 working days = 50% attendance -> 10 pts; discipline = 100 - 5 (late) - 25 (absent) = 70 -> 7 pts
                $this->assertSame(50.0, (float) $penRow['months'][0]['objective']['attendance_score']);
                $this->assertSame(70.0, (float) $penRow['months'][0]['objective']['discipline_score']);
                $this->assertSame(17.0, (float) $penRow['months'][0]['objective']['objective_weighted_score']);
            });
    }

    public function test_evaluation_finalize_reopen_promote_and_pdf_report(): void
    {
        $this->travelTo(Carbon::create(2026, 12, 22, 10, 0, 0));

        $it = $this->userWithRole(Role::IT);
        $employee = Employee::factory()->create([
            'employment_type' => EmploymentType::Probation,
            'join_date' => '2026-12-21',
            'basic_salary' => 100000,
        ]);

        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-12-21',
            'status' => AttendanceStatus::Present,
            'early_leaving_seconds' => 0,
        ]);
        Attendance::factory()->create([
            'employee_id' => $employee->id,
            'work_date' => '2026-12-22',
            'status' => AttendanceStatus::Present,
            'early_leaving_seconds' => 0,
        ]);

        // Finalize Month 1 with 4/5 across all criteria: objective 30 + qualitative (4/5 * 70 = 56) = 86
        $this->actingAs($it)
            ->post(route('kpi.probation.evaluate', $employee), [
                'month_number' => 1,
                'action' => 'finalize',
                'strengths' => 'Teliti dan cepat memahami SOP',
                'improvements' => 'Pertahankan ritme kerja',
                'scores' => $this->uniformScores(4),
            ])
            ->assertRedirect();

        $review = ProbationReview::query()
            ->where('employee_id', $employee->id)
            ->where('month_number', 1)
            ->firstOrFail();

        $this->assertSame(ProbationReview::STATUS_FINAL, $review->status);
        $this->assertSame('30.00', $review->objective_weighted_score);
        $this->assertSame('56.00', $review->qualitative_weighted_score);
        $this->assertSame('86.00', $review->total_score);
        $this->assertSame(ProbationReview::RECOMMEND_PASS, $review->recommendation);
        $this->assertDatabaseCount('probation_review_scores', 5);

        // Changing attendance later does not alter finalized snapshot
        Attendance::query()
            ->where('employee_id', $employee->id)
            ->whereDate('work_date', '2026-12-22')
            ->update(['status' => AttendanceStatus::Absent]);

        $this->assertSame('86.00', $review->fresh()?->total_score);

        // Reopen returns status to draft and recalculates live attendance on index
        $this->actingAs($it)
            ->post(route('kpi.probation.reviews.reopen', $review))
            ->assertRedirect();

        $this->assertSame(ProbationReview::STATUS_DRAFT, $review->fresh()?->status);

        $this->actingAs($it)
            ->get(route('kpi.probation.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                // Live objective: 50% attendance (10) + 75% discipline (7.5) = 17.5 + 56 qualitative = 73.5
                ->where('employees.data.0.average_score', 73.5)
                ->where('employees.data.0.recommendation', 'fail'));

        // PDF report streams inline
        $pdfResponse = $this->actingAs($it)
            ->get(route('kpi.probation.report', $employee))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('inline;', (string) $pdfResponse->headers->get('Content-Disposition'));

        // Promote employee to Permanent with updated monthly salary
        $this->actingAs($it)
            ->post(route('kpi.probation.promote', $employee), [
                'basic_salary' => 3500000,
                'notes' => 'Diangkat resmi menjadi karyawan tetap',
            ])
            ->assertRedirect();

        $employee->refresh();
        $this->assertSame(EmploymentType::Permanent, $employee->employment_type);
        $this->assertSame('3500000.00', $employee->basic_salary);
        $this->assertSame(ProbationReview::DECISION_PROMOTED, $review->fresh()?->final_decision);
        $this->assertNotNull($review->fresh()?->promoted_at);
    }
}
