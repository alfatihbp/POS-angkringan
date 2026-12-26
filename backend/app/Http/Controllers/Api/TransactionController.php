<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\KasbonTransactionRequest;
use App\Http\Requests\PayTransactionRequest;
use App\Http\Requests\StoreTransactionRequest;
use App\Http\Requests\UpdateTransactionItemsRequest;
use App\Models\Transaction;
use App\Services\TransactionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TransactionController extends Controller
{
    public function __construct(
        private readonly TransactionService $transactionService,
    ) {}

    /**
     * List transactions, optionally filtered by status (e.g. open bills).
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'in:open,paid,kasbon'],
        ]);

        $query = Transaction::query()
            ->with(['items', 'customer:id,name,note'])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    /**
     * Create a transaction as open bill, direct paid, or direct kasbon with snapshotted item prices.
     */
    public function store(StoreTransactionRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $status = $validated['status'] ?? 'open';

        $transaction = DB::transaction(function () use ($validated, $status) {
            $customerId = $validated['customer_id'] ?? null;
            $rawCustomerName = trim((string) ($validated['customer_name'] ?? ''));

            if ($status === 'kasbon') {
                $customer = $this->transactionService->resolveKasbonCustomer(
                    $customerId,
                    $validated['new_customer_name'] ?? null,
                    $validated['note'] ?? null,
                );
                $customerId = $customer->id;
                $customerName = $customer->name;
            } else {
                $customerName = $rawCustomerName !== '' ? $rawCustomerName : 'Pelanggan Umum';
            }

            $transaction = Transaction::create([
                'customer_id' => $customerId,
                'customer_name' => $customerName,
                'guest_count' => $validated['guest_count'] ?? 1,
                'status' => $status,
                'payment_method' => $status === 'paid' ? $validated['payment_method'] : null,
                'total_amount' => 0,
                'paid_at' => $status === 'paid' ? now() : null,
            ]);

            $this->transactionService->createInitialItems($transaction, $validated['items']);

            return $transaction->fresh(['items', 'customer:id,name,note']);
        });

        $message = match ($status) {
            'paid' => 'Transaksi berhasil dibayar.',
            'kasbon' => 'Transaksi berhasil dicatat ke kasbon.',
            default => 'Nota baru berhasil dibuat.',
        };

        return response()->json([
            'message' => $message,
            'data' => $transaction,
        ], 201);
    }

    /**
     * Add, modify, or remove (qty = 0) items on an open bill.
     */
    public function updateItems(UpdateTransactionItemsRequest $request, int $id): JsonResponse
    {
        $itemsPayload = $request->normalizedItems();

        $transaction = DB::transaction(function () use ($id, $itemsPayload) {
            $transaction = Transaction::lockForUpdate()->findOrFail($id);

            if ($transaction->status !== 'open') {
                throw ValidationException::withMessages([
                    'status' => ['Hanya nota berstatus open yang dapat diubah.'],
                ]);
            }

            $this->transactionService->upsertOpenItems($transaction, $itemsPayload);

            return $transaction->fresh(['items', 'customer:id,name,note']);
        });

        return response()->json([
            'message' => 'Item nota berhasil diperbarui.',
            'data' => $transaction,
        ]);
    }

    /**
     * Settle an open bill immediately via tunai or qris.
     */
    public function pay(PayTransactionRequest $request, int $id): JsonResponse
    {
        $validated = $request->validated();

        $transaction = DB::transaction(function () use ($id, $validated) {
            $transaction = Transaction::lockForUpdate()->findOrFail($id);

            if ($transaction->status !== 'open') {
                throw ValidationException::withMessages([
                    'status' => ['Hanya nota berstatus open yang dapat dibayar.'],
                ]);
            }

            if (! $transaction->items()->exists()) {
                throw ValidationException::withMessages([
                    'items' => ['Nota tidak memiliki item untuk dibayar.'],
                ]);
            }

            $total = $this->transactionService->recalculateTotal($transaction);

            $transaction->update([
                'status' => 'paid',
                'payment_method' => $validated['payment_method'],
                'total_amount' => $total,
                'paid_at' => now(),
            ]);

            return $transaction->fresh(['items', 'customer:id,name,note']);
        });

        return response()->json([
            'message' => 'Pembayaran nota berhasil dicatat.',
            'data' => $transaction,
        ]);
    }

    /**
     * Move an open bill to kasbon, linking an existing customer or creating a new one.
     */
    public function kasbon(KasbonTransactionRequest $request, int $id): JsonResponse
    {
        $validated = $request->validated();

        $transaction = DB::transaction(function () use ($id, $validated) {
            $transaction = Transaction::lockForUpdate()->findOrFail($id);

            if ($transaction->status !== 'open') {
                throw ValidationException::withMessages([
                    'status' => ['Hanya nota berstatus open yang dapat dimasukkan ke kasbon.'],
                ]);
            }

            if (! $transaction->items()->exists()) {
                throw ValidationException::withMessages([
                    'items' => ['Nota kosong tidak dapat dijadikan kasbon.'],
                ]);
            }

            $customer = $this->transactionService->resolveKasbonCustomer(
                $validated['customer_id'] ?? null,
                $validated['new_customer_name'] ?? null,
                $validated['note'] ?? null,
            );

            $total = $this->transactionService->recalculateTotal($transaction);

            $transaction->update([
                'customer_id' => $customer->id,
                'customer_name' => $customer->name,
                'status' => 'kasbon',
                'payment_method' => null,
                'total_amount' => $total,
                'paid_at' => null,
            ]);

            return $transaction->fresh(['items', 'customer:id,name,note']);
        });

        return response()->json([
            'message' => 'Nota berhasil dipindahkan ke kasbon.',
            'data' => $transaction,
        ]);
    }
}
