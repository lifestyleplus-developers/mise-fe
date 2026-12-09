/** Hand-written against the API Contract's JSON examples; no codegen yet. */
import type { Role } from '@/shared/constants/roles';

/** API Contract §1 — one error shape everywhere. Switch on code, never message. */
export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    field: string | null;
  };
};

/** §15 — the codes something in the app switches on. Grows as endpoints land. */
export const API_ERROR_CODE = {
  INVALID_CREDENTIALS: 'invalid_credentials',
  TOKEN_EXPIRED: 'token_expired',
  AMBIGUOUS_USERNAME: 'ambiguous_username',
  VALIDATION_ERROR: 'validation_error',
  COMMENT_REQUIRED_ON_FAILURE: 'comment_required_on_failure',
  WINDOW_CLOSED: 'window_closed',
  SUPERVISORS_CANNOT_ANSWER: 'supervisors_cannot_answer',
  AUTHORING_FORBIDDEN: 'authoring_forbidden',
  NOT_YOUR_ASSIGNMENT: 'not_your_assignment',
  NOT_FOUND: 'not_found',
  ROLE_CONFLICT: 'role_conflict',
  WINDOW_OVERLAPS_NEXT_PERIOD: 'window_overlaps_next_period',
  PERMISSION_DENIED: 'permission_denied',
  UNIT_LOCKED: 'unit_locked',
  OVERRIDE_NOTE_REQUIRED: 'override_note_required',
  WINDOW_NOT_OPEN: 'window_not_open',
} as const;

export type ApiErrorCode = (typeof API_ERROR_CODE)[keyof typeof API_ERROR_CODE];

/** POST /auth/login. */
export type LoginRequest = {
  username: string;
  password: string;
  /** Sent only when resending after an ambiguous_username 409. */
  tenant_id?: number;
};

/** POST /auth/login → 200. */
export type LoginResponse = {
  access: string;
  refresh: string;
};

/**
 * POST /auth/login → 409 `ambiguous_username` — §2: the businesses sit inside
 * the error, as `error.businesses`.
 */
export type AmbiguousUsernameBody = ApiErrorBody & {
  error: { businesses: BusinessRef[] };
};

/** A business the username exists in, offered by the 409. */
export type BusinessRef = {
  id: number;
  name: string;
};

/** GET /auth/me — §2: call on every launch; it drives navigation. */
export type MeResponse = {
  user: {
    id: number;
    username: string;
    full_name: string;
    tenant_role: Role;
    interface_language: 'EN' | 'HI' | 'ML' | 'KN';
  };
  business: {
    id: number;
    name: string;
  };
  modules: {
    checklists: boolean;
    inventory: boolean;
    attendance_outlets: number[];
    spot_check_outlets: number[];
  };
  /** Module roles and per-assignment roles, as membership rows (§2). */
  memberships: {
    cl_admin_assignments: number[];
    cl_imp_assignments: number[];
    attendance_configs: number[];
    /**
     * Archived configs the user still manages: nothing to mark, but their past
     * sessions can be read (TODO #14). Optional only because an identity saved
     * before the field existed may be read back from storage.
     */
    archived_attendance_configs?: number[];
    inventory_outlets: number[];
    spot_check_outlets: number[];
  };
};

/** PATCH /auth/me — §2: the only self-editable field. */
export type UpdateMeRequest = {
  interface_language: MeResponse['user']['interface_language'];
};

/** API Contract §3 — an outlet. */
export type Outlet = {
  id: number;
  name: string;
  attendance_enabled: boolean;
  spot_checks_enabled: boolean;
  is_archived: boolean;
};

/** POST /outlets. */
export type CreateOutletRequest = { name: string };

/** PATCH /outlets/{id} — rename, or toggle a module. */
export type UpdateOutletRequest = Partial<
  Pick<Outlet, 'name' | 'attendance_enabled' | 'spot_checks_enabled'>
>;

/** API Contract §1 — every list is paginated. */
export type Page<T> = {
  count: number;
  next: number | null;
  previous: number | null;
  results: T[];
};

/** API Contract §4 — a person in the business. No email field exists. */
export type User = {
  id: number;
  username: string;
  full_name: string;
  tenant_role: Role;
  is_active: boolean;
};

/** GET /users filters. */
export type UsersQuery = {
  page: number;
  pageSize: number;
  role?: Role;
  isActive?: boolean;
  search?: string;
};

/** POST /users. */
export type CreateUserRequest = {
  username: string;
  password: string;
  full_name: string;
  tenant_role: Role;
};

/** PATCH /users/{id}. */
export type UpdateUserRequest = Partial<
  Pick<User, 'full_name' | 'tenant_role' | 'is_active'>
>;

/** POST /users/{id}/reset-password. */
export type ResetPasswordRequest = { password: string };

/** API Contract §7 — one occurrence of one assignment, as Home lists it. */
export type Run = {
  id: number;
  checklist_name: string;
  outlet_name: string;
  window_open: string;
  window_close: string;
  total_tasks: number;
  answered_count: number;
  status: 'OPEN';
  /** Which part the caller plays on this run's assignment. */
  my_role: 'CL_ADMIN' | 'CL_IMP';
};

