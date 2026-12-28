<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ErrorPageTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    public function test_forbidden_requests_render_custom_inertia_error_page(): void
    {
        $staff = User::factory()->create();

        $this->actingAs($staff)
            ->get(route('employees.index'))
            ->assertForbidden()
            ->assertInertia(fn (Assert $page) => $page
                ->component('error')
                ->where('status', 403));
    }

    public function test_not_found_routes_render_custom_inertia_error_page(): void
    {
        $this->get('/halaman-yang-tidak-tersedia')
            ->assertNotFound()
            ->assertInertia(fn (Assert $page) => $page
                ->component('error')
                ->where('status', 404));
    }

    public function test_arbitrary_http_error_codes_render_custom_error_page_for_web_but_json_for_api(): void
    {
        Route::middleware('web')->get('/_test/abort-429', fn () => abort(429));

        $this->get('/_test/abort-429')
            ->assertStatus(429)
            ->assertInertia(fn (Assert $page) => $page
                ->component('error')
                ->where('status', 429));

        $this->getJson('/api/tidak-ada')
            ->assertNotFound()
            ->assertJsonStructure(['message']);
    }
}
