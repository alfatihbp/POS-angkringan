<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_kasir_and_admin_can_filter_products_and_toggle_active_without_deletion(): void
    {
        $admin = User::create([
            'name' => 'Admin Utama',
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

        Product::create([
            'name' => 'Gorengan',
            'category' => 'makanan',
            'price' => 1000,
            'is_active' => true,
            'updated_by' => $admin->id,
        ]);

        Product::create([
            'name' => 'Susu Jahe',
            'category' => 'minuman',
            'price' => 6000,
            'is_active' => true,
            'updated_by' => $admin->id,
        ]);

        Product::create([
            'name' => 'Kacang Atom',
            'category' => 'snack',
            'price' => 2000,
            'is_active' => false,
            'updated_by' => $admin->id,
        ]);

        Sanctum::actingAs($kasir);

        // Default omits inactive items
        $this->getJson('/api/products')
            ->assertOk()
            ->assertJsonCount(2, 'data');

        // ?all=true includes inactive items
        $this->getJson('/api/products?all=true')
            ->assertOk()
            ->assertJsonCount(3, 'data');

        // ?category= and ?search= filtering
        $this->getJson('/api/products?category=minuman&search=jahe')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Susu Jahe');

        // Kasir creates a product and updated_by is automatically tracked
        $created = $this->postJson('/api/products', [
            'name' => 'Kerupuk',
            'category' => 'snack',
            'price' => 1500,
        ]);

        $created->assertCreated()
            ->assertJsonPath('data.updated_by', $kasir->id)
            ->assertJsonPath('data.updated_by_name', 'Kasir Malam');

        $productId = $created->json('data.id');

        // Admin updates and deactivates product, updated_by changes to Admin
        Sanctum::actingAs($admin);

        $updated = $this->putJson("/api/products/{$productId}", [
            'price' => 2000,
            'is_active' => false,
        ]);

        $updated->assertOk()
            ->assertJsonPath('data.price', 2000)
            ->assertJsonPath('data.is_active', false)
            ->assertJsonPath('data.updated_by', $admin->id)
            ->assertJsonPath('data.updated_by_name', 'Admin Utama');

        // Permanent delete is disallowed
        $this->deleteJson("/api/products/{$productId}")->assertStatus(405);
    }
}
