<?php

namespace App\Http\Controllers;

use App\Enums\EmployeeStatus;
use App\Enums\LeaveStatus;
use App\Http\Requests\LeaveRequestStoreRequest;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class LeaveRequestController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        if ($user === null) {
            abort(401);
        }

        $isAdmin = $user->hasLevel(3);
        $filters = $request->only(['status', 'search']);

        $query = LeaveRequest::query()
            ->with([
                'employee:id,name,employee_number',
                'leaveType:id,name',
                'approver:id,name',
            ]);

        if (! $isAdmin) {
            $employee = $user->employee;

            abort_if($employee === null, 403, 'Akun Anda belum terhubung dengan data karyawan.');

            $query->where('employee_id', $employee->id);
        }

        $query
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->whereHas(
                'employee',
                fn ($query) => $query->where('name', 'like', "%{$search}%")
                    ->orWhere('employee_number', 'like', "%{$search}%"),
            ));

        $leaveRequests = $query
            ->latest()
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('leaves/index', [
            'isAdmin' => $isAdmin,
            'leaveRequests' => $leaveRequests,
            'filters' => $filters,
            'statuses' => $this->enumOptions(LeaveStatus::cases()),
            'stats' => $this->stats($user, $isAdmin),
        ]);
    }

    public function create(Request $request): Response
    {
        $user = $request->user();

        if ($user === null) {
            abort(401);
        }

        $isAdmin = $user->hasLevel(3);
        $employee = $user->employee;

        abort_if(
            ! $isAdmin && $employee === null,
            403,
            'Akun Anda belum terhubung dengan data karyawan.',
        );

        return Inertia::render('leaves/create', [
            'isAdmin' => $isAdmin,
            'employee' => $employee?->load(['department:id,name', 'position:id,name']),
            'employees' => $isAdmin
                ? Employee::query()
                    ->where('status', EmployeeStatus::Active)
                    ->orderBy('name')
                    ->get(['id', 'name', 'employee_number'])
                : [],
            'leaveTypes' => LeaveType::query()
                ->orderBy('name')
                ->get(['id', 'name', 'max_days_per_year', 'requires_attachment']),
        ]);
    }

    public function store(LeaveRequestStoreRequest $request): RedirectResponse
    {
        $user = $request->user();

        if ($user === null) {
            abort(401);
        }

        $data = $request->validated();

        if (! $user->hasLevel(3)) {
            $employee = $user->employee;

            abort_if($employee === null, 403, 'Akun Anda belum terhubung dengan data karyawan.');

            $data['employee_id'] = $employee->id;
        }

        $start = Carbon::parse($data['start_date']);
        $end = Carbon::parse($data['end_date']);

        $data['total_days'] = (int) $start->diffInDays($end) + 1;
        $data['status'] = LeaveStatus::Pending;

        if ($request->hasFile('attachment')) {
            $data['attachment_path'] = $request->file('attachment')->store('leave-attachments', 'public');
        }

        unset($data['attachment']);

        LeaveRequest::query()->create($data);

        $this->toast('success', 'Pengajuan cuti berhasil dikirim.');

        return to_route('leaves.index');
    }

    public function approve(Request $request, LeaveRequest $leaveRequest): RedirectResponse
    {
        Gate::authorize('decide', $leaveRequest);

        if ($leaveRequest->status !== LeaveStatus::Pending) {
            $this->toast('error', 'Pengajuan ini sudah diproses sebelumnya.');

            return back();
        }

        $leaveRequest->update([
            'status' => LeaveStatus::Approved,
            'approved_by' => $request->user()?->id,
            'approved_at' => now(),
            'rejection_reason' => null,
        ]);

        $this->toast('success', 'Pengajuan cuti disetujui.');

        return back();
    }

    public function reject(Request $request, LeaveRequest $leaveRequest): RedirectResponse
    {
        Gate::authorize('decide', $leaveRequest);

        if ($leaveRequest->status !== LeaveStatus::Pending) {
            $this->toast('error', 'Pengajuan ini sudah diproses sebelumnya.');

            return back();
        }

        $data = $request->validate([
            'rejection_reason' => ['required', 'string', 'max:1000'],
        ]);

        $leaveRequest->update([
            'status' => LeaveStatus::Rejected,
            'approved_by' => $request->user()?->id,
            'approved_at' => now(),
            'rejection_reason' => $data['rejection_reason'],
        ]);

        $this->toast('success', 'Pengajuan cuti ditolak.');

        return back();
    }

    public function destroy(LeaveRequest $leaveRequest): RedirectResponse
    {
        Gate::authorize('delete', $leaveRequest);

        if ($leaveRequest->attachment_path !== null) {
            Storage::disk('public')->delete($leaveRequest->attachment_path);
        }

        $leaveRequest->delete();

        $this->toast('success', 'Pengajuan cuti berhasil dihapus.');

        return to_route('leaves.index');
    }

    /**
     * @return array<string, int>
     */
    private function stats(User $user, bool $isAdmin): array
    {
        $query = LeaveRequest::query();

        if (! $isAdmin) {
            $query->where('employee_id', $user->employee?->id);
        }

        return [
            'pending' => (clone $query)->where('status', LeaveStatus::Pending)->count(),
            'approved' => (clone $query)->where('status', LeaveStatus::Approved)->count(),
            'rejected' => (clone $query)->where('status', LeaveStatus::Rejected)->count(),
        ];
    }
}
