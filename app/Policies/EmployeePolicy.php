<?php

namespace App\Policies;

use App\Enums\PagePermission;
use App\Models\Employee;
use App\Models\User;

class EmployeePolicy
{
    /**
     * Determine whether the user can view the employee.
     */
    public function view(User $user, Employee $employee): bool
    {
        return $user->canAccessPage(PagePermission::EmployeesView) || $employee->user_id === $user->id;
    }
}
