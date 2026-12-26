<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $users = [
            [
                'name' => 'Admin',
                'username' => 'admin',
                'password' => 'admin123',
                'role' => 'admin',
            ],
            [
                'name' => 'Kasir',
                'username' => 'kasir',
                'password' => 'kasir123',
                'role' => 'kasir',
            ],
        ];

        foreach ($users as $user) {
            User::updateOrCreate(
                ['username' => $user['username']],
                $user,
            );
        }

        $products = [
            ['name' => 'Gorengan', 'category' => 'makanan', 'price' => 1000],
            ['name' => 'Tahu Bacem', 'category' => 'makanan', 'price' => 1500],
            ['name' => 'Kepala', 'category' => 'makanan', 'price' => 4000],
            ['name' => 'Ceker', 'category' => 'makanan', 'price' => 3000],
            ['name' => 'Sate Ati', 'category' => 'makanan', 'price' => 3000],
            ['name' => 'Sate Usus', 'category' => 'makanan', 'price' => 3000],
            ['name' => 'Sate Kulit', 'category' => 'makanan', 'price' => 3000],
            ['name' => 'Sate Telur', 'category' => 'makanan', 'price' => 4000],
            ['name' => 'Nasi Kucing', 'category' => 'makanan', 'price' => 2500],
            ['name' => 'Nasi Bakar', 'category' => 'makanan', 'price' => 7000],
            ['name' => 'Indomie', 'category' => 'makanan', 'price' => 6000],
            ['name' => 'Indomie Telur', 'category' => 'makanan', 'price' => 8000],
            ['name' => 'Jahe', 'category' => 'minuman', 'price' => 4000],
            ['name' => 'Susu Jahe', 'category' => 'minuman', 'price' => 6000],
            ['name' => 'Minuman yang lain', 'category' => 'minuman', 'price' => 4000],
        ];

        foreach ($products as $product) {
            Product::updateOrCreate(
                ['name' => $product['name']],
                [
                    'category' => $product['category'],
                    'price' => $product['price'],
                    'is_active' => true,
                ],
            );
        }
    }
}
