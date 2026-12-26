<?php

namespace App\Services;

use App\Models\Customer;
use Illuminate\Support\Collection;

/**
 * Authoritative kasbon debt and active receivables calculations.
 * Debt formula: SUM(transactions.total_amount where status = 'kasbon') - SUM(kasbon_payments.amount).
 */
class KasbonService
{
    /**
     * Return customers with remaining kasbon debt > 0.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function customersWithActiveDebt(?string $search = null): Collection
    {
        $query = Customer::query()
            ->withSum(['transactions as total_kasbon' => fn ($q) => $q->where('status', 'kasbon')], 'total_amount')
            ->withSum('kasbonPayments as total_paid', 'amount')
            ->withCount(['transactions as kasbon_transactions_count' => fn ($q) => $q->where('status', 'kasbon')]);

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $query->where('name', 'like', "%{$term}%");
        }

        return $query
            ->get()
            ->map(function (Customer $customer): array {
                $totalKasbon = (int) ($customer->total_kasbon ?? 0);
                $totalPaid = (int) ($customer->total_paid ?? 0);
                $remainingDebt = $totalKasbon - $totalPaid;

                return [
                    'id' => $customer->id,
                    'name' => $customer->name,
                    'note' => $customer->note,
                    'total_kasbon' => $totalKasbon,
                    'total_paid' => $totalPaid,
                    'remaining_debt' => $remainingDebt,
                    'kasbon_transactions_count' => (int) ($customer->kasbon_transactions_count ?? 0),
                    'created_at' => $customer->created_at,
                    'updated_at' => $customer->updated_at,
                ];
            })
            ->filter(fn (array $row): bool => $row['remaining_debt'] > 0)
            ->sortByDesc('remaining_debt')
            ->values();
    }

    /**
     * Sum active remaining debt across all customers with unpaid kasbon balances.
     */
    public function totalActiveReceivables(): int
    {
        return (int) $this->customersWithActiveDebt()->sum('remaining_debt');
    }

    /**
     * Compute debt totals directly for a single customer (safe inside locked DB transactions).
     *
     * @return array{total_kasbon: int, total_paid: int, remaining_debt: int}
     */
    public function customerDebtSummary(Customer $customer): array
    {
        $totalKasbon = (int) $customer->transactions()
            ->where('status', 'kasbon')
            ->sum('total_amount');

        $totalPaid = (int) $customer->kasbonPayments()->sum('amount');

        return [
            'total_kasbon' => $totalKasbon,
            'total_paid' => $totalPaid,
            'remaining_debt' => max(0, $totalKasbon - $totalPaid),
        ];
    }
}