/** API Contract §5 — a checklist template. */
export type Checklist = {
  id: number;
  name: string;
  recurrence: 'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  /** HH:MM, business-local. */
  st_time: string;
  deadline_minutes: number;
  /** WEEKLY only; 1 = Monday … 7 = Sunday. */
  weekdays: number[] | null;
  /** MONTHLY only. */
  day_of_month: number | null;
  /** HOURLY only: a run every this many hours (1–3), from `st_time` to `last_run_time`. */
  interval_hours: number | null;
  /** HOURLY only: HH:MM, the last run of each day. */
  last_run_time: string | null;
  is_archived: boolean;
};

/** One outlet a checklist runs at, with the caller's part on it. */
export type ChecklistAssignment = {
  id: number;
  outlet_name: string;
  /** Latest finished period's score, 0–1 (shown as a percentage); null before any period has closed. */
  score: number | null;
  /** Null for an ADMIN/OWNER who is on the assignment as neither bucket. */
  my_role: 'CL_ADMIN' | 'CL_IMP' | null;
};

/**
 * GET /checklists row: the checklist plus `assignments`, the active outlets it
 * runs at that the caller can see (FE Spec §3.4), each with the caller's part
 * there. `score` is null until a period has closed and reporting exists.
 */
export type ChecklistListItem = Checklist & {
  assignments: ChecklistAssignment[];
  /**
   * Counts the admin list (CHK-10) shows. Not in the contract yet, so both are
   * optional and the list must read fine without them.
   */
  task_count?: number;
  outlet_count?: number;
};

/** API Contract §5 — a task on the authored checklist (not a run's snapshot). */
export type Task = {
  id: number;
  position: number;
  answer_type: 'BINARY' | 'NUMBER' | 'IMAGE';
  text: string;
  /** NUMBER only. */
  unit: string | null;
  /** NUMBER only; either bound may be set alone, neither means log-only. */
  min_value: number | null;
  max_value: number | null;
  requires_comment_on_fail: boolean;
  /** 1–10, default 5. */
  weight: number;
};

/** GET /checklists/{id} — the checklist with its tasks, in order. */
export type ChecklistDetail = Checklist & { tasks: Task[] };

/** POST /checklists. weekdays is WEEKLY only, day_of_month MONTHLY only. */
export type CreateChecklistRequest = Pick<
  Checklist,
  'name' | 'recurrence' | 'st_time' | 'deadline_minutes'
> &
  Partial<
    Pick<
      Checklist,
      'weekdays' | 'day_of_month' | 'interval_hours' | 'last_run_time'
    >
  >;

/** PATCH /checklists/{id} — name and schedule. */
export type UpdateChecklistRequest = Partial<CreateChecklistRequest>;

/**
 * POST /checklists/{id}/tasks. The type is fixed once the task exists.
 * `requires_comment_on_fail` is not sent: the platform works it out from the
 * answer type and refuses it as a field it cannot write (400).
 */
export type CreateTaskRequest = Pick<Task, 'answer_type' | 'text'> &
  Partial<Pick<Task, 'unit' | 'min_value' | 'max_value' | 'weight'>>;

/** PATCH /tasks/{id}. */
export type UpdateTaskRequest = Partial<Omit<CreateTaskRequest, 'answer_type'>>;

/** POST /checklists/{id}/tasks/reorder. */
export type ReorderTasksRequest = { task_ids: number[] };

/**
 * GET /checklists/{id}/assignments — one outlet a checklist runs, or ran, at.
 * An inactive row is history: no further runs, and its people are kept.
 */
export type OutletAssignment = {
  id: number;
  checklist_id: number;
  outlet: { id: number; name: string };
  is_active: boolean;
};

/**
 * POST /checklists/{id}/assignments/with-managers. `cl_admin_ids` is the final
 * set of managers: active people, never an owner, at least one.
 */
export type AddOutletWithManagersRequest = {
  outlet_id: number;
  cl_admin_ids: number[];
};

/**
 * POST /checklists/with-setup — a new checklist with its tasks, in order (at
 * least one), and its outlets, each with its Checklist Managers (none or more).
 * Saved together or not at all. A 400 names the part that failed by its place,
 * e.g. `outlets.1.cl_admin_ids` or `tasks.0.text`.
 */
export type CreateChecklistWithSetupRequest = CreateChecklistRequest & {
  tasks: CreateTaskRequest[];
  outlets?: AddOutletWithManagersRequest[];
};

export type AssignmentRole = 'CL_ADMIN' | 'CL_IMP';

/** One person in a bucket of GET /assignments/{id}/members. */
export type TeamPerson = {
  id: number;
  username: string;
  full_name: string;
  /** Their role in the business, for the badge where a manager is picked. */
  tenant_role: Role;
  /** False for a deactivated account that is still on the assignment. */
  is_active: boolean;
};

