<?php

namespace App\Http\Controllers;

use App\Http\Requests\DepartmentRequest;
use App\Models\Branch;
use App\Models\Department;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DepartmentController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->only(['search', 'branch_id']);

        $departments = Department::query()
            ->with('branch:id,name')
            ->withCount(['employees', 'positions'])
            ->when($filters['search'] ?? null, function ($query, string $search): void {
                $query->where(function ($query) use ($search): void {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhereHas('branch', fn ($query) => $query->where('name', 'like', "%{$search}%"));
                });
            })
            ->when($filters['branch_id'] ?? null, fn ($query, $branchId) => $query->where('branch_id', $branchId))
            ->latest('id')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('departments/index', [
            'departments' => $departments,
            'filters' => $filters,
            'branches' => Branch::query()->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(DepartmentRequest $request): RedirectResponse
    {
        Department::query()->create($request->validated());

        $this->toast('success', 'Divisi berhasil ditambahkan.');

        return to_route('departments.index');
    }

    public function update(DepartmentRequest $request, Department $department): RedirectResponse
    {
        $department->update($request->validated());

        $this->toast('success', 'Divisi berhasil diperbarui.');

        return to_route('departments.index');
    }

    public function destroy(Department $department): RedirectResponse
    {
        $department->delete();

        $this->toast('success', 'Divisi berhasil dihapus.');

        return to_route('departments.index');
    }
}
