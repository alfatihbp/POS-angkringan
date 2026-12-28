<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\DateRangeRequest;
use App\Models\Expense;
use App\Models\KasbonPayment;
use App\Models\Transaction;
use App\Services\KasbonService;
use App\Services\PeriodService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class AdminController extends Controller
{
    public function __construct(
        private readonly KasbonService $kasbonService,
        private readonly PeriodService $periodService,
    ) {}

    /**
     * Return KPIs (including expenses & net income) and daily breakdown for the selected period.
     */
    public function dashboard(DateRangeRequest $request): JsonResponse
    {
        [$range, $start, $end] = $this->periodService->resolve($request->validated());

        $createdTransactions = Transaction::query()
            ->whereBetween('created_at', [$start, $end])
            ->get(['guest_count', 'status', 'total_amount', 'created_at']);

        $paidTransactions = Transaction::query()
            ->where('status', 'paid')
            ->whereBetween('paid_at', [$start, $end])
            ->get(['payment_method', 'total_amount', 'paid_at']);

        $kasbonPayments = KasbonPayment::query()
            ->whereBetween('paid_at', [$start, $end])
            ->get(['payment_method', 'amount', 'paid_at']);

        $expenses = Expense::query()
            ->whereBetween('expense_date', [$start->toDateString(), $end->toDateString()])
            ->get(['amount', 'expense_date']);

        $totalVisitors = (int) $createdTransactions->sum('guest_count');
        $newKasbon = (int) $createdTransactions->where('status', 'kasbon')->sum('total_amount');

        $cashTotal = (int) $paidTransactions->where('payment_method', 'tunai')->sum('total_amount')
            + (int) $kasbonPayments->where('payment_method', 'tunai')->sum('amount');

        $qrisTotal = (int) $paidTransactions->where('payment_method', 'qris')->sum('total_amount')
            + (int) $kasbonPayments->where('payment_method', 'qris')->sum('amount');

        $realIncome = $cashTotal + $qrisTotal;
        $totalExpenses = (int) $expenses->sum('amount');
        $netIncome = $realIncome - $totalExpenses;
        $activeReceivables = $this->kasbonService->totalActiveReceivables();

        $dailyRecap = $this->buildDailyRecap(
            $start,
            $end,
            $createdTransactions,
            $paidTransactions,
            $kasbonPayments,
            $expenses,
        );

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
            'total_expenses' => $totalExpenses,
            'net_income' => $netIncome,
            'daily_recap' => $dailyRecap,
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
     * Aggregate visitors, real income, expenses, and net income per day (newest date first).
     *
     * @param  Collection<int, Transaction>  $createdTransactions
     * @param  Collection<int, Transaction>  $paidTransactions
     * @param  Collection<int, KasbonPayment>  $kasbonPayments
     * @param  Collection<int, Expense>  $expenses
     * @return array<int, array{date: string, visitors: int, real_income: int, total_expenses: int, net_income: int}>
     */
    private function buildDailyRecap(
        Carbon $start,
        Carbon $end,
        Collection $createdTransactions,
        Collection $paidTransactions,
        Collection $kasbonPayments,
        Collection $expenses,
    ): array {
        $tz = config('app.timezone', 'Asia/Jakarta');
        $byDate = [];

        $startDay = $start->copy()->startOfDay();
        $endDay = $end->copy()->startOfDay();

        if ($startDay->diffInDays($endDay) <= 366) {
            $cursor = $endDay->copy();
            while ($cursor->gte($startDay)) {
                $date = $cursor->toDateString();
                $byDate[$date] = $this->emptyDailyRow($date);
                $cursor->subDay();
            }
        }

        foreach ($createdTransactions as $tx) {
            $date = $tx->created_at->timezone($tz)->toDateString();
            $byDate[$date] ??= $this->emptyDailyRow($date);
            $byDate[$date]['visitors'] += (int) $tx->guest_count;
        }

        foreach ($paidTransactions as $tx) {
            if (! $tx->paid_at) {
                continue;
            }
            $date = $tx->paid_at->timezone($tz)->toDateString();
            $byDate[$date] ??= $this->emptyDailyRow($date);
            $byDate[$date]['real_income'] += (int) $tx->total_amount;
        }

        foreach ($kasbonPayments as $payment) {
            if (! $payment->paid_at) {
                continue;
            }
            $date = $payment->paid_at->timezone($tz)->toDateString();
            $byDate[$date] ??= $this->emptyDailyRow($date);
            $byDate[$date]['real_income'] += (int) $payment->amount;
        }

        foreach ($expenses as $expense) {
            $date = (string) $expense->expense_date;
            $byDate[$date] ??= $this->emptyDailyRow($date);
            $byDate[$date]['total_expenses'] += (int) $expense->amount;
        }

        krsort($byDate);

        foreach ($byDate as $date => $row) {
            $byDate[$date]['net_income'] = $row['real_income'] - $row['total_expenses'];
        }

        return array_values($byDate);
    }

    /**
     * @return array{date: string, visitors: int, real_income: int, total_expenses: int, net_income: int}
     */
    private function emptyDailyRow(string $date): array
    {
        return [
            'date' => $date,
            'visitors' => 0,
            'real_income' => 0,
            'total_expenses' => 0,
            'net_income' => 0,
        ];
    }
}