/** GET /assignments/{id}/candidates — active, and not on the assignment yet. */
export type Candidate = {
  id: number;
  username: string;
  full_name: string;
  tenant_role: Role;
};

/** GET /assignments/{id}/candidates filters. */
export type CandidatesQuery = {
  page: number;
  pageSize: number;
  search?: string;
};

/** Someone taken off an assignment: who they were, and when and by whom. */
export type RemovedTeamPerson = Omit<TeamPerson, 'tenant_role'> & {
  role: AssignmentRole;
  removed_at: string;
  removed_by: { id: number; full_name: string } | null;
};

/**
 * GET /assignments/{id}/members — both buckets, each by username. Someone taken
 * off is not deleted: `removed` lists them, latest first, and is present only
 * with `?include_removed=true`.
 */
export type Team = {
  cl_admins: TeamPerson[];
  cl_imps: TeamPerson[];
  removed?: RemovedTeamPerson[];
};

/** The answer to POST /checklists/{id}/assignments/with-managers. */
export type AddedOutlet = { assignment: OutletAssignment; members: Team };

/**
 * One person on a team as the screens use them: a `Team` flattened, with the
 * role of the bucket they were in. Built in `features/assignments/team.ts`; the
 * platform never sends this shape.
 */
export type AssignmentMember = {
  user_id: number;
  username: string;
  full_name: string;
  role: AssignmentRole;
  /** Their role in the business; null for someone taken off (not sent). */
  tenant_role: Role | null;
  is_active: boolean;
  removed_at: string | null;
  removed_by: { id: number; full_name: string } | null;
};

/** POST /assignments/{id}/members. */
export type AddMemberRequest = { user_id: number; role: AssignmentRole };

/** API Contract §7 — one task inside a run: the snapshot plus its answer. */
export type RunTask = {
  id: number;
  position: number;
  answer_type: 'BINARY' | 'NUMBER' | 'IMAGE';
  text: string;
  unit: string | null;
  min_value: number | null;
  max_value: number | null;
  weight: number;
  requires_comment_on_fail: boolean;
  answer_number: number | null;
  answer_bool: boolean | null;
  image_key: string | null;
  image_url: string | null;
  comment: string | null;
  outcome: 'PASS' | 'FAIL' | 'MISSED' | 'PENDING_JUDGEMENT' | null;
  answered_by: { id: number; full_name: string } | null;
  answered_at: string | null;
};

/** GET /runs/{id} — the run as Home lists it, plus its tasks. */
export type RunDetail = Omit<Run, 'status' | 'my_role'> & {
  /** A finalised run is only ever opened by a supervisor or head office. */
  status: 'OPEN' | 'FINALIZED';
  /** Null for ADMIN or OWNER opening a run of an assignment they are not on. */
  my_role: 'CL_ADMIN' | 'CL_IMP' | null;
  tasks: RunTask[];
};

/**
 * PATCH /run-tasks/{id} — §7. Send only the field for the task's type:
 * `answer_bool` for a binary, `answer_number` for a reading, `image_key` for
 * a photo. Comment is required whenever the written answer fails and the
 * task asks for one (`comment_required_on_failure`, 400).
 */
export type AnswerTaskRequest = {
  answer_bool?: boolean;
  answer_number?: number;
  image_key?: string;
  comment?: string | null;
};

/**
 * POST /uploads/sign — §8. The photograph never passes through the platform:
 * sign, PUT the bytes to object storage, then PATCH the run task with the key.
 */
export type UploadSignRequest = {
  /** `spot_check`: `target_id` is the spot-check run and `capture_position` the prompt. */
  purpose: 'run_task' | 'spot_check';
  target_id: number;
  content_type: 'image/jpeg';
  /** Size of the photograph in bytes. The platform signs it into the upload and
   * requires it (1 byte to 10 MB). */
  content_length?: number;
  /** Only for `spot_check`: which prompt of the run the photograph answers. */
  capture_position?: number;
};

/** → 200. */
export type UploadSignResponse = {
  upload_url: string;
  method: 'PUT';
  headers: Record<string, string>;
  key: string;
  /** Seconds the upload location stays valid (platform only). */
  expires_in?: number;
};

/** API Contract §11 — where a person on the roster is enrolled. */
export type StaffOutlet = {
  outlet_id: number;
  /** False once they have been taken off that outlet's list; the row stays. */
  is_active: boolean;
};

/**
 * A person who needs attendance recorded. Not a user: no login, never in /users.
 * `outlets` holds only the outlets the caller may see.
 */
export type Staff = {
  id: number;
  full_name: string;
  staff_code: string | null;
  is_archived: boolean;
  outlets: StaffOutlet[];
};

/** GET /staff filters. `outletId` lists people active there; archived ones are opt-in. */
export type StaffQuery = {
  page: number;
  pageSize: number;
  outletId?: number;
  search?: string;
  includeArchived?: boolean;
};

