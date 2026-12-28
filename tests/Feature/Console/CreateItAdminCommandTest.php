<?php

namespace Tests\Feature\Console;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CreateItAdminCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_admin_can_be_created_via_artisan_command_on_clean_migrated_database(): void
    {
        $this->artisan('hrd:create-it-admin', [
            '--name' => 'Admin IT Awal',
            '--email' => 'IT.Awal@Pelitatex.co.id',
            '--password' => 'rahasia123',
        ])
            ->expectsOutputToContain('Akun IT berhasil dibuat: it.awal@pelitatex.co.id (Level 3).')
            ->assertExitCode(0);

        $user = User::query()->where('email', 'it.awal@pelitatex.co.id')->firstOrFail();

        $this->assertTrue($user->hasRole(Role::IT));
        $this->assertTrue($user->isExactLevel(3));
        $this->assertFalse($user->has_custom_permissions);
        $this->assertNotNull($user->email_verified_at);
    }

    public function test_command_rejects_duplicate_email_or_short_password(): void
    {
        User::factory()->create(['email' => 'ada@pelitatex.co.id']);

        $this->artisan('hrd:create-it-admin', [
            '--name' => 'Admin IT',
            '--email' => 'ada@pelitatex.co.id',
            '--password' => '12345',
        ])->assertExitCode(2);
    }
}
