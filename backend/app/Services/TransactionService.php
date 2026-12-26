<?php

namespace App\Services;

use App\Models\Customer;
use App\Models\Product;
use App\Models\Transaction;
use App\Models\TransactionItem;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * Shared business logic for creating and updating transaction line items with price snapshots.
 */
class TransactionService
{
    /**
     * Resolve an existing customer or create a new one for kasbon transactions.
     */
    public function resolveKasbonCustomer(?int $customerId, ?string $newCustomerName, ?string $note = null): Customer
    {
        if ($customerId) {
            return Customer::findOrFail($customerId);
        }

        return Customer::create([
            'name' => trim((string) $newCustomerName),
            'note' => $note !== null && trim($note) !== '' ? trim($note) : null,
        ]);
    }
    /**
     * Create line items on a new transaction, grouping duplicate products and enforcing active status.
     *
     * @param  array<int, array{product_id: int, qty: int}>  $items
     */
    public function createInitialItems(Transaction $transaction, array $items): void
    {
        $grouped = $this->groupQuantities($items, sumDuplicates: true);
        $products = $this->loadProducts($grouped->keys());

        foreach ($grouped as $productId => $qty) {
            $product = $products->get($productId);
            $this->assertProductActive($product);

            $this->createItemSnapshot($transaction, $product, $qty);
        }

        $this->recalculateTotal($transaction);
    }

    /**
     * Add, update, or remove (when qty is 0) items on an open transaction.
     * Existing items retain their original price snapshot; new items snapshot the current price.
     *
     * @param  array<int, array{product_id: int, qty: int}>  $items
     */
    public function upsertOpenItems(Transaction $transaction, array $items): void
    {
        $grouped = $this->groupQuantities($items, sumDuplicates: false);
        $existingItems = $transaction->items()->get()->keyBy('product_id');

        $newProductIds = $grouped
            ->filter(fn (int $qty, int $productId) => $qty > 0 && ! $existingItems->has($productId))
            ->keys();

        $newProducts = $newProductIds->isNotEmpty() ? $this->loadProducts($newProductIds) : collect();

        foreach ($grouped as $productId => $qty) {
            /** @var TransactionItem|null $existing */
            $existing = $existingItems->get($productId);

            if ($existing) {
                if ($qty === 0) {
                    $existing->delete();
                } else {
                    $existing->update([
                        'qty' => $qty,
                        'subtotal' => $existing->price_snapshot * $qty,
                    ]);
                }

                continue;
            }

            if ($qty === 0) {
                continue;
            }

            $product = $newProducts->get($productId);
            $this->assertProductActive($product);

            $this->createItemSnapshot($transaction, $product, $qty);
        }

        $this->recalculateTotal($transaction);
    }

    /**
     * Recalculate and persist total_amount from current transaction items.
     */
    public function recalculateTotal(Transaction $transaction): int
    {
        $total = (int) $transaction->items()->sum('subtotal');
        $transaction->total_amount = $total;
        $transaction->save();

        return $total;
    }

    /**
     * @param  array<int, array{product_id: int, qty: int}>  $items
     * @return Collection<int, int>
     */
    private function groupQuantities(array $items, bool $sumDuplicates): Collection
    {
        $grouped = collect();

        foreach ($items as $item) {
            $productId = (int) $item['product_id'];
            $qty = (int) $item['qty'];

            if ($sumDuplicates && $grouped->has($productId)) {
                $grouped->put($productId, $grouped->get($productId) + $qty);
            } else {
                $grouped->put($productId, $qty);
            }
        }

        return $grouped;
    }

    /**
     * @param  Collection<int, int>  $productIds
     * @return Collection<int, Product>
     */
    private function loadProducts(Collection $productIds): Collection
    {
        return Product::whereIn('id', $productIds->all())->get()->keyBy('id');
    }

    private function assertProductActive(?Product $product): void
    {
        if (! $product) {
            throw ValidationException::withMessages([
                'items' => ['Produk tidak ditemukan.'],
            ]);
        }

        if (! $product->is_active) {
            throw ValidationException::withMessages([
                'items' => ["Produk '{$product->name}' sedang nonaktif dan tidak dapat dipesan."],
            ]);
        }
    }

    private function createItemSnapshot(Transaction $transaction, Product $product, int $qty): void
    {
        TransactionItem::create([
            'transaction_id' => $transaction->id,
            'product_id' => $product->id,
            'product_name_snapshot' => $product->name,
            'price_snapshot' => $product->price,
            'qty' => $qty,
            'subtotal' => $product->price * $qty,
        ]);
    }
}
