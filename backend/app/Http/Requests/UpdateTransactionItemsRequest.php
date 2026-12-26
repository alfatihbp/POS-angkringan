<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateTransactionItemsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        if ($this->has('items')) {
            return [
                'items' => ['required', 'array', 'min:1'],
                'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
                'items.*.qty' => ['required', 'integer', 'min:0'],
            ];
        }

        return [
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'qty' => ['required', 'integer', 'min:0'],
        ];
    }

    /**
     * Normalize both batch { items: [...] } and single-item { product_id, qty } payloads.
     *
     * @return array<int, array{product_id: int, qty: int}>
     */
    public function normalizedItems(): array
    {
        $validated = $this->validated();

        if ($this->has('items')) {
            return $validated['items'];
        }

        return [[
            'product_id' => $validated['product_id'],
            'qty' => $validated['qty'],
        ]];
    }
}
