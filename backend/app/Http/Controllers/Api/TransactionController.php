<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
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
     * Open a new customer bill with snapshotted product names and prices.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'customer_name' => ['required', 'string', 'max:255'],
            'guest_count' => ['sometimes', 'integer', 'min:1'],
            'customer_id' => ['nullable', 'integer', 'exists:customers,id'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.qty' => ['required', 'integer', 'min:1'],
        ]);

        $transaction = DB::transaction(function () use ($validated) {
            $transaction = Transaction::create([
                'customer_id' => $validated['customer_id'] ?? null,
                'customer_name' => trim($validated['customer_name']),
                'guest_count' => $validated['guest_count'] ?? 1,
                'status' => 'open',
                'payment_method' => null,
                'total_amount' => 0,
                'paid_at' => null,
            ]);

            $this->transactionService->createInitialItems($transaction, $validated['items']);

            return $transaction->fresh(['items', 'customer:id,name,note']);
        });

        return response()->json([
            'message' => 'Nota baru berhasil dibuat.',
            'data' => $transaction,
        ], 201);
    }

    /**
     * Add, modify, or remove (qty = 0) items on an open bill.
     */
    public function updateItems(Request $request, int $id): JsonResponse
    {
        $itemsPayload = $this->validateItemUpdates($request);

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
    public function pay(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'payment_method' => ['required', 'in:tunai,qris'],
        ]);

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
    public function kasbon(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'customer_id' => ['nullable', 'integer', 'exists:customers,id', 'required_without:new_customer_name'],
            'new_customer_name' => ['nullable', 'string', 'max:255', 'required_without:customer_id'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        if (! empty($validated['customer_id']) && ! empty($validated['new_customer_name'])) {
            throw ValidationException::withMessages([
                'customer_id' => ['Pilih customer yang sudah ada atau buat customer baru, jangan keduanya.'],
            ]);
        }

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

            $customer = ! empty($validated['customer_id'])
                ? Customer::findOrFail($validated['customer_id'])
                : Customer::create([
                    'name' => trim($validated['new_customer_name']),
                    'note' => isset($validated['note']) ? trim($validated['note']) : null,
                ]);

            $total = $this->transactionService->recalculateTotal($transaction);

            $transaction->update([
                'customer_id' => $customer->id,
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

    /**
     * Support both batch { items: [...] } and single-item { product_id, qty } payloads.
     *
     * @return array<int, array{product_id: int, qty: int}>
     */
    private function validateItemUpdates(Request $request): array
    {
        if ($request->has('items')) {
            $validated = $request->validate([
                'items' => ['required', 'array', 'min:1'],
                'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
                'items.*.qty' => ['required', 'integer', 'min:0'],
            ]);

            return $validated['items'];
        }

        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'qty' => ['required', 'integer', 'min:0'],
        ]);

        return [[
            'product_id' => $validated['product_id'],
            'qty' => $validated['qty'],
        ]];
    }
}
