<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\DateRangeRequest;
use App\Http\Requests\StoreExpenseRequest;
use App\Models\Expense;
use App\Services\PeriodService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ExpenseController extends Controller
{
    public function __construct(
        private readonly PeriodService $periodService,
    ) {}

    /**
     * List expenses within the requested date range, newest first.
     */
    public function index(DateRangeRequest $request): JsonResponse
    {
        [$range, $start, $end] = $this->periodService->resolve($request->validated());

        $expenses = Expense::query()
            ->with('creator:id,name,username')
            ->whereBetween('expense_date', [$start->toDateString(), $end->toDateString()])
            ->orderByDesc('expense_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Expense $expense) => $this->formatExpense($expense));

        return response()->json([
            'range' => $range,
            'start_date' => $start->toDateString(),
            'end_date' => $end->toDateString(),
            'total_expenses' => (int) $expenses->sum('amount'),
            'data' => $expenses,
        ]);
    }

    /**
     * Record a new expense and attribute it to the authenticated user.
     */
    public function store(StoreExpenseRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $expense = Expense::create([
            'description' => trim($validated['description']),
            'amount' => (int) $validated['amount'],
            'category' => isset($validated['category']) && trim($validated['category']) !== ''
                ? trim($validated['category'])
                : null,
            'expense_date' => ! empty($validated['expense_date'])
                ? Carbon::parse($validated['expense_date'])->toDateString()
                : now()->toDateString(),
            'created_by' => $request->user()->id,
        ]);

        $expense->load('creator:id,name,username');

        return response()->json([
            'message' => 'Pengeluaran berhasil dicatat.',
            'data' => $this->formatExpense($expense),
        ], 201);
    }

    /**
     * Delete an expense entry (admin can delete any; kasir can delete today's entries only).
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $expense = Expense::findOrFail($id);
        $user = $request->user();

        if ($user->role !== 'admin' && $expense->expense_date !== now()->toDateString()) {
            return response()->json([
                'message' => 'Kasir hanya dapat menghapus pengeluaran hari ini.',
            ], 403);
        }

        $expense->delete();

        return response()->json([
            'message' => 'Pengeluaran berhasil dihapus.',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatExpense(Expense $expense): array
    {
        return [
            'id' => $expense->id,
            'description' => $expense->description,
            'amount' => $expense->amount,
            'category' => $expense->category,
            'expense_date' => $expense->expense_date,
            'created_by' => $expense->created_by,
            'created_by_name' => $expense->creator?->name,
            'created_at' => $expense->created_at,
            'updated_at' => $expense->updated_at,
        ];
    }
}
