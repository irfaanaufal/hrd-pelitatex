export type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

export type Paginated<T> = {
    data: T[];
    current_page: number;
    first_page_url: string | null;
    from: number | null;
    last_page: number;
    last_page_url: string | null;
    links: PaginationLink[];
    next_page_url: string | null;
    path: string;
    per_page: number;
    prev_page_url: string | null;
    to: number | null;
    total: number;
};

export type Option = {
    value: string;
    label: string;
};

export type BranchOption = {
    id: number;
    name: string;
    check_in_time?: string | null;
    check_out_time?: string | null;
};

export type DepartmentOption = {
    id: number;
    branch_id?: number;
    name: string;
    code?: string | null;
    branch?: BranchOption | null;
};

export type PositionOption = {
    id: number;
    department_id: number;
    name: string;
    level: number;
};

export type DepartmentWithPositions = DepartmentOption & {
    positions: PositionOption[];
};

export type EmployeeOption = {
    id: number;
    name: string;
    employee_number: string;
    email?: string | null;
    branch_id?: number | null;
    department_id?: number | null;
};

export type UserOption = {
    id: number;
    name: string;
    email: string;
};

export type Branch = {
    id: number;
    name: string;
    address: string | null;
    check_in_time: string;
    check_out_time: string;
    employees_count?: number;
    created_at: string;
    updated_at: string;
};

export type Department = {
    id: number;
    branch_id: number | null;
    name: string;
    code: string | null;
    description: string | null;
    manager_id: number | null;
    branch?: BranchOption | null;
    manager?: { id: number; name: string } | null;
    employees_count?: number;
    positions_count?: number;
    created_at: string;
    updated_at: string;
};

export type Position = {
    id: number;
    department_id: number;
    name: string;
    level: number;
    description: string | null;
    department?: DepartmentOption | null;
    employees_count?: number;
    created_at: string;
    updated_at: string;
};

export type LeaveType = {
    id: number;
    name: string;
    max_days_per_year: number;
    is_paid: boolean;
    requires_attachment: boolean;
    leave_requests_count?: number;
    created_at: string;
    updated_at: string;
};

export type Attendance = {
    id: number;
    employee_id: number;
    work_date: string;
    check_in: string | null;
    check_out: string | null;
    status: string;
    late_seconds: number;
    early_leaving_seconds: number;
    overtime_seconds: number;
    notes: string | null;
    attachment_path: string | null;
    attachment_url: string | null;
    employee?: Employee | null;
    created_at: string;
    updated_at: string;
};

export type AttendanceRules = {
    start_time: string;
    end_time: string;
    late_grace_seconds: number;
    overtime_start_time: string;
    overtime_min_minutes: number;
    auto_alpha_time: string;
};

export type LeaveRequest = {
    id: number;
    employee_id: number;
    leave_type_id: number;
    start_date: string;
    end_date: string;
    total_days: number;
    reason: string;
    attachment_path: string | null;
    attachment_url: string | null;
    status: string;
    approved_by: number | null;
    approved_at: string | null;
    rejection_reason: string | null;
    employee?: Employee | null;
    leave_type?: LeaveType | null;
    approver?: UserOption | null;
    created_at: string;
    updated_at: string;
};

export type Employee = {
    id: number;
    user_id: number | null;
    employee_number: string;
    name: string;
    email: string | null;
    phone: string | null;
    gender: string | null;
    marital_status: string | null;
    birth_date: string | null;
    address: string | null;
    join_date: string;
    branch_id: number | null;
    department_id: number | null;
    position_id: number | null;
    employment_type: string;
    status: string;
    basic_salary: string;
    photo_path: string | null;
    photo_url: string | null;
    branch?: BranchOption | null;
    department?: Department | null;
    position?: Position | null;
    user?: UserOption | null;
    attendances?: Attendance[];
    leave_requests?: LeaveRequest[];
    created_at: string;
    updated_at: string;
};

export type EmployeeDetailSummary = {
    present_this_month: number;
    late_this_month: number;
    absent_this_month: number;
    leave_this_month: number;
    sick_this_month: number;
    leave_and_sick_this_month: number;
};

export type AttendanceFilters = {
    date?: string;
    month?: string;
    status?: string;
    department_id?: string;
    search?: string;
};

export type EmployeeFilters = {
    search?: string;
    branch_id?: string;
    department_id?: string;
    status?: string;
    employment_type?: string;
};

export type LeaveFilters = {
    status?: string;
    search?: string;
};

export type DashboardStats = {
    employees_total: number;
    present_today: number;
    late_today: number;
    wfh_today: number;
    absent_today: number;
    leave_today: number;
    sick_today: number;
    unpresent_today: number;
    attendance_rate: number;
    work_records_total?: number;
    unrecorded_today: number;
    branches_total: number;
    departments_total: number;
};