/** POST /staff. A manager must give `outlet_ids`; an ADMIN or OWNER may enrol later. */
export type CreateStaffRequest = {
  full_name: string;
  staff_code?: string | null;
  outlet_ids?: number[];
};

/** PATCH /staff/{id} — name, code, archive. */
export type UpdateStaffRequest = Partial<
  Pick<Staff, 'full_name' | 'staff_code' | 'is_archived'>
>;

/** POST /staff/{id}/outlets — enrol, or set whether they are active there. */
export type EnrolStaffRequest = { outlet_id: number; is_active?: boolean };

/** Someone appointed to mark a configuration. */
export type AttendanceManager = {
  id: number;
  username: string;
  full_name: string;
};

/**
 * API Contract §11 — one attendance schedule at an outlet. An outlet may have
 * several (shifts). Never HOURLY: the platform refuses it (400 on `recurrence`).
 */
export type AttendanceConfig = {
  id: number;
  outlet_id: number;
  name: string;
  /** Phase 1 offers MANUAL only. */
  method: 'MANUAL';
  recurrence: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  /** HH:MM, business-local. */
  st_time: string;
  deadline_minutes: number;
  /** WEEKLY only; 1 = Monday … 7 = Sunday. */
  weekdays: number[] | null;
  /** MONTHLY only. */
  day_of_month: number | null;
  is_archived: boolean;
  managers: AttendanceManager[];
};

/** GET /attendance/configs filters. */
export type AttendanceConfigsQuery = {
  page: number;
  pageSize: number;
  outletId?: number;
  includeArchived?: boolean;
};

/** POST /attendance/configs. `weekdays` is WEEKLY only, `day_of_month` MONTHLY only. */
export type CreateAttendanceConfigRequest = Pick<
  AttendanceConfig,
  'outlet_id' | 'name' | 'recurrence' | 'st_time' | 'deadline_minutes'
> &
  Partial<Pick<AttendanceConfig, 'method' | 'weekdays' | 'day_of_month'>>;

/** PATCH /attendance/configs/{id} — everything but the outlet. */
export type UpdateAttendanceConfigRequest = Partial<
  Omit<CreateAttendanceConfigRequest, 'outlet_id'>
>;

/** POST /attendance/configs/{id}/managers. */
export type AppointManagerRequest = { user_id: number };

export type AttendanceMarkStatus =
  'UNMARKED' | 'PRESENT' | 'NOT_PRESENT' | 'NEEDS_REVIEW';

/** One kept correction on a mark, oldest first. */
export type AttendanceMarkChange = {
  from_status: AttendanceMarkStatus;
  to_status: AttendanceMarkStatus;
  changed_by: number;
  changed_at: string;
};

/**
 * API Contract §11 — one person's mark in one session, with its history.
 * NOT_PRESENT from `SYSTEM` means nobody marked them; from `MANUAL`, a manager
 * said they were absent. UNMARKED exists only while the session is OPEN.
 */
export type AttendanceMark = {
  id: number;
  staff: { id: number; full_name: string; staff_code: string | null };
  status: AttendanceMarkStatus;
  source: 'MANUAL' | 'RECOGNISED' | 'SYSTEM';
  confidence: number | null;
  note: string | null;
  marked_by: { id: number; full_name: string } | null;
  marked_at: string | null;
  changes: AttendanceMarkChange[];
};

/** `not_present` is a manager saying absent; `not_marked` is nobody checking. */
export type AttendanceCounts = {
  total: number;
  present: number;
  not_present: number;
  not_marked: number;
  needs_review: number;
  /** Open sessions only. */
  unmarked: number;
};

/** A session in a list: where, when, and how far marking has got. */
export type AttendanceSession = {
  id: number;
  config_id: number;
  config_name: string;
  outlet_id: number;
  outlet_name: string;
  method: 'MANUAL';
  status: 'OPEN' | 'FINALIZED';
  window_open: string;
  window_close: string;
  finalized_at: string | null;
  counts: AttendanceCounts;
};

/** GET /attendance/sessions/{id} — with the roster snapshot, by name. */
export type AttendanceSessionDetail = AttendanceSession & {
  marks: AttendanceMark[];
};

/** GET /attendance/sessions filters. `from`/`to` are dates (YYYY-MM-DD), both inclusive. */
export type AttendanceSessionsQuery = {
  page: number;
  pageSize: number;
  outletId?: number;
  state?: 'open' | 'upcoming' | 'closed';
  from?: string;
  to?: string;
};

/**
 * PATCH /attendance/marks/{id}. A manager sets PRESENT or NOT_PRESENT only; a mark
 * cannot be put back to unmarked. `note` left out stays, null clears it.
 */
export type MarkPersonRequest = {
  status: 'PRESENT' | 'NOT_PRESENT';
  note?: string | null;
};

export type InventoryUnit = 'KG' | 'G' | 'L' | 'ML' | 'COUNT';

/** API Contract §12. `balance` can go below zero. */
export type InventoryItem = {
  id: number;
  outlet_id: number;
  name: string;
  /** Exactly one; immutable once movements exist (409 `unit_locked`). */
  unit: InventoryUnit;
  reference_price: number | null;
  balance: number;
  is_archived: boolean;
};

