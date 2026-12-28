<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ExpenseController;
use App\Http\Controllers\Api\KasbonController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\TransactionController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/user', function (Request $request) {
        $user = $request->user();

        return response()->json([
            'id' => $user->id,
            'name' => $user->name,
            'username' => $user->username,
            'role' => $user->role,
        ]);
    });

    Route::middleware('role:admin,kasir')->group(function () {
        // Products (no permanent delete route by business rule)
        Route::get('/products', [ProductController::class, 'index']);
        Route::post('/products', [ProductController::class, 'store']);
        Route::put('/products/{id}', [ProductController::class, 'update']);

        // Transactions / Open Bill
        Route::get('/transactions', [TransactionController::class, 'index']);
        Route::post('/transactions', [TransactionController::class, 'store']);
        Route::post('/transactions/{id}/items', [TransactionController::class, 'updateItems']);
        Route::post('/transactions/{id}/pay', [TransactionController::class, 'pay']);
        Route::post('/transactions/{id}/kasbon', [TransactionController::class, 'kasbon']);

        // Customers & Kasbon
        Route::get('/customers', [KasbonController::class, 'allCustomers']);
        Route::get('/kasbon/customers', [KasbonController::class, 'customers']);
        Route::get('/kasbon/customers/{id}', [KasbonController::class, 'showCustomer']);
        Route::post('/kasbon/customers/{id}/pay', [KasbonController::class, 'pay']);

        // Expenses
        Route::get('/expenses', [ExpenseController::class, 'index']);
        Route::post('/expenses', [ExpenseController::class, 'store']);
        Route::delete('/expenses/{id}', [ExpenseController::class, 'destroy']);
    });

    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/dashboard', [AdminController::class, 'dashboard']);
        Route::get('/history', [AdminController::class, 'history']);
    });
});
