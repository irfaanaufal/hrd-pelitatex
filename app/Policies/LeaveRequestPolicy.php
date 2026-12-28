<?php

namespace App\Policies;

use App\Enums\LeaveStatus;
use App\Models\LeaveRequest;
use App\Models\User;

class LeaveRequestPolicy
{
    /**
     * Determine whether the user can view the leave request.
     */
    public function view(User $user, LeaveRequest $leaveRequest): bool
    {
        return $user->hasLevel(3) || $leaveRequest->employee->user_id === $user->id;
    }

    /**
     * Determine whether the user can approve or reject the leave request.
     */
    public function decide(User $user): bool
    {
        return $user->hasLevel(3);
    }

    /**
     * Determine whether the user can delete the leave request.
     */
    public function delete(User $user, LeaveRequest $leaveRequest): bool
    {
        return $user->hasLevel(3)
            || ($leaveRequest->employee->user_id === $user->id
                && $leaveRequest->status === LeaveStatus::Pending);
    }
}
