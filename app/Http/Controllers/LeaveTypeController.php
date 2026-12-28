<?php

namespace App\Http\Controllers;

use App\Http\Requests\LeaveTypeRequest;
use App\Models\LeaveType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LeaveTypeController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->only(['search']);

        $leaveTypes = LeaveType::query()
            ->withCount('leaveRequests')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where('name', 'like', "%{$search}%"))
            ->orderBy('name')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('leave-types/index', [
            'leaveTypes' => $leaveTypes,
            'filters' => $filters,
        ]);
    }

    public function store(LeaveTypeRequest $request): RedirectResponse
    {
        LeaveType::query()->create($request->validated());

        $this->toast('success', 'Tipe cuti berhasil ditambahkan.');

        return to_route('leave-types.index');
    }

    public function update(LeaveTypeRequest $request, LeaveType $leaveType): RedirectResponse
    {
        $leaveType->update($request->validated());

        $this->toast('success', 'Tipe cuti berhasil diperbarui.');

        return to_route('leave-types.index');
    }

    public function destroy(LeaveType $leaveType): RedirectResponse
    {
        if ($leaveType->leaveRequests()->exists()) {
            $this->toast('error', 'Tipe cuti tidak dapat dihapus karena sudah digunakan.');

            return to_route('leave-types.index');
        }

        $leaveType->delete();

        $this->toast('success', 'Tipe cuti berhasil dihapus.');

        return to_route('leave-types.index');
    }
}
