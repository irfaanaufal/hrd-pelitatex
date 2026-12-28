<?php

namespace App\Http\Controllers;

use App\Http\Requests\PositionRequest;
use App\Models\Branch;
use App\Models\Department;
use App\Models\Position;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PositionController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->only(['search', 'branch_id', 'department_id']);

        $positions = Position::query()
            ->with([
                'department:id,branch_id,name',
                'department.branch:id,name',
            ])
            ->withCount('employees')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where('name', 'like', "%{$search}%"))
            ->when($filters['branch_id'] ?? null, fn ($query, $branchId) => $query->whereHas(
                'department',
                fn ($query) => $query->where('branch_id', $branchId),
            ))
            ->when($filters['department_id'] ?? null, fn ($query, $departmentId) => $query->where('department_id', $departmentId))
            ->latest('id')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('positions/index', [
            'positions' => $positions,
            'filters' => $filters,
            'branches' => Branch::query()->orderBy('name')->get(['id', 'name']),
            'departments' => Department::query()->orderBy('name')->get(['id', 'branch_id', 'name']),
        ]);
    }

    public function store(PositionRequest $request): RedirectResponse
    {
        Position::query()->create($request->safe()->only(['department_id', 'name']));

        $this->toast('success', 'Jabatan berhasil ditambahkan.');

        return to_route('positions.index');
    }

    public function update(PositionRequest $request, Position $position): RedirectResponse
    {
        $position->update($request->safe()->only(['department_id', 'name']));

        $this->toast('success', 'Jabatan berhasil diperbarui.');

        return to_route('positions.index');
    }

    public function destroy(Position $position): RedirectResponse
    {
        $position->delete();

        $this->toast('success', 'Jabatan berhasil dihapus.');

        return to_route('positions.index');
    }
}
