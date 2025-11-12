<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('user_maps', function (Blueprint $t) {
            $t->string('platform_user_id')->primary();
            $t->string('mx_user_id')->unique();
            $t->text('mx_password_enc');
            $t->string('display_name')->nullable();
            $t->timestamps();
        });

        Schema::create('dms', function (Blueprint $t) {
            $t->string('id')->primary();
            $t->string('room_id')->unique();
            $t->string('buyer_id');
            $t->string('seller_id');
            $t->string('ad_id');
            $t->timestamp('created_at')->useCurrent();
            $t->index(['buyer_id','seller_id','ad_id']);
        });

        Schema::create('reports', function (Blueprint $t) {
            $t->string('id')->primary();
            $t->string('room_id');
            $t->string('message_id')->nullable();
            $t->string('reporter_id');
            $t->string('reason', 1000);
            $t->string('status')->default('open');
            $t->timestamp('created_at')->useCurrent();
        });

        Schema::create('blocks', function (Blueprint $t) {
            $t->string('id')->primary();
            $t->string('blocker_id');
            $t->string('blocked_id');
            $t->timestamp('created_at')->useCurrent();
            $t->unique(['blocker_id','blocked_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('blocks');
        Schema::dropIfExists('reports');
        Schema::dropIfExists('dms');
        Schema::dropIfExists('user_maps');
    }
};
