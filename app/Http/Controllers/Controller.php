<?php

namespace App\Http\Controllers;

use App\Enums\HasLabel;
use BackedEnum;
use Inertia\Inertia;

abstract class Controller
{
    /**
     * Map enum cases to value/label options for the frontend.
     *
     * @param  array<int, BackedEnum&HasLabel>  $cases
     * @return array<int, array{value: string|int, label: string}>
     */
    protected function enumOptions(array $cases): array
    {
        return array_map(
            fn (BackedEnum&HasLabel $case): array => [
                'value' => $case->value,
                'label' => $case->label(),
            ],
            $cases,
        );
    }

    /**
     * Flash a toast notification for the next Inertia response.
     */
    protected function toast(string $type, string $message): void
    {
        Inertia::flash('toast', [
            'type' => $type,
            'message' => $message,
        ]);
    }
}
