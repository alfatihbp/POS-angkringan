<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\KasbonPayment;
use App\Services\KasbonService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class KasbonController extends Controller
{
    public function __construct(
        private readonly KasbonService $kasbonService,
    ) {}

    /**
     * List all registered customers (useful when selecting a customer for a new kasbon).
     */
    public function allCustomers(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
        ]);

        $query = Customer::query()->orderBy('name');

        if (! empty($validated['search'])) {
            $term = trim($validated['search']);
            $query->where('name', 'like', "%{$term}%");
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    /**
     * List customers whose remaining kasbon debt is greater than 0.
     */
    public function customers(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
        ]);

        $customers = $this->kasbonService->customersWithActiveDebt($validated['search'] ?? null);

        return response()->json([
            'data' => $customers,
        ]);
    }

    /**
     * Show a customer's kasbon bills, payment history, and remaining debt.
     */
    public function showCustomer(int $id): JsonResponse
    {
        $customer = Customer::findOrFail($id);
        $summary = $this->kasbonService->customerDebtSummary($customer);

        $transactions = $customer->transactions()
            ->where('status', 'kasbon')
            ->with('items')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        $payments = $customer->kasbonPayments()
            ->orderByDesc('paid_at')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'customer' => $customer,
            'total_kasbon' => $summary['total_kasbon'],
            'total_paid' => $summary['total_paid'],
            'remaining_debt' => $summary['remaining_debt'],
            'transactions' => $transactions,
            'payments' => $payments,
        ]);
    }

    /**
     * Record a partial installment or full payoff toward a customer's kasbon balance.
     */
    public function pay(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'amount' => ['required', 'integer', 'min:1'],
            'payment_method' => ['required', 'in:tunai,qris'],
        ]);

        $result = DB::transaction(function () use ($id, $validated) {
            $customer = Customer::lockForUpdate()->findOrFail($id);
            $summary = $this->kasbonService->customerDebtSummary($customer);

            if ($summary['remaining_debt'] <= 0) {
                throw ValidationException::withMessages([
                    'amount' => ['Pelanggan ini tidak memiliki sisa utang kasbon.'],
                ]);
            }

            if ($validated['amount'] > $summary['remaining_debt']) {
                throw ValidationException::withMessages([
                    'amount' => [
                        'Nominal pembayaran melebihi sisa utang (Rp '.number_format($summary['remaining_debt'], 0, ',', '.').').',
                    ],
                ]);
            }

            $payment = KasbonPayment::create([
                'customer_id' => $customer->id,
                'amount' => $validated['amount'],
                'payment_method' => $validated['payment_method'],
                'paid_at' => now(),
            ]);

            $updatedSummary = $this->kasbonService->customerDebtSummary($customer);

            return [
                'payment' => $payment,
                'summary' => $updatedSummary,
            ];
        });

        return response()->json([
            'message' => 'Pembayaran kasbon berhasil dicatat.',
            'data' => $result['payment'],
            'total_kasbon' => $result['summary']['total_kasbon'],
            'total_paid' => $result['summary']['total_paid'],
            'remaining_debt' => $result['summary']['remaining_debt'],
        ], 201);
    }
}