/** GET /inventory/items filters. */
export type InventoryItemsQuery = {
  page: number;
  pageSize: number;
  outletId?: number;
  search?: string;
  includeArchived?: boolean;
};

/** POST /inventory/items. */
export type CreateInventoryItemRequest = {
  outlet_id: number;
  name: string;
  unit: InventoryUnit;
  reference_price?: number | null;
};

/** PATCH /inventory/items/{id} — name, reference price, archive; the unit until movements exist. */
export type UpdateInventoryItemRequest = Partial<
  Pick<InventoryItem, 'name' | 'unit' | 'reference_price' | 'is_archived'>
>;

export type InventoryMovementKind = 'ADD' | 'REMOVE' | 'COUNT';

/**
 * API Contract §12 — one append-only entry. On a COUNT, `quantity` is the observed
 * total, not a delta: below the balance sets `derived_out`, above it `derived_in`
 * (stock that arrived unrecorded — information, not an error).
 */
export type InventoryMovement = {
  id: number;
  item_id: number;
  kind: InventoryMovementKind;
  quantity: number;
  /** ADD only. */
  unit_price: number | null;
  note: string | null;
  derived_out: number | null;
  derived_in: number | null;
  balance_after: number;
  recorded_by: { id: number; full_name: string };
  recorded_at: string;
};

/** POST /inventory/items/{id}/movements. `unit_price` is for an ADD. */
export type RecordMovementRequest = {
  kind: InventoryMovementKind;
  quantity: number;
  unit_price?: number | null;
  note?: string | null;
  /**
   * The app's own id for the entry, made once when it is saved. Sent again with
   * the same key, the platform returns the movement already booked (200) instead
   * of booking it twice, so a lost reply can be resent safely (TODO B20).
   */
  client_key?: string;
};

/**
 * The movement log across an outlet's items, newest first: GET /inventory/movements
 * (outlet-wide) or, with an `itemId`, the item's own ledger. `from`/`to` are dates.
 */
export type InventoryMovementsQuery = {
  page: number;
  pageSize: number;
  outletId?: number;
  itemId?: number;
  from?: string;
  to?: string;
};

/**
 * The three report shapes are not in the API Contract yet; they follow the
 * mockup (INV-04), and the platform returns them as written here.
 */
export type StockOnHandReport = {
  outlet_id: number;
  as_of: string;
  items: {
    item_id: number;
    name: string;
    unit: InventoryUnit;
    balance: number;
  }[];
};

/**
 * `in` includes stock that arrived unrecorded (a COUNT above the balance). Live
 * items, and archived ones that moved in the range.
 */
export type StockSummaryReport = {
  outlet_id: number;
  from: string;
  to: string;
  items: {
    item_id: number;
    name: string;
    unit: InventoryUnit;
    opening: number;
    in: number;
    out: number;
    closing: number;
    /** An archived item, listed because it moved in the range. */
    is_archived: boolean;
  }[];
};

/**
 * Spend in rupees: only deliveries (ADD) that carried a unit price count, of
 * archived items too.
 */
export type StockSpendReport = {
  outlet_id: number;
  from: string;
  to: string;
  total: number;
  items: {
    item_id: number;
    name: string;
    unit: InventoryUnit;
    quantity: number;
    amount: number;
    /** An archived item, listed because it was bought in the range. */
    is_archived: boolean;
  }[];
};

/** GET /inventory/reports/* filters. */
export type StockReportQuery = {
  outletId: number;
  from?: string;
  to?: string;
};

/**
 * Someone who records stock at an outlet: GET, POST and DELETE /inventory/managers.
 * Not in API Contract §12 yet; the platform returns this shape.
 */
export type InventoryManager = {
  id: number;
  username: string;
  full_name: string;
};

// ---------------------------------------------------------------------------
// Week 9 — spot checks (API Contract §13, and Lamax's `apps/spotchecks`).
// ---------------------------------------------------------------------------

/** An inspectable part of an outlet (Schema `area`): `/outlets/{id}/areas` and `/areas/{id}`. */
export type Area = {
  id: number;
  outlet_id: number;
  name: string;
  /** Whether it may be picked for a spot check. */
  is_eligible: boolean;
  is_archived: boolean;
};

/** GET areas filters. */
export type AreasQuery = {
  outletId?: number;
  includeArchived?: boolean;
  page: number;
  pageSize: number;
};

/** POST an area. A name already used at the outlet is a 400 `validation_error` on `name` (Schema: `unique(outlet_id, name)`). */
export type CreateAreaRequest = {
  outlet_id: number;
  name: string;
  is_eligible?: boolean;
};

/** PATCH an area: rename, switch eligibility, archive. */
export type UpdateAreaRequest = Partial<
  Pick<Area, 'name' | 'is_eligible' | 'is_archived'>
>;

export type SpotCheckSubjectType = 'STAFF' | 'AREA';

