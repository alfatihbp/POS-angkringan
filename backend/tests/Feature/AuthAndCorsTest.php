<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\TestCase;

class AuthAndCorsTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_login_with_username_and_receive_role_and_token(): void
    {
        $admin = User::create([
            'name' => 'Admin',
            'username' => 'admin',
            'password' => 'admin123',
            'role' => 'admin',
        ]);

        $response = $this->postJson('/api/login', [
            'username' => 'admin',
            'password' => 'admin123',
        ]);

        $response->assertOk()
            ->assertJsonStructure(['token', 'token_type', 'user' => ['id', 'name', 'username', 'role']])
            ->assertJsonPath('user.id', $admin->id)
            ->assertJsonPath('user.username', 'admin')
            ->assertJsonPath('user.role', 'admin');
    }

    public function test_login_fails_with_invalid_credentials(): void
    {
        User::create([
            'name' => 'Kasir',
            'username' => 'kasir',
            'password' => 'kasir123',
            'role' => 'kasir',
        ]);

        $this->postJson('/api/login', [
            'username' => 'kasir',
            'password' => 'wrong-password',
        ])->assertStatus(401);
    }

    public function test_logout_revokes_active_sanctum_token(): void
    {
        $user = User::create([
            'name' => 'Kasir',
            'username' => 'kasir',
            'password' => 'kasir123',
            'role' => 'kasir',
        ]);

        $loginResponse = $this->postJson('/api/login', [
            'username' => 'kasir',
            'password' => 'kasir123',
        ])->assertOk();

        $token = $loginResponse->json('token');
        $this->assertNotNull(PersonalAccessToken::findToken($token));

        $this->withToken($token)
            ->postJson('/api/logout')
            ->assertOk();

        $this->assertNull(PersonalAccessToken::findToken($token));
    }

    public function test_protected_endpoints_require_authentication(): void
    {
        $this->getJson('/api/products')->assertStatus(401);
        $this->getJson('/api/transactions')->assertStatus(401);
        $this->getJson('/api/kasbon/customers')->assertStatus(401);
        $this->getJson('/api/admin/dashboard')->assertStatus(401);
    }

    public function test_cors_headers_allow_angular_localhost_4200(): void
    {
        $preflight = $this->withHeaders([
            'Origin' => 'http://localhost:4200',
            'Access-Control-Request-Method' => 'POST',
            'Access-Control-Request-Headers' => 'Authorization, Content-Type',
        ])->options('/api/login');

        $preflight->assertStatus(204);
        $this->assertSame('http://localhost:4200', $preflight->headers->get('Access-Control-Allow-Origin'));
        $this->assertSame('true', $preflight->headers->get('Access-Control-Allow-Credentials'));
    }
}
