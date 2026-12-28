<?php

namespace App\Console\Commands;

use App\Models\Role;
use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;

#[Signature('hrd:create-it-admin {--name= : Nama lengkap admin IT} {--email= : Alamat email login} {--password= : Kata sandi minimal 8 karakter}')]
#[Description('Buat akun IT (Level 3) awal tanpa menjalankan seeder data dummy.')]
class CreateItAdminCommand extends Command
{
    public function handle(): int
    {
        $name = $this->resolveInput('name', 'Nama lengkap Admin IT');
        $email = strtolower($this->resolveInput('email', 'Email Admin IT'));
        $password = $this->resolvePassword();

        $validator = Validator::make(
            [
                'name' => $name,
                'email' => $email,
                'password' => $password,
            ],
            [
                'name' => ['required', 'string', 'max:255'],
                'email' => ['required', 'email', 'max:255', 'unique:users,email'],
                'password' => ['required', 'string', 'min:8'],
            ],
            [],
            [
                'name' => 'nama',
                'email' => 'email',
                'password' => 'kata sandi',
            ],
        );

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::INVALID;
        }

        Role::query()->updateOrCreate(
            ['name' => Role::IT, 'guard_name' => 'web'],
            ['level' => Role::LEVELS[Role::IT]],
        );

        $user = User::query()->create([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'has_custom_permissions' => false,
        ]);

        $user->markEmailAsVerified();
        $user->syncRoles([Role::IT]);

        $this->info("Akun IT berhasil dibuat: {$user->email} (Level 3).");

        return self::SUCCESS;
    }

    private function resolveInput(string $option, string $prompt): string
    {
        $value = $this->option($option);

        if (is_string($value) && trim($value) !== '') {
            return trim($value);
        }

        return trim((string) $this->ask($prompt));
    }

    private function resolvePassword(): string
    {
        $value = $this->option('password');

        if (is_string($value) && $value !== '') {
            return $value;
        }

        return (string) $this->secret('Kata sandi (minimal 8 karakter)');
    }
}