/** As `checklist.recurrence`, never HOURLY for a spot check. */
export type SpotCheckRecurrence = 'DAILY' | 'WEEKLY' | 'MONTHLY';

/** What the manager is told to photograph, in order. */
export type SpotCheckCapture = {
  /** The platform's id, sent back on a save so the prompt stays the same one. A new prompt has none. */
  id?: number;
  position: number;
  prompt: string;
};

/**
 * What gets judged. 🔒 Never mapped to a capture: every assertion is judged against
 * the whole set. The platform lists only live items, so `is_archived` is false there.
 */
export type SpotCheckAssertion = {
  /** The platform's id, sent back on a save so the item stays the same one. A new item has none. */
  id?: number;
  position: number;
  text: string;
  /** 1–10, default 5. */
  weight: number;
  is_archived: boolean;
};

/** The template (Schema `spot_check`), with its prompts and items. */
export type SpotCheck = {
  id: number;
  outlet_id: number;
  name: string;
  subject_type: SpotCheckSubjectType;
  recurrence: SpotCheckRecurrence;
  /** `HH:MM`: when selection happens. */
  st_time: string;
  /** ISO weekdays 1–7, for WEEKLY; null otherwise. */
  weekdays: number[] | null;
  day_of_month: number | null;
  /** 15–30: reveal to deadline. */
  reveal_window_minutes: number;
  is_archived: boolean;
  captures: SpotCheckCapture[];
  assertions: SpotCheckAssertion[];
};

/** GET /spot-checks filters. */
export type SpotChecksQuery = {
  outletId?: number;
  includeArchived?: boolean;
  page: number;
  pageSize: number;
};

/** One item as the editor sends it: wording, weight, and whether it is archived. */
export type SpotCheckAssertionInput = Pick<
  SpotCheckAssertion,
  'id' | 'text' | 'weight' | 'is_archived'
>;

/**
 * The prompts and items of a whole editor, in order, written together: on the
 * platform they are the full new ordered lists, and what is left out is gone.
 * Positions are numbered 1 to n in the order given.
 */
export type SpotCheckLists = {
  captures?: SpotCheckCaptureRequest[];
  assertions?: SpotCheckAssertionInput[];
};

/** POST /spot-checks, with its prompts and items. */
export type CreateSpotCheckRequest = Pick<
  SpotCheck,
  | 'outlet_id'
  | 'name'
  | 'subject_type'
  | 'recurrence'
  | 'st_time'
  | 'weekdays'
  | 'day_of_month'
  | 'reveal_window_minutes'
> &
  SpotCheckLists;

/** PATCH /spot-checks/{id}: everything but the outlet. `is_archived: true` is `POST /spot-checks/{id}/archive`; the platform has no way back. */
export type UpdateSpotCheckRequest = Partial<
  Omit<CreateSpotCheckRequest, 'outlet_id'> & Pick<SpotCheck, 'is_archived'>
>;

/** One prompt as an editor sends it; `id` when the platform has it already. */
export type SpotCheckCaptureRequest = { id?: number; prompt: string };

/** Who takes spot checks at an outlet: `/outlets/{id}/spot-check-managers`, head office only. */
export type SpotCheckManager = {
  id: number;
  username: string;
  full_name: string;
};

/** A captured photograph; `captured_at` is set by the server. */
export type SpotCheckPhoto = {
  captured_at: string;
  /** Null once purged under the retention policy. */
  image_url: string | null;
  purged_at: string | null;
  captured_by: { id: number; full_name: string };
};

/** One prompt of a revealed run and its photograph, if sent. */
export type SpotCheckRunCapture = SpotCheckCapture & {
  photo: SpotCheckPhoto | null;
  /** Photos this one replaced on a retake, oldest first, each kept with its time. */
  earlier_photos: SpotCheckPhoto[];
};

export type SpotCheckOutcome =
  'PASS' | 'FAIL' | 'NEEDS_REVIEW' | 'PENDING_JUDGEMENT';

/** One row per assertion. 🔒 The original `outcome` is never overwritten by an override. */
export type SpotCheckResult = {
  id: number;
  assertion_position: number;
  /** Copied at creation: the snapshot. */
  assertion_text: string;
  outcome: SpotCheckOutcome;
  confidence: number | null;
  overridden_to: SpotCheckOutcome | null;
  override_note: string | null;
  overridden_by: { id: number; full_name: string } | null;
  overridden_at: string | null;
};

/**
 * `SCHEDULED` is a run before reveal; `FINALIZED` is closed. The contract returns
 * the first two; the Schema has `OPEN | FINALIZED` (Known Inconsistency #5).
 */
export type SpotCheckRunStatus = 'SCHEDULED' | 'OPEN' | 'FINALIZED';

/** How a closed run ended (`NOT_DONE` is a check nobody photographed). */
export type SpotCheckCompletion = 'DONE' | 'PARTIAL' | 'NOT_DONE';