export type AttendanceStats = {
    present: number;
    wfh: number;
    late: number;
    absent: number;
    sick: number;
    leave: number;
};

export type AttendanceStatusCounts = {
    present: number;
    late: number;
    wfh: number;
    absent: number;
    leave: number;
    sick: number;
    holiday: number;
};

export type DashboardTrendBranch = {
    id: number;
    name: string;
    key: string;
};

export type AttendanceTrendPoint = {
    date: string;
    label: string;
    tooltip_label?: string;
    [branchKey: string]: number | string | undefined;
};

export type LeaveStats = {
    pending: number;
    approved: number;
    rejected: number;
};

export type DashboardDepartmentCount = DepartmentOption & {
    employees_count: number;
};

export type DashboardBranchCount = BranchOption & {
    employees_count: number;
};

export type DashboardPeriodFilter = {
    period: 'today' | '1m' | '3m';
    month: string;
    label: string;
    start_date: string;
    end_date: string;
};

export type DashboardProps = {
    isAdmin: boolean;
    stats: DashboardStats | null;
    todayAbsences: Attendance[];
    departmentCounts: DashboardDepartmentCount[];
    branchCounts: DashboardBranchCount[];
    attendanceTrend: AttendanceTrendPoint[];
    trendBranches: DashboardTrendBranch[];
    todayComposition: AttendanceStatusCounts | null;
    periodFilter?: DashboardPeriodFilter | null;
    employee: Employee | null;
    myAttendance: Attendance | null;
    monthSummary: AttendanceStats | null;
    myLeaveRequests: LeaveRequest[];
};

export type ZkDevice = {
    id: number;
    device_sn: string;
    device_name: string | null;
    branch_id: number | null;
    ip_address: string | null;
    is_active: boolean;
    last_seen_at: string | null;
    branch?: BranchOption | null;
    created_at: string;
    updated_at: string;
};

export type ZkAdmsCommand = {
    id: number;
    device_sn: string | null;
    employee_id: number | null;
    command: string;
    payload: string;
    status: string;
    sent_at: string | null;
    acked_at: string | null;
    response_payload: string | null;
    employee?: EmployeeOption | null;
    created_at: string;
    updated_at: string;
};

export type ZkAttendanceLog = {
    id: number;
    employee_id: number | null;
    employee_code: string;
    device_sn: string | null;
    punch_time: string;
    punch_state: string | null;
    verify_type: string | null;
    work_code: string | null;
    employee?: EmployeeOption | null;
    created_at: string;
    updated_at: string;
};

export type MonthlyAttendanceDayMeta = {
    day: number;
    date: string;
    weekday: string;
    is_sunday: boolean;
};

export type MonthlyAttendanceDayCell = {
    status: string;
    check_in: string | null;
    check_out: string | null;
    late_seconds: number;
    early_leaving_seconds: number;
    notes: string | null;
};

export type MonthlyAttendanceEmployeeRow = {
    id: number;
    employee_number: string;
    name: string;
    branch_name: string | null;
    department_name: string | null;
    days: Record<string, MonthlyAttendanceDayCell>;
};

export type MonthlyAttendancePeriodMonth = {
    month: string;
    label: string;
    short_label: string;
};

export type MonthlyAttendanceFilters = {
    month: string;
    start_month: string;
    end_month: string;
    branch_id?: string;
    department_id?: string;
    search?: string;
};

export type RoleOption = {
    id: number;
    name: string;
    level: number;
};

export type PermissionActionOption = {
    key: string;
    label: string;
    is_view: boolean;
};

export type PermissionModuleOption = {
    key: string;
    label: string;
    group: string;
    view_key: string;
    actions: PermissionActionOption[];
};

export type ManagedUser = {
    id: number;
    name: string;
    email: string;
    level: number | null;
    roles: RoleOption[];
    has_custom_permissions: boolean;
    allowed_pages: string[];
    can_manage_access: boolean;
    can_edit_credentials: boolean;
    created_at: string | null;
};

export type UserFilters = {
    search?: string;
    role?: string;
};

export type DailyPayrollPeriod = {
    id: number | null;
    period_start: string;
    period_end: string;
    filter_value: string;
    prev_period: string;
    next_period: string;
    week_start?: string;
    week_end?: string;
    prev_week?: string;
    next_week?: string;
    month_start?: string;
    month_end?: string;
    prev_month?: string;
    next_month?: string;
    label: string;
    range_label: string;
    status: 'unpaid' | 'partial' | 'paid';
    status_label: string;
    paid_count: number;
    unpaid_count: number;
    paid_at: string | null;
    paid_by_name: string | null;
};

export type DailyPayrollSummary = {
    employee_total: number;
    crew_total?: number;
    probation_total?: number;
    work_days_total: number;
    gross_pay_total: number;
    missing_rate_count: number;
};

