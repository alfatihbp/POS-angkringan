<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    /**
     * List menu products with optional category, search, and inactive inclusion filters.
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category' => ['nullable', 'string', 'in:all,makanan,minuman,snack'],
            'search' => ['nullable', 'string', 'max:255'],
            'all' => ['nullable'],
        ]);

        $includeInactive = filter_var($request->query('all', false), FILTER_VALIDATE_BOOLEAN);

        $query = Product::query()->with('updatedBy:id,name,username');

        if (! $includeInactive) {
            $query->where('is_active', true);
        }

        if (! empty($validated['category']) && $validated['category'] !== 'all') {
            $query->where('category', $validated['category']);
        }

        if (! empty($validated['search'])) {
            $search = trim($validated['search']);
            $query->where('name', 'like', "%{$search}%");
        }

        $products = $query
            ->orderBy('category')
            ->orderBy('name')
            ->get()
            ->map(fn (Product $product) => $this->formatProduct($product));

        return response()->json([
            'data' => $products,
        ]);
    }

    /**
     * Create a new product and record the authenticated modifier.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', 'in:makanan,minuman,snack'],
            'price' => ['required', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $product = Product::create([
            'name' => trim($validated['name']),
            'category' => $validated['category'],
            'price' => $validated['price'],
            'is_active' => $validated['is_active'] ?? true,
            'updated_by' => $request->user()->id,
        ]);

        $product->load('updatedBy:id,name,username');

        return response()->json([
            'message' => 'Menu berhasil ditambahkan.',
            'data' => $this->formatProduct($product),
        ], 201);
    }

    /**
     * Update product fields or toggle active status without deleting the record.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $product = Product::findOrFail($id);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'category' => ['sometimes', 'required', 'in:makanan,minuman,snack'],
            'price' => ['sometimes', 'required', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (array_key_exists('name', $validated)) {
            $validated['name'] = trim($validated['name']);
        }

        $product->fill($validated);
        $product->updated_by = $request->user()->id;
        $product->save();

        $product->load('updatedBy:id,name,username');

        return response()->json([
            'message' => 'Menu berhasil diperbarui.',
            'data' => $this->formatProduct($product),
        ]);
    }

    /**
     * Format a product model with the modifier name for API responses.
     */
    private function formatProduct(Product $product): array
    {
        return [
            'id' => $product->id,
            'name' => $product->name,
            'category' => $product->category,
            'price' => $product->price,
            'is_active' => $product->is_active,
            'updated_by' => $product->updated_by,
            'updated_by_name' => $product->updatedBy?->name,
            'created_at' => $product->created_at,
            'updated_at' => $product->updated_at,
        ];
    }
}