/**
 * 🔒 `subject`, `revealed_at` and `window_close` are null until the reveal: nothing
 * else in the payload may give the subject away.
 */
export type SpotCheckRun = {
  id: number;
  spot_check_id: number;
  spot_check_name: string;
  outlet_id: number;
  status: SpotCheckRunStatus;
  subject:
    | { type: 'STAFF'; id: number; full_name: string }
    | { type: 'AREA'; id: number; name: string }
    | null;
  revealed_at: string | null;
  window_close: string | null;
  /** When the check was selected. Null until the reveal: before it, no time that could give the moment away is sent. */
  scheduled_for: string | null;
  /** The manager the subject was revealed to. */
  manager: { id: number; full_name: string } | null;
  captures: SpotCheckRunCapture[] | null;
  /** Null while the run is open or scheduled. */
  completion: SpotCheckCompletion | null;
  /** Null when the caller may not see this run's outcomes (another manager's). */
  results: SpotCheckResult[] | null;
  /** Compliance 0 to 1, once the run is scored; null otherwise and for a caller who may not see results. */
  score?: number | null;
};

/**
 * What a closed run comes to as a whole, the first that applies: `assessing` (a result
 * still pending, or none written yet), `review`, `failed`, `not_done` (no photograph),
 * `passed`. The platform's `run_verdict`; `?verdict=` takes all but `assessing`.
 */
export type SpotCheckVerdict =
  'assessing' | 'review' | 'failed' | 'not_done' | 'passed';

/**
 * GET /spot-check-runs filters. `outcome` matches a result's effective (overridden)
 * outcome; `verdict` matches the closed run as a whole, and lists closed runs only.
 */
export type SpotCheckRunsQuery = {
  state?: 'revealed' | 'scheduled' | 'closed';
  outletId?: number;
  outcome?: SpotCheckOutcome;
  verdict?: Exclude<SpotCheckVerdict, 'assessing'>;
  /** With `scheduled`: only what opens before midnight tonight, not tomorrow's. */
  today?: boolean;
  page: number;
  pageSize: number;
};

/** POST /spot-check-runs/{id}/photos. A late photo is a 409 `window_closed`; a retake replaces the photo for that prompt. */
export type SubmitSpotCheckPhotoRequest = {
  capture_position: number;
  image_key: string;
};

/** PATCH /spot-check-results/{id}. `override_note` is required (400 without). */
export type OverrideSpotCheckResultRequest = {
  overridden_to: Exclude<SpotCheckOutcome, 'PENDING_JUDGEMENT'>;
  override_note: string;
};

/** API Contract §9 — a person, as an incident names who resolved it. */
export type PersonRef = { id: number; full_name: string };

/** API Contract §9 — a checklist or an outlet, named. */
export type NamedRef = { id: number; name: string };

export type IncidentStatus = 'OPEN' | 'RESOLVED';

/**
 * API Contract §9 — one incident per imperfect run, raised when the run
 * finalises below a perfect score. `score` is compliance from 0 to 1 (1 is
 * perfect); show it as a percentage and never rescale it here. Resolving never
 * changes it.
 */
export type Incident = {
  id: number;
  run_id: number;
  /** The checklist at this outlet: where its team is changed. Optional as `cl_admins`. */
  assignment_id?: number;
  checklist: NamedRef;
  outlet: NamedRef;
  window_open: string;
  window_close: string;
  score: number;
  missed_count: number;
  failed_count: number;
  rushed: boolean;
  status: IncidentStatus;
  resolved_by: PersonRef | null;
  resolved_at: string | null;
  created_at: string;
  /**
   * The Checklist Managers who resolve it, by name; empty when there are none.
   * Optional only because an issue saved before the field existed may be read
   * back from storage.
   */
  cl_admins?: PersonRef[];
};

/** GET /incidents/{id} — adds every failed and missed task, in position order. */
export type IncidentDetail = Incident & { tasks: RunTask[] };

/** GET /incidents filters. The platform answers OPEN unless told otherwise. */
export type IncidentsQuery = {
  page: number;
  pageSize: number;
  status?: IncidentStatus | 'ALL';
  outletId?: number;
  checklistId?: number;
};

/**
 * GET /reports/checklist/{id}/outlets — the same checklist at every outlet.
 * `score` is the mean of the finalised runs that closed in the last `days`
 * days, null when there are none; `latest_run` is the most recent closed one.
 * Lowest-first and "today only" are the screen's to do from these.
 */
export type ChecklistOutletsReport = {
  checklist: NamedRef;
  days: number;
  outlets: {
    assignment_id: number;
    outlet: NamedRef;
    score: number | null;
    runs_counted: number;
    latest_run: {
      run_id: number;
      score: number | null;
      window_open: string;
      window_close: string;
    } | null;
  }[];
};

/** One closed period in GET /reports/checklist/{id}/history, newest first. */
export type ChecklistHistoryRow = {
  run_id: number;
  window_open: string;
  window_close: string;
  score: number | null;
  missed_count: number;
  failed_count: number;
  rushed: boolean;
  /** The issue this period raised, or null if it raised none. */
  incident_id: number | null;
  incident_status: IncidentStatus | null;
};

