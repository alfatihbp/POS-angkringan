<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TransactionAndKasbonApiTest extends TestCase
{
    use RefreshDatabase;

    private User $kasir;

    private Product $gorengan;

    private Product $jahe;

    private Product $inactiveSnack;

    protected function setUp(): void
    {
        parent::setUp();

        $this->kasir = User::create([
            'name' => 'Kasir',
            'username' => 'kasir',
            'password' => 'kasir123',
            'role' => 'kasir',
        ]);

        $this->gorengan = Product::create([
            'name' => 'Gorengan',
            'category' => 'makanan',
            'price' => 1000,
            'is_active' => true,
        ]);

        $this->jahe = Product::create([
            'name' => 'Jahe',
            'category' => 'minuman',
            'price' => 4000,
            'is_active' => true,
        ]);

        $this->inactiveSnack = Product::create([
            'name' => 'Rempeyek Habis',
            'category' => 'snack',
            'price' => 2500,
            'is_active' => false,
        ]);

        Sanctum::actingAs($this->kasir);
    }

    public function test_open_bill_lifecycle_snapshots_prices_and_pays(): void
    {
        // Reject inactive product on create
        $this->postJson('/api/transactions', [
            'customer_name' => 'Budi',
            'guest_count' => 2,
            'items' => [
                ['product_id' => $this->inactiveSnack->id, 'qty' => 1],
            ],
        ])->assertStatus(422);

        // Create open bill
        $createRes = $this->postJson('/api/transactions', [
            'customer_name' => 'Mas Budi',
            'guest_count' => 2,
            'items' => [
                ['product_id' => $this->gorengan->id, 'qty' => 3],
                ['product_id' => $this->gorengan->id, 'qty' => 2],
            ],
        ]);

        $createRes->assertCreated()
            ->assertJsonPath('data.status', 'open')
            ->assertJsonPath('data.guest_count', 2)
            ->assertJsonPath('data.total_amount', 5000)
            ->assertJsonPath('data.items.0.product_name_snapshot', 'Gorengan')
            ->assertJsonPath('data.items.0.price_snapshot', 1000)
            ->assertJsonPath('data.items.0.qty', 5)
            ->assertJsonPath('data.items.0.subtotal', 5000);

        $txId = $createRes->json('data.id');

        // Raise product price after bill opened: existing item keeps 1000 snapshot, new item gets current price
        $this->gorengan->update(['price' => 1500]);
        $this->jahe->update(['price' => 4500]);

        $updateRes = $this->postJson("/api/transactions/{$txId}/items", [
            'items' => [
                ['product_id' => $this->gorengan->id, 'qty' => 4],
                ['product_id' => $this->jahe->id, 'qty' => 2],
            ],
        ]);

        $updateRes->assertOk()
            ->assertJsonPath('data.total_amount', 13000); // 4*1000 + 2*4500

        // Remove Jahe by setting qty = 0 via single-item payload
        $removeRes = $this->postJson("/api/transactions/{$txId}/items", [
            'product_id' => $this->jahe->id,
            'qty' => 0,
        ]);

        $removeRes->assertOk()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.total_amount', 4000);

        // Appears in open bills list
        $this->getJson('/api/transactions?status=open')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        // Pay via QRIS
        $payRes = $this->postJson("/api/transactions/{$txId}/pay", [
            'payment_method' => 'qris',
        ]);

        $payRes->assertOk()
            ->assertJsonPath('data.status', 'paid')
            ->assertJsonPath('data.payment_method', 'qris')
            ->assertJsonPath('data.total_amount', 4000);

        $this->assertNotNull($payRes->json('data.paid_at'));

        // Cannot modify items on paid bill
        $this->postJson("/api/transactions/{$txId}/items", [
            'product_id' => $this->gorengan->id,
            'qty' => 1,
        ])->assertStatus(422);

        // Open bills list is now empty
        $this->getJson('/api/transactions?status=open')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_kasbon_creation_installments_and_overpayment_guard(): void
    {
        // Bill 1 -> create new customer
        $bill1 = $this->postJson('/api/transactions', [
            'customer_name' => 'Pak Joko',
            'guest_count' => 1,
            'items' => [
                ['product_id' => $this->jahe->id, 'qty' => 2], // 8000
                ['product_id' => $this->gorengan->id, 'qty' => 2], // 2000
            ],
        ])->assertCreated()->json('data.id');

        $kasbon1 = $this->postJson("/api/transactions/{$bill1}/kasbon", [
            'new_customer_name' => 'Joko Motor',
            'note' => 'Bengkel sebelah',
        ]);

        $kasbon1->assertOk()
            ->assertJsonPath('data.status', 'kasbon')
            ->assertJsonPath('data.customer.name', 'Joko Motor');

        $customerId = $kasbon1->json('data.customer_id');

        // Bill 2 -> attach to existing customer
        $bill2 = $this->postJson('/api/transactions', [
            'customer_name' => 'Joko lagi',
            'guest_count' => 1,
            'items' => [
                ['product_id' => $this->gorengan->id, 'qty' => 5], // 5000
            ],
        ])->assertCreated()->json('data.id');

        $this->postJson("/api/transactions/{$bill2}/kasbon", [
            'customer_id' => $customerId,
        ])->assertOk();

        // Settled customer should NOT appear in active kasbon list
        Customer::create(['name' => 'Lunas Man', 'note' => null]);

        $this->getJson('/api/kasbon/customers')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $customerId)
            ->assertJsonPath('data.0.total_kasbon', 15000)
            ->assertJsonPath('data.0.total_paid', 0)
            ->assertJsonPath('data.0.remaining_debt', 15000);

        // Partial payment 6000
        $this->postJson("/api/kasbon/customers/{$customerId}/pay", [
            'amount' => 6000,
            'payment_method' => 'tunai',
        ])->assertCreated()
            ->assertJsonPath('remaining_debt', 9000);

        // Overpayment 10000 (> 9000) rejected
        $this->postJson("/api/kasbon/customers/{$customerId}/pay", [
            'amount' => 10000,
            'payment_method' => 'qris',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['amount']);

        // Detail endpoint shows 2 bills, 1 payment, remaining 9000
        $this->getJson("/api/kasbon/customers/{$customerId}")
            ->assertOk()
            ->assertJsonPath('total_kasbon', 15000)
            ->assertJsonPath('total_paid', 6000)
            ->assertJsonPath('remaining_debt', 9000)
            ->assertJsonCount(2, 'transactions')
            ->assertJsonCount(1, 'payments');

        // Pay off remaining 9000
        $this->postJson("/api/kasbon/customers/{$customerId}/pay", [
            'amount' => 9000,
            'payment_method' => 'qris',
        ])->assertCreated()
            ->assertJsonPath('remaining_debt', 0);

        // Now active kasbon customers list is empty
        $this->getJson('/api/kasbon/customers')
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_direct_paid_transaction_defaults_customer_name_and_requires_payment_method(): void
    {
        // Paid without payment_method -> 422
        $this->postJson('/api/transactions', [
            'status' => 'paid',
            'items' => [
                ['product_id' => $this->gorengan->id, 'qty' => 2],
            ],
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['payment_method']);

        // Paid with empty/null customer_name -> defaults to "Pelanggan Umum" and guest_count = 1
        $res = $this->postJson('/api/transactions', [
            'status' => 'paid',
            'payment_method' => 'tunai',
            'customer_name' => null,
            'items' => [
                ['product_id' => $this->gorengan->id, 'qty' => 3], // 3000
                ['product_id' => $this->jahe->id, 'qty' => 1], // 4000
            ],
        ]);

        $res->assertCreated()
            ->assertJsonPath('data.status', 'paid')
            ->assertJsonPath('data.customer_name', 'Pelanggan Umum')
            ->assertJsonPath('data.guest_count', 1)
            ->assertJsonPath('data.payment_method', 'tunai')
            ->assertJsonPath('data.total_amount', 7000)
            ->assertJsonCount(2, 'data.items');

        $this->assertNotNull($res->json('data.paid_at'));

        // Paid with custom customer_name and guest_count
        $customRes = $this->postJson('/api/transactions', [
            'status' => 'paid',
            'payment_method' => 'qris',
            'customer_name' => 'Mbak Sari',
            'guest_count' => 3,
            'items' => [
                ['product_id' => $this->jahe->id, 'qty' => 2], // 8000
            ],
        ]);

        $customRes->assertCreated()
            ->assertJsonPath('data.customer_name', 'Mbak Sari')
            ->assertJsonPath('data.guest_count', 3)
            ->assertJsonPath('data.payment_method', 'qris')
            ->assertJsonPath('data.total_amount', 8000);
    }

    public function test_direct_kasbon_transaction_creates_or_links_customer_and_rolls_back_on_error(): void
    {
        // Kasbon without customer_id or new_customer_name -> 422
        $this->postJson('/api/transactions', [
            'status' => 'kasbon',
            'items' => [
                ['product_id' => $this->gorengan->id, 'qty' => 1],
            ],
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['customer_id']);

        // Rollback check: inactive item must also roll back new customer creation
        $this->postJson('/api/transactions', [
            'status' => 'kasbon',
            'new_customer_name' => 'Pelanggan Gagal',
            'items' => [
                ['product_id' => $this->inactiveSnack->id, 'qty' => 1],
            ],
        ])->assertStatus(422);

        $this->assertDatabaseMissing('customers', ['name' => 'Pelanggan Gagal']);

        // Direct kasbon with new customer
        $newKasbonRes = $this->postJson('/api/transactions', [
            'status' => 'kasbon',
            'new_customer_name' => 'Bang Anton',
            'note' => 'Kios pulsa',
            'guest_count' => 2,
            'items' => [
                ['product_id' => $this->jahe->id, 'qty' => 2], // 8000
            ],
        ]);

        $newKasbonRes->assertCreated()
            ->assertJsonPath('data.status', 'kasbon')
            ->assertJsonPath('data.customer_name', 'Bang Anton')
            ->assertJsonPath('data.guest_count', 2)
            ->assertJsonPath('data.payment_method', null)
            ->assertJsonPath('data.paid_at', null)
            ->assertJsonPath('data.total_amount', 8000)
            ->assertJsonPath('data.customer.name', 'Bang Anton');

        $customerId = $newKasbonRes->json('data.customer_id');

        // Direct kasbon with existing customer_id overrides/sets customer_name to that customer's name
        $existingKasbonRes = $this->postJson('/api/transactions', [
            'status' => 'kasbon',
            'customer_id' => $customerId,
            'customer_name' => 'Nama Sementara',
            'items' => [
                ['product_id' => $this->gorengan->id, 'qty' => 4], // 4000
            ],
        ]);

        $existingKasbonRes->assertCreated()
            ->assertJsonPath('data.status', 'kasbon')
            ->assertJsonPath('data.customer_id', $customerId)
            ->assertJsonPath('data.customer_name', 'Bang Anton')
            ->assertJsonPath('data.total_amount', 4000);

        // Verify accumulated debt in kasbon summary
        $this->getJson('/api/kasbon/customers')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $customerId)
            ->assertJsonPath('data.0.remaining_debt', 12000);
    }
}