export type DailyPayrollItemRow = {
    item_id: number | null;
    employee_id: number;
    employee_number: string;
    employee_name: string;
    branch_name: string | null;
    department_name: string | null;
    daily_rate: number;
    work_days: number;
    present_days: number;
    late_days: number;
    wfh_days: number;
    leave_days: number;
    sick_days: number;
    absent_days: number;
    gross_pay: number;
    is_paid: boolean;
    paid_at: string | null;
    paid_by_name: string | null;
};

export type DailyPayrollUnpaidItem = {
    employee_id: number;
    employee_number: string;
    employee_name: string;
    branch_name: string | null;
    daily_rate: number;
    work_days: number;
    gross_pay: number;
};

export type DailyPayrollFilters = {
    week?: string;
    month?: string;
    branch_id?: string;
    search?: string;
    rate_status?: string;
    payment_status?: string;
};

export type DailyPayrollRateOption = {
    id: number;
    employee_number: string;
    name: string;
    branch_id: number | null;
    branch_name: string | null;
    daily_rate: number;
};

export type DailyPayrollProps = {
    items: Paginated<DailyPayrollItemRow>;
    filters: DailyPayrollFilters;
    period: DailyPayrollPeriod;
    summary: DailyPayrollSummary;
    branches: BranchOption[];
    employees: DailyPayrollRateOption[];
    crewEmployees?: DailyPayrollRateOption[];
    probationEmployees?: DailyPayrollRateOption[];
    unpaidEmployees: DailyPayrollUnpaidItem[];
};

export type CrewPayrollPeriod = DailyPayrollPeriod;
export type CrewPayrollSummary = DailyPayrollSummary;
export type CrewPayrollItemRow = DailyPayrollItemRow;
export type CrewUnpaidChecklistItem = DailyPayrollUnpaidItem;
export type CrewPayrollFilters = DailyPayrollFilters;
export type CrewRateOption = DailyPayrollRateOption;
export type CrewPayrollProps = DailyPayrollProps;

export type ProbationKpiCriterion = {
    key: string;
    label: string;
    description: string;
    weight: number;
};

export type ProbationKpiObjectiveStats = {
    has_started: boolean;
    working_days: number;
    present_days: number;
    late_days: number;
    wfh_days: number;
    leave_days: number;
    sick_days: number;
    absent_days: number;
    early_leave_days: number;
    paid_days: number;
    attendance_score: number;
    discipline_score: number;
    objective_weighted_score: number;
};

export type ProbationReviewScoreItem = {
    criterion_key: string;
    criterion_label: string;
    weight: number;
    score: number;
    weighted_score: number;
    notes: string | null;
};

export type ProbationReviewDetail = {
    id: number;
    month_number: number;
    status: 'draft' | 'final';
    objective_weighted_score: number;
    qualitative_weighted_score: number;
    total_score: number;
    recommendation: 'pass' | 'fail';
    predicate: string;
    final_decision: string | null;
    strengths: string | null;
    improvements: string | null;
    notes: string | null;
    evaluator_name: string | null;
    finalizer_name: string | null;
    finalized_at: string | null;
    promoted_at: string | null;
    scores: ProbationReviewScoreItem[];
};

export type ProbationKpiMonthSlot = {
    month_number: number;
    period_start: string;
    period_end: string;
    label: string;
    has_started: boolean;
    objective: ProbationKpiObjectiveStats;
    review: ProbationReviewDetail | null;
};

export type ProbationKpiEmployeeRow = {
    employee_id: number;
    employee_number: string;
    employee_name: string;
    branch_id: number | null;
    branch_name: string | null;
    department_id: number | null;
    department_name: string | null;
    position_name: string | null;
    join_date: string;
    probation_end_date: string;
    basic_salary: number;
    elapsed_days: number;
    total_days: number;
    remaining_days: number;
    progress_percent: number;
    cumulative_attendance: ProbationKpiObjectiveStats;
    completed_count: number;
    average_score: number | null;
    predicate: string | null;
    recommendation: 'pass' | 'fail' | null;
    has_discipline_warning: boolean;
    is_promoted: boolean;
    is_ready: boolean;
    lifecycle_status: 'evaluating' | 'ready' | 'promoted';
    months: ProbationKpiMonthSlot[];
};

export type ProbationKpiFilters = {
    branch_id?: string;
    department_id?: string;
    lifecycle?: string;
    recommendation?: string;
    search?: string;
};

export type ProbationKpiSummary = {
    probation_total: number;
    pending_evaluation_count: number;
    recommended_pass_count: number;
    average_score: number | null;
};

export type ProbationKpiProps = {
    employees: Paginated<ProbationKpiEmployeeRow>;
    filters: ProbationKpiFilters;
    summary: ProbationKpiSummary;
    criteria: ProbationKpiCriterion[];
    branches: BranchOption[];
    departments: DepartmentOption[];
};
