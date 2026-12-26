<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\KasbonPayment;
use App\Models\Transaction;
use App\Services\KasbonService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminController extends Controller
{
    public function __construct(
        private readonly KasbonService $kasbonService,
    ) {}

    /**
     * Return the 4 core owner KPIs for the selected date range plus global active receivables.
     */
    public function dashboard(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'range' => ['nullable', 'in:today,7days,month'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
        ]);

        [$range, $start, $end] = $this->resolvePeriod($validated);

        $totalVisitors = (int) Transaction::query()
            ->whereBetween('created_at', [$start, $end])
            ->sum('guest_count');

        $paidCash = (int) Transaction::query()
            ->where('status', 'paid')
            ->where('payment_method', 'tunai')
            ->whereBetween('paid_at', [$start, $end])
            ->sum('total_amount');

        $paidQris = (int) Transaction::query()
            ->where('status', 'paid')
            ->where('payment_method', 'qris')
            ->whereBetween('paid_at', [$start, $end])
            ->sum('total_amount');

        $kasbonCash = (int) KasbonPayment::query()
            ->where('payment_method', 'tunai')
            ->whereBetween('paid_at', [$start, $end])
            ->sum('amount');

        $kasbonQris = (int) KasbonPayment::query()
            ->where('payment_method', 'qris')
            ->whereBetween('paid_at', [$start, $end])
            ->sum('amount');

        $cashTotal = $paidCash + $kasbonCash;
        $qrisTotal = $paidQris + $kasbonQris;
        $realIncome = $cashTotal + $qrisTotal;

        $newKasbon = (int) Transaction::query()
            ->where('status', 'kasbon')
            ->whereBetween('created_at', [$start, $end])
            ->sum('total_amount');

        $activeReceivables = $this->kasbonService->totalActiveReceivables();

        return response()->json([
            'range' => $range,
            'start_date' => $start->toDateString(),
            'end_date' => $end->toDateString(),
            'total_visitors' => $totalVisitors,
            'real_income' => $realIncome,
            'cash_total' => $cashTotal,
            'qris_total' => $qrisTotal,
            'new_kasbon' => $newKasbon,
            'active_receivables' => $activeReceivables,
        ]);
    }

    /**
     * Return recent transactions (with line items) and kasbon installment payment logs.
     */
    public function history(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'in:open,paid,kasbon'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:500'],
        ]);

        $limit = $validated['limit'] ?? 100;

        $transactionsQuery = Transaction::query()
            ->with(['items', 'customer:id,name,note'])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if (! empty($validated['status'])) {
            $transactionsQuery->where('status', $validated['status']);
        }

        $transactions = $transactionsQuery->limit($limit)->get();

        $kasbonPayments = KasbonPayment::query()
            ->with('customer:id,name,note')
            ->orderByDesc('paid_at')
            ->orderByDesc('id')
            ->limit($limit)
            ->get();

        return response()->json([
            'transactions' => $transactions,
            'kasbon_payments' => $kasbonPayments,
        ]);
    }

    /**
     * Resolve start/end Carbon timestamps from explicit dates or preset range.
     *
     * @param  array<string, mixed>  $validated
     * @return array{0: string, 1: Carbon, 2: Carbon}
     */
    private function resolvePeriod(array $validated): array
    {
        if (! empty($validated['start_date']) || ! empty($validated['end_date'])) {
            $start = Carbon::parse($validated['start_date'] ?? $validated['end_date'])->startOfDay();
            $end = Carbon::parse($validated['end_date'] ?? $validated['start_date'])->endOfDay();

            return ['custom', $start, $end];
        }

        $range = $validated['range'] ?? 'today';

        return match ($range) {
            '7days' => ['7days', now()->subDays(6)->startOfDay(), now()->endOfDay()],
            'month' => ['month', now()->startOfMonth()->startOfDay(), now()->endOfMonth()->endOfDay()],
            default => ['today', now()->startOfDay(), now()->endOfDay()],
        };
    }
}
