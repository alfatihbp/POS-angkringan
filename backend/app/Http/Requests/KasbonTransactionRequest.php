<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class KasbonTransactionRequest extends FormRequest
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
        return [
            'customer_id' => ['nullable', 'integer', 'exists:customers,id', 'required_without:new_customer_name'],
            'new_customer_name' => ['nullable', 'string', 'max:255', 'required_without:customer_id'],
            'note' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $hasCustomerId = $this->filled('customer_id');
                $hasNewName = trim((string) $this->input('new_customer_name', '')) !== '';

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
