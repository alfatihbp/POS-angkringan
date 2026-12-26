<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreTransactionRequest extends FormRequest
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
        $status = $this->input('status', 'open');

        return [
            'status' => ['sometimes', 'string', 'in:open,paid,kasbon'],
            'customer_name' => ['nullable', 'string', 'max:255'],
            'guest_count' => ['nullable', 'integer', 'min:1'],
            'payment_method' => [
                'nullable',
                'in:tunai,qris',
                Rule::requiredIf(fn () => $status === 'paid'),
            ],
            'customer_id' => ['nullable', 'integer', 'exists:customers,id'],
            'new_customer_name' => ['nullable', 'string', 'max:255'],
            'note' => ['nullable', 'string', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.qty' => ['required', 'integer', 'min:1'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($this->input('status', 'open') !== 'kasbon') {
                    return;
                }

                $hasCustomerId = $this->filled('customer_id');
                $hasNewName = trim((string) $this->input('new_customer_name', '')) !== '';

                if (! $hasCustomerId && ! $hasNewName) {
                    $validator->errors()->add(
                        'customer_id',
                        'Pilih customer yang sudah ada atau isi new_customer_name untuk transaksi kasbon.',
                    );
                }

                if ($hasCustomerId && $hasNewName) {
                    $validator->errors()->add(
                        'customer_id',
                        'Pilih customer yang sudah ada atau buat customer baru, jangan keduanya.',
                    );
                }
            },
        ];
    }
}
