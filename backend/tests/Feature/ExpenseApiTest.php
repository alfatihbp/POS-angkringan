<?php

namespace Tests\Feature;

use App\Models\Expense;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ExpenseApiTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_kasir_and_admin_can_record_filter_and_delete_expenses_with_date_rules(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-28 21:00:00', 'Asia/Jakarta'));

        $admin = User::create([
            'name' => 'Admin Pemilik',
            'username' => 'admin',
            'password' => 'admin123',
            'role' => 'admin',
        ]);

        $kasir = User::create([
            'name' => 'Kasir Malam',
            'username' => 'kasir',
            'password' => 'kasir123',
            'role' => 'kasir',
        ]);

        $this->getJson('/api/expenses')->assertStatus(401);

        Sanctum::actingAs($kasir);

        // Validation guards
        $this->postJson('/api/expenses', [
            'description' => '',
            'amount' => 0,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['description', 'amount']);

        // Kasir creates today's expense without passing expense_date (defaults to today)
        $todayRes = $this->postJson('/api/expenses', [
            'description' => 'Beli Gas LPG',
            'amount' => 22000,
            'category' => 'operasional',
        ]);

        $todayRes->assertCreated()
            ->assertJsonPath('data.description', 'Beli Gas LPG')
            ->assertJsonPath('data.amount', 22000)
            ->assertJsonPath('data.category', 'operasional')
            ->assertJsonPath('data.expense_date', '2026-12-28')
            ->assertJsonPath('data.created_by', $kasir->id)
            ->assertJsonPath('data.created_by_name', 'Kasir Malam');

        $todayId = $todayRes->json('data.id');

        // Create older expense 3 days ago
        $pastExpense = Expense::create([
            'description' => 'Beli Es Batu',
            'amount' => 10000,
            'category' => 'belanja',
            'expense_date' => '2026-12-25',
            'created_by' => $admin->id,
        ]);

        // ?range=today returns only today's expense
        $this->getJson('/api/expenses?range=today')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('total_expenses', 22000)
            ->assertJsonPath('data.0.id', $todayId);

        // ?range=7days returns both sorted newest first
        $this->getJson('/api/expenses?range=7days')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('total_expenses', 32000)
            ->assertJsonPath('data.0.id', $todayId)
            ->assertJsonPath('data.1.id', $pastExpense->id)
            ->assertJsonPath('data.1.created_by_name', 'Admin Pemilik');

        // Custom start/end date filter
        $this->getJson('/api/expenses?start_date=2026-12-25&end_date=2026-12-25')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('total_expenses', 10000)
            ->assertJsonPath('data.0.id', $pastExpense->id);

        // Kasir cannot delete past expense (403), but can delete today's expense (200)
        $this->deleteJson("/api/expenses/{$pastExpense->id}")->assertStatus(403);
        $this->deleteJson("/api/expenses/{$todayId}")->assertOk();

        // Admin can delete past expense (200)
        Sanctum::actingAs($admin);
        $this->deleteJson("/api/expenses/{$pastExpense->id}")->assertOk();
        $this->assertDatabaseCount('expenses', 0);
    }
}
