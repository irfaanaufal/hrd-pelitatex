<?php

namespace App\Http\Controllers;

use App\Http\Requests\BranchRequest;
use App\Models\Branch;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BranchController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->only(['search']);

        $branches = Branch::query()
            ->withCount('employees')
            ->when($filters['search'] ?? null, function ($query, string $search): void {
                $query->where(function ($query) use ($search): void {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('address', 'like', "%{$search}%");
                });
            })
            ->latest('id')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('branches/index', [
            'branches' => $branches,
            'filters' => $filters,
        ]);
    }

    public function store(BranchRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $data['check_in_time'] = $this->normalizeTime((string) $data['check_in_time']);
        $data['check_out_time'] = $this->normalizeTime((string) $data['check_out_time']);

        Branch::query()->create($data);

        $this->toast('success', 'Toko berhasil ditambahkan.');

        return to_route('branches.index');
    }

    public function update(BranchRequest $request, Branch $branch): RedirectResponse
    {
        $data = $request->validated();
        $data['check_in_time'] = $this->normalizeTime((string) $data['check_in_time']);
        $data['check_out_time'] = $this->normalizeTime((string) $data['check_out_time']);

        $branch->update($data);

        $this->toast('success', 'Toko berhasil diperbarui.');

        return to_route('branches.index');
    }

    public function destroy(Branch $branch): RedirectResponse
    {
        $branch->delete();

        $this->toast('success', 'Toko berhasil dihapus.');

        return to_route('branches.index');
    }

    private function normalizeTime(string $time): string
    {
        return strlen($time) === 5 ? $time.':00' : $time;
    }
}