/**
 * GET /reports/checklist/{id}/history filters. Without `assignmentId` the
 * platform answers for the caller's only outlet, and 400 if there are several.
 * `from` and `to` are dates (YYYY-MM-DD), inclusive, on the day each period closed.
 */
export type ChecklistHistoryQuery = {
  page: number;
  pageSize: number;
  assignmentId?: number;
  from?: string;
  to?: string;
};

/**
 * GET /reports/at-risk — the worst runs among those that closed in the last
 * `hours` hours (fixed at 24, no parameter), at most five. Empty means nothing
 * went wrong. ADMIN and OWNER only.
 */
export type AtRiskReport = {
  hours: number;
  results: {
    run_id: number;
    checklist: NamedRef;
    outlet: NamedRef;
    window_open: string;
    window_close: string;
    score: number;
    missed_count: number;
    failed_count: number;
    rushed: boolean;
    incident_id: number | null;
    cl_admins: PersonRef[];
  }[];
};

/**
 * GET /reports/home/live — Home's Happening now (API Contract §10): at most five
 * items, open ones closing soonest first, then today's upcoming ones opening
 * soonest first. `done` of `total` is tasks answered, or people marked.
 */
export type HomeLiveItem = {
  kind: 'run' | 'attendance';
  state: 'open' | 'upcoming';
  id: number;
  name: string;
  outlet: NamedRef;
  window_open: string;
  window_close: string;
  done: number;
  total: number;
};

/** `runs_open` and `runs_upcoming` count every such run, not just the five. */
export type HomeLive = {
  items: HomeLiveItem[];
  runs_open: number;
  runs_upcoming: number;
};

/**
 * GET /reports/home/checklists — finalised runs in a range, as counts. A run
 * passed at a score of 1.0. `by_day` has no row for a checklist that did not run
 * that day. `outlets` is every live outlet, or the one asked.
 */
export type HomeChecklists = {
  from: string;
  to: string;
  completed: number;
  passed: number;
  failed: number;
  by_day: {
    date: string;
    checklist: NamedRef;
    passed: number;
    failed: number;
  }[];
  outlets: { outlet: NamedRef; passed: number; completed: number }[];
};

/** A statement of a spot check, with how often it failed and was judged. */
export type HomeMostFailed = {
  spot_check: NamedRef;
  text: string;
  failed: number;
  checked: number;
};

/** One of the three latest spot checks with a failed result. */
export type HomeLatestFailure = {
  run_id: number;
  window_close: string;
  outlet: NamedRef;
  spot_check: NamedRef;
  subject: { type: 'STAFF' | 'AREA'; id: number; name: string };
  /** The first failed statement; `more` is how many others failed. */
  statement: string;
  more: number;
  /** A manager set the failure; `confidence` is then null. */
  overridden: boolean;
  /** The judge's confidence, 0–1. */
  confidence: number | null;
  partial: boolean;
  /** Null once the photo is purged. */
  thumbnail_url: string | null;
};

/**
 * GET /reports/home/spot-checks — finalised spot checks in a range, each counted
 * by its final verdict. `completed` is every run but `not_done`; a `partial` one
 * counts in neither passed nor failed.
 */
/** One business day of the spot-check screen's Last 7 days: runs closed that day, each by its verdict. */
export type HomeSpotCheckDay = {
  /** YYYY-MM-DD */
  date: string;
  passed: number;
  failed: number;
  review: number;
  not_done: number;
};

export type HomeSpotChecks = {
  from: string;
  to: string;
  completed: number;
  passed: number;
  failed: number;
  need_review: number;
  partial: number;
  not_done: number;
  most_failed: HomeMostFailed[];
  latest_failures: HomeLatestFailure[];
  outlets: {
    outlet: NamedRef;
    enabled: boolean;
    passed: number;
    completed: number;
  }[];
  /** Every day of the range, oldest first. Not the card's classing: review comes before a failure. */
  days: HomeSpotCheckDay[];
};

/**
 * GET /attendance/home — marks of finalised sessions in a range. `rate` is present
 * out of present, absent and not marked, 0–1; null when nobody was counted.
 */
export type HomeAttendance = {
  from: string;
  to: string;
  present: number;
  absent: number;
  not_marked: number;
  rate: number | null;
  /** The 14 days ending `to`, oldest first. */
  trend: { date: string; rate: number | null }[];
  outlets: { outlet: NamedRef; enabled: boolean; rate: number | null }[];
  /** At most three; empty for a one-day range. */
  most_missed: {
    staff: PersonRef;
    absent: number;
    not_marked: number;
  }[];
};

/** GET /inventory/reports/in-stock — live items with a balance above zero. */
export type InStockReport = {
  outlet_id: number | null;
  in_stock: number;
  total: number;
};

/** A range of business days, both inclusive, as YYYY-MM-DD. */
export type DaySpan = { from: string; to: string };
