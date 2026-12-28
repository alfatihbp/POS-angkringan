<?php

namespace App\Services;

use Carbon\Carbon;

/**
 * Resolve report date windows consistently from preset ranges or explicit start/end dates.
 */
class PeriodService
{
    /**
     * @param  array{range?: string|null, start_date?: string|null, end_date?: string|null}  $filters
     * @return array{0: string, 1: Carbon, 2: Carbon}
     */
    public function resolve(array $filters): array
    {
        if (! empty($filters['start_date']) || ! empty($filters['end_date'])) {
            $start = Carbon::parse($filters['start_date'] ?? $filters['end_date'])->startOfDay();
            $end = Carbon::parse($filters['end_date'] ?? $filters['start_date'])->endOfDay();

            return ['custom', $start, $end];
        }

        $range = $filters['range'] ?? 'today';

        return match ($range) {
            '7days' => ['7days', now()->subDays(6)->startOfDay(), now()->endOfDay()],
            'month' => ['month', now()->startOfMonth()->startOfDay(), now()->endOfMonth()->endOfDay()],
            default => ['today', now()->startOfDay(), now()->endOfDay()],
        };
    }
}
