<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['description', 'amount', 'category', 'expense_date', 'created_by'])]
class Expense extends Model
{
    protected static function booted(): void
    {
        static::creating(function (Expense $expense): void {
            if (! $expense->expense_date) {
                $expense->expense_date = now()->toDateString();
            }
        });
    }

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
        ];
    }

    /**
     * Store and expose expense_date consistently as Y-m-d across MySQL and SQLite.
     */
    protected function expenseDate(): Attribute
    {
        return Attribute::make(
            get: fn (mixed $value): ?string => $value ? Carbon::parse((string) $value)->toDateString() : null,
            set: fn (mixed $value): string => $value ? Carbon::parse((string) $value)->toDateString() : now()->toDateString(),
        );
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
