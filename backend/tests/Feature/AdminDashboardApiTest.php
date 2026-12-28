<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Expense;
use App\Models\KasbonPayment;
use App\Models\Product;
use App\Models\Transaction;
use App\Models\TransactionItem;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminDashboardApiTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_kasir_cannot_access_admin_endpoints(): void
    {
        $kasir = User::create([
            'name' => 'Kasir',
            'username' => 'kasir',
            'password' => 'kasir123',
            'role' => 'kasir',
        ]);

        Sanctum::actingAs($kasir);

        $this->getJson('/api/admin/dashboard')->assertStatus(403);
        $this->getJson('/api/admin/history')->assertStatus(403);
    }

    public function test_admin_dashboard_computes_kpis_and_history_accurately(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-27 20:00:00', 'Asia/Jakarta'));

        $admin = User::create([
            'name' => 'Admin',
            'username' => 'admin',
            'password' => 'admin123',
            'role' => 'admin',
        ]);

        $product = Product::create([
            'name' => 'Nasi Bakar',
            'category' => 'makanan',
            'price' => 7000,
            'is_active' => true,
        ]);

        $customer = Customer::create([
            'name' => 'Mas Agus',
            'note' => 'Tetangga',
        ]);

        // 1) Old kasbon from 20 days ago: 20,000 (not in today/7days, still in active_receivables)
        $oldKasbon = new Transaction([
            'customer_id' => $customer->id,
            'customer_name' => 'Mas Agus',
            'guest_count' => 3,
            'status' => 'kasbon',
            'payment_method' => null,
            'total_amount' => 20000,
            'paid_at' => null,
        ]);
        $oldKasbon->created_at = now()->subDays(20);
        $oldKasbon->updated_at = now()->subDays(20);
        $oldKasbon->save();

        // 2) Old kasbon payment 5,000 from 3 days ago (included in 7days/month, NOT today)
        KasbonPayment::create([
            'customer_id' => $customer->id,
            'amount' => 5000,
            'payment_method' => 'tunai',
            'paid_at' => now()->subDays(3),
        ]);

        // 3) Today paid tunai 14,000 (guest_count 2)
        $todayPaidTunai = Transaction::create([
            'customer_name' => 'Rina',
            'guest_count' => 2,
            'status' => 'paid',
            'payment_method' => 'tunai',
            'total_amount' => 14000,
            'paid_at' => now(),
        ]);

        TransactionItem::create([
            'transaction_id' => $todayPaidTunai->id,
            'product_id' => $product->id,
            'product_name_snapshot' => 'Nasi Bakar',
            'price_snapshot' => 7000,
            'qty' => 2,
            'subtotal' => 14000,
        ]);

        // 4) Today paid qris 7,000 (guest_count 1)
        Transaction::create([
            'customer_name' => 'Doni',
            'guest_count' => 1,
            'status' => 'paid',
            'payment_method' => 'qris',
            'total_amount' => 7000,
            'paid_at' => now(),
        ]);

        // 5) Today new kasbon 10,000 (guest_count 2)
        Transaction::create([
            'customer_id' => $customer->id,
            'customer_name' => 'Mas Agus',
            'guest_count' => 2,
            'status' => 'kasbon',
            'payment_method' => null,
            'total_amount' => 10000,
            'paid_at' => null,
        ]);

        // 6) Today kasbon installment paid via QRIS 4,000
        KasbonPayment::create([
            'customer_id' => $customer->id,
            'amount' => 4000,
            'payment_method' => 'qris',
            'paid_at' => now(),
        ]);

        // 7) Today open bill (guest_count 4, total 28,000 -> counts toward visitors, NOT real_income)
        Transaction::create([
            'customer_name' => 'Meja Pojok',
            'guest_count' => 4,
            'status' => 'open',
            'payment_method' => null,
            'total_amount' => 28000,
            'paid_at' => null,
        ]);

        // 8) Today expense 12,000 + expense 3 days ago 8,000 + expense 20 days ago 15,000
        Expense::create([
            'description' => 'Gas LPG',
            'amount' => 12000,
            'category' => 'operasional',
            'expense_date' => now()->toDateString(),
            'created_by' => $admin->id,
        ]);

        Expense::create([
            'description' => 'Es Batu',
            'amount' => 8000,
            'category' => 'belanja',
            'expense_date' => now()->subDays(3)->toDateString(),
            'created_by' => $admin->id,
        ]);

        Expense::create([
            'description' => 'Arang',
            'amount' => 15000,
            'category' => 'belanja',
            'expense_date' => now()->subDays(20)->toDateString(),
            'created_by' => $admin->id,
        ]);

        Sanctum::actingAs($admin);

        // Today check:
        // total_visitors = 2 + 1 + 2 + 4 = 9
        // cash_total = 14,000
        // qris_total = 7,000 + 4,000 = 11,000
        // real_income = 25,000
        // total_expenses = 12,000
        // net_income = 13,000
        // new_kasbon = 10,000
        // active_receivables = (20,000 + 10,000) - (5,000 + 4,000) = 21,000 (global!)
        $this->getJson('/api/admin/dashboard?range=today')
            ->assertOk()
            ->assertJsonPath('total_visitors', 9)
            ->assertJsonPath('cash_total', 14000)
            ->assertJsonPath('qris_total', 11000)
            ->assertJsonPath('real_income', 25000)
            ->assertJsonPath('total_expenses', 12000)
            ->assertJsonPath('net_income', 13000)
            ->assertJsonPath('new_kasbon', 10000)
            ->assertJsonPath('active_receivables', 21000)
            ->assertJsonCount(1, 'daily_recap')
            ->assertJsonPath('daily_recap.0.date', '2026-12-27')
            ->assertJsonPath('daily_recap.0.visitors', 9)
            ->assertJsonPath('daily_recap.0.real_income', 25000)
            ->assertJsonPath('daily_recap.0.total_expenses', 12000)
            ->assertJsonPath('daily_recap.0.net_income', 13000);

        // 7 days check adds the 5,000 tunai kasbon payment and 8,000 expense from 3 days ago
        // daily_recap has 7 entries newest first (2026-12-27 .. 2026-12-21)
        $sevenDaysRes = $this->getJson('/api/admin/dashboard?range=7days')
            ->assertOk()
            ->assertJsonPath('cash_total', 19000)
            ->assertJsonPath('qris_total', 11000)
            ->assertJsonPath('real_income', 30000)
            ->assertJsonPath('total_expenses', 20000)
            ->assertJsonPath('net_income', 10000)
            ->assertJsonPath('active_receivables', 21000)
            ->assertJsonCount(7, 'daily_recap')
            ->assertJsonPath('daily_recap.0.date', '2026-12-27')
            ->assertJsonPath('daily_recap.3.date', '2026-12-24')
            ->assertJsonPath('daily_recap.3.visitors', 0)
            ->assertJsonPath('daily_recap.3.real_income', 5000)
            ->assertJsonPath('daily_recap.3.total_expenses', 8000)
            ->assertJsonPath('daily_recap.3.net_income', -3000)
            ->assertJsonPath('daily_recap.6.date', '2026-12-21');

        $this->assertNotEmpty($sevenDaysRes->json('daily_recap'));

        // Month check includes oldKasbon and old expense (20 days ago, Dec 7 is in same Dec 2026 month!)
        $this->getJson('/api/admin/dashboard?range=month')
            ->assertOk()
            ->assertJsonPath('total_visitors', 12)
            ->assertJsonPath('new_kasbon', 30000)
            ->assertJsonPath('total_expenses', 35000)
            ->assertJsonPath('net_income', -5000)
            ->assertJsonPath('active_receivables', 21000);

        // Custom range for 3 days ago only
        $threeDaysAgo = now()->subDays(3)->toDateString();
        $this->getJson("/api/admin/dashboard?start_date={$threeDaysAgo}&end_date={$threeDaysAgo}")
            ->assertOk()
            ->assertJsonPath('range', 'custom')
            ->assertJsonPath('total_visitors', 0)
            ->assertJsonPath('cash_total', 5000)
            ->assertJsonPath('qris_total', 0)
            ->assertJsonPath('real_income', 5000)
            ->assertJsonPath('total_expenses', 8000)
            ->assertJsonPath('net_income', -3000)
            ->assertJsonPath('new_kasbon', 0)
            ->assertJsonPath('active_receivables', 21000)
            ->assertJsonCount(1, 'daily_recap');

        // History endpoint returns transactions with items and kasbon payments
        $this->getJson('/api/admin/history')
            ->assertOk()
            ->assertJsonCount(5, 'transactions')
            ->assertJsonCount(2, 'kasbon_payments');
    }
}
