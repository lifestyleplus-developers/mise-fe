/** The transport seam. */
import type {
  AddMemberRequest,
  AnswerTaskRequest,
  AtRiskReport,
  ChecklistHistoryQuery,
  ChecklistHistoryRow,
  ChecklistOutletsReport,
  Incident,
  IncidentDetail,
  IncidentsQuery,
  AppointManagerRequest,
  AttendanceConfig,
  AttendanceConfigsQuery,
  AttendanceMark,
  AttendanceSession,
  AttendanceSessionDetail,
  AttendanceSessionsQuery,
  Candidate,
  CandidatesQuery,
  Checklist,
  ChecklistDetail,
  ChecklistListItem,
  CreateAttendanceConfigRequest,
  CreateChecklistRequest,
  CreateChecklistWithSetupRequest,
  CreateInventoryItemRequest,
  CreateOutletRequest,
  CreateStaffRequest,
  CreateTaskRequest,
  CreateUserRequest,
  EnrolStaffRequest,
  InventoryItem,
  InventoryItemsQuery,
  InventoryManager,
  InventoryMovement,
  InventoryMovementsQuery,
  LoginRequest,
  LoginResponse,
  MarkPersonRequest,
  MeResponse,
  Outlet,
  OutletAssignment,
  Page,
  RecordMovementRequest,
  ReorderTasksRequest,
  ResetPasswordRequest,
  Run,
  RunDetail,
  RunTask,
  Staff,
  StaffQuery,
  StockOnHandReport,
  StockReportQuery,
  StockSpendReport,
  StockSummaryReport,
  Task,
  Team,
  UpdateAttendanceConfigRequest,
  UpdateChecklistRequest,
  UpdateInventoryItemRequest,
  UpdateMeRequest,
  UpdateOutletRequest,
  UpdateStaffRequest,
  UpdateTaskRequest,
  UpdateUserRequest,
  UploadSignRequest,
  UploadSignResponse,
  User,
  UsersQuery,
  Area,
  AreasQuery,
  CreateAreaRequest,
  CreateSpotCheckRequest,
  OverrideSpotCheckResultRequest,
  SpotCheck,
  SpotCheckManager,
  SpotCheckResult,
  SpotCheckRun,
  SpotCheckRunsQuery,
  SpotChecksQuery,
  SubmitSpotCheckPhotoRequest,
  UpdateAreaRequest,
  UpdateSpotCheckRequest,
  AddOutletWithManagersRequest,
  AddedOutlet,
  DaySpan,
  HomeAttendance,
  HomeChecklists,
  HomeLive,
  HomeSpotChecks,
  InStockReport,
} from './types';

import { loginRequest, logoutRequest, pushTokenRequest } from './auth-api';
import { ApiError, request as call, requestAll } from './http';

/**
 * The platform records the first mark as a change too (`UNMARKED` to a status).
 * It is not a correction: the row would show "Not marked → Present" and lose its
 * "who and when" line. Keep only real corrections.
 */
function withoutFirstMark(mark: AttendanceMark): AttendanceMark {
  return {
    ...mark,
    changes: mark.changes.filter((change) => change.from_status !== 'UNMARKED'),
  };
}

export { ApiError };

export const api = {
  auth: {
    /** POST /auth/login */
    login(request: LoginRequest): Promise<LoginResponse> {
      return loginRequest(request);
    },

    /** GET /auth/me — called on every launch; it drives navigation (§2). */
    me(): Promise<MeResponse> {
      return call<MeResponse>('/auth/me');
    },

    /** PATCH /auth/me — returns the updated identity. */
    updateMe(request: UpdateMeRequest): Promise<MeResponse> {
      return call<MeResponse>('/auth/me', { method: 'PATCH', body: request });
    },

    /** PATCH /auth/push-token. Sign-out sends `null` itself, inside `logout`. */
    setPushToken(pushToken: string | null): Promise<void> {
      return pushTokenRequest(pushToken);
    },

    /** POST /auth/logout */
    logout(): Promise<void> {
      return logoutRequest();
    },
  },
  outlets: {
    /** GET /outlets?include_archived=true */
    list(): Promise<Outlet[]> {
      return requestAll<Outlet>('/outlets', { include_archived: true });
    },

    /** GET /outlets/{id} */
    get(id: number): Promise<Outlet> {
      return call<Outlet>(`/outlets/${id}`);
    },

    /** POST /outlets */
    create(request: CreateOutletRequest): Promise<Outlet> {
      return call<Outlet>('/outlets', { method: 'POST', body: request });
    },

    /** PATCH /outlets/{id} */
    update(id: number, request: UpdateOutletRequest): Promise<Outlet> {
      return call<Outlet>(`/outlets/${id}`, { method: 'PATCH', body: request });
    },

    /** POST /outlets/{id}/archive */
    archive(id: number): Promise<Outlet> {
      return call<Outlet>(`/outlets/${id}/archive`, { method: 'POST' });
    },
  },
  runs: {
    /** GET /runs — only what the caller may act on; closed runs never come back. */
    list(): Promise<Run[]> {
      return requestAll<Run>('/runs');
    },

    /** GET /runs/{id} — the run with its tasks and answers. */
    get(id: number): Promise<RunDetail> {
      return call<RunDetail>(`/runs/${id}`);
    },
  },
  runTasks: {
    /**
     * PATCH /run-tasks/{id} — one answer, written as it is given (§7). The
     * platform returns 409 `window_closed` outside the window, 403 for a
     * supervisor, and 400 `comment_required_on_failure` without a comment.
     */
    answer(id: number, request: AnswerTaskRequest): Promise<RunTask> {
      return call<RunTask>(`/run-tasks/${id}`, {
        method: 'PATCH',
        body: request,
      });
    },
  },
  uploads: {
    /**
     * POST /uploads/sign — §8. The photo is PUT straight to storage, then the
     * object key is written against the run task.
     */
    sign(request: UploadSignRequest): Promise<UploadSignResponse> {
      return call<UploadSignResponse>('/uploads/sign', {
        method: 'POST',
        body: request,
      });
    },
  },
  checklists: {
    /**
     * GET /checklists?page=&page_size= — scoped to what the caller can see.
     * `archivedOnly` is the admin list's Archived filter: only archived checklists come
     * back, and the server applies it so no page is fetched just to be thrown away.
     * It is `?is_archived=true`; the Active view sends `?is_archived=false`.
     */
    list(
      page: number,
      pageSize: number,
      options?: { archivedOnly?: boolean; search?: string },
    ): Promise<Page<ChecklistListItem>> {
      return call<Page<ChecklistListItem>>('/checklists', {
        query: {
          page,
          page_size: pageSize,
          is_archived: options?.archivedOnly ?? false,
          search: options?.search || undefined,
        },
      });
    },

    /** GET /checklists/{id} — with its tasks. */
    get(id: number): Promise<ChecklistDetail> {
      return call<ChecklistDetail>(`/checklists/${id}`);
    },

    /** POST /checklists — ADMIN/OWNER. 409 `window_overlaps_next_period`. */
    create(request: CreateChecklistRequest): Promise<Checklist> {
      return call<Checklist>('/checklists', { method: 'POST', body: request });
    },

    /**
     * POST /checklists/with-setup — ADMIN/OWNER. The checklist, its tasks and its
     * outlets with their managers in one save; on any failure nothing is saved.
     */
    createWithSetup(
      request: CreateChecklistWithSetupRequest,
    ): Promise<ChecklistDetail> {
      return call<ChecklistDetail>('/checklists/with-setup', {
        method: 'POST',
        body: request,
      });
    },

    /**
     * PATCH /checklists/{id} — name and schedule. Reaches today's runs that have
     * not opened yet; a run already open keeps its times.
     */
    update(id: number, request: UpdateChecklistRequest): Promise<Checklist> {
      return call<Checklist>(`/checklists/${id}`, {
        method: 'PATCH',
        body: request,
      });
    },

    /** POST /checklists/{id}/archive */
    archive(id: number): Promise<Checklist> {
      return call<Checklist>(`/checklists/${id}/archive`, { method: 'POST' });
    },

    /** GET /checklists/{id}/tasks — ordered. */
    tasks(id: number): Promise<Task[]> {
      return requestAll<Task>(`/checklists/${id}/tasks`);
    },

    /** POST /checklists/{id}/tasks */
    createTask(id: number, request: CreateTaskRequest): Promise<Task> {
      return call<Task>(`/checklists/${id}/tasks`, {
        method: 'POST',
        body: request,
      });
    },

    /** POST /checklists/{id}/tasks/reorder — every task id, once, in order. */
    reorderTasks(id: number, request: ReorderTasksRequest): Promise<Task[]> {
      return call<Task[]>(`/checklists/${id}/tasks/reorder`, {
        method: 'POST',
        body: request,
      });
    },

    /** GET /checklists/{id}/assignments — the outlets it runs or ran at. */
    assignments(id: number): Promise<OutletAssignment[]> {
      return requestAll<OutletAssignment>(`/checklists/${id}/assignments`);
    },

    /**
     * POST /checklists/{id}/assignments/with-managers — one outlet, added or
     * switched back on, with the final set of its Checklist Managers, in one
     * save. A listed Team Member moves up; a manager not listed is taken off.
     */
    addWithManagers(
      id: number,
      request: AddOutletWithManagersRequest,
    ): Promise<AddedOutlet> {
      return call<AddedOutlet>(`/checklists/${id}/assignments/with-managers`, {
        method: 'POST',
        body: request,
      });
    },
  },
  tasks: {
    /** PATCH /tasks/{id} — the answer type is fixed. */
    update(id: number, request: UpdateTaskRequest): Promise<Task> {
      return call<Task>(`/tasks/${id}`, { method: 'PATCH', body: request });
    },

    /** POST /tasks/{id}/archive */
    archive(id: number): Promise<void> {
      return call<Task>(`/tasks/${id}/archive`, { method: 'POST' }).then(
        () => undefined,
      );
    },
  },
  assignments: {
    /** DELETE /assignments/{id} — deactivates; history survives. */
    deactivate(id: number): Promise<void> {
      return call<void>(`/assignments/${id}`, { method: 'DELETE' });
    },

    /**
     * GET /assignments/{id}/members — both buckets. Only for an admin or this
     * assignment's own supervisor (403 `not_your_assignment` otherwise).
     * `includeRemoved` adds `removed`: the people taken off, latest first.
     */
    members(id: number, options?: { includeRemoved?: boolean }): Promise<Team> {
      return call<Team>(`/assignments/${id}/members`, {
        query: { include_removed: options?.includeRemoved },
      });
    },

    /**
     * GET /assignments/{id}/candidates?search=&page=&page_size= — the people who
     * could be added: active, and not on the assignment. A Checklist Manager may
     * read this where they may not read /users.
     */
    candidates(id: number, query: CandidatesQuery): Promise<Page<Candidate>> {
      return call<Page<Candidate>>(`/assignments/${id}/candidates`, {
        query: {
          search: query.search,
          page: query.page,
          page_size: query.pageSize,
        },
      });
    },

    /**
     * POST /assignments/{id}/members — 409 `role_conflict` if already on it in
     * the other role. Answers with the team as GET gives it.
     */
    addMember(id: number, request: AddMemberRequest): Promise<Team> {
      return call<Team>(`/assignments/${id}/members`, {
        method: 'POST',
        body: request,
      });
    },

    /** DELETE /assignments/{id}/members/{user_id} */
    removeMember(id: number, userId: number): Promise<void> {
      return call<void>(`/assignments/${id}/members/${userId}`, {
        method: 'DELETE',
      });
    },
  },
  users: {
    /** GET /users?role=&is_active=&search=&page=&page_size= */
    list(query: UsersQuery): Promise<Page<User>> {
      return call<Page<User>>('/users', {
        query: {
          role: query.role,
          is_active: query.isActive,
          search: query.search,
          page: query.page,
          page_size: query.pageSize,
        },
      });
    },

    /** GET /users/{id} */
    get(id: number): Promise<User> {
      return call<User>(`/users/${id}`);
    },

    /** POST /users */
    create(request: CreateUserRequest): Promise<User> {
      return call<User>('/users', { method: 'POST', body: request });
    },

    /** PATCH /users/{id} */
    update(id: number, request: UpdateUserRequest): Promise<User> {
      return call<User>(`/users/${id}`, { method: 'PATCH', body: request });
    },

    /** POST /users/{id}/reset-password */
    resetPassword(id: number, request: ResetPasswordRequest): Promise<void> {
      return call<void>(`/users/${id}/reset-password`, {
        method: 'POST',
        body: request,
      });
    },
  },
  staff: {
    /** GET /staff?outlet_id=&search=&include_archived= */
    list(query: StaffQuery): Promise<Page<Staff>> {
      return call<Page<Staff>>('/staff', {
        query: {
          outlet_id: query.outletId,
          search: query.search,
          include_archived: query.includeArchived,
          page: query.page,
          page_size: query.pageSize,
        },
      });
    },

    /** POST /staff */
    create(request: CreateStaffRequest): Promise<Staff> {
      return call<Staff>('/staff', { method: 'POST', body: request });
    },

    /** PATCH /staff/{id} — name, code, archive. */
    update(id: number, request: UpdateStaffRequest): Promise<Staff> {
      return call<Staff>(`/staff/${id}`, { method: 'PATCH', body: request });
    },

    /** POST /staff/{id}/outlets — enrol, or set whether they are active there. */
    enrol(id: number, request: EnrolStaffRequest): Promise<Staff> {
      return call<Staff>(`/staff/${id}/outlets`, {
        method: 'POST',
        body: request,
      });
    },
  },
  attendance: {
    /** GET /attendance/configs?outlet_id=&include_archived= */
    configs(query: AttendanceConfigsQuery): Promise<Page<AttendanceConfig>> {
      return call<Page<AttendanceConfig>>('/attendance/configs', {
        query: {
          outlet_id: query.outletId,
          include_archived: query.includeArchived,
          page: query.page,
          page_size: query.pageSize,
        },
      });
    },

    /** POST /attendance/configs */
    createConfig(
      request: CreateAttendanceConfigRequest,
    ): Promise<AttendanceConfig> {
      return call<AttendanceConfig>('/attendance/configs', {
        method: 'POST',
        body: request,
      });
    },

    /** PATCH /attendance/configs/{id} */
    updateConfig(
      id: number,
      request: UpdateAttendanceConfigRequest,
    ): Promise<AttendanceConfig> {
      return call<AttendanceConfig>(`/attendance/configs/${id}`, {
        method: 'PATCH',
        body: request,
      });
    },

    /** POST /attendance/configs/{id}/archive */
    archiveConfig(id: number): Promise<AttendanceConfig> {
      return call<AttendanceConfig>(`/attendance/configs/${id}/archive`, {
        method: 'POST',
      });
    },

    /** POST /attendance/configs/{id}/managers */
    appointManager(
      id: number,
      request: AppointManagerRequest,
    ): Promise<AttendanceConfig> {
      return call<AttendanceConfig>(`/attendance/configs/${id}/managers`, {
        method: 'POST',
        body: request,
      });
    },

    /** DELETE /attendance/configs/{id}/managers/{user_id} */
    removeManager(id: number, userId: number): Promise<void> {
      return call<void>(`/attendance/configs/${id}/managers/${userId}`, {
        method: 'DELETE',
      });
    },

    /** GET /attendance/sessions?outlet_id=&state=&from=&to= */
    sessions(query: AttendanceSessionsQuery): Promise<Page<AttendanceSession>> {
      return call<Page<AttendanceSession>>('/attendance/sessions', {
        query: {
          outlet_id: query.outletId,
          state: query.state,
          from: query.from,
          to: query.to,
          page: query.page,
          page_size: query.pageSize,
        },
      });
    },

    /** GET /attendance/sessions/{id} — with the roster snapshot. */
    session(id: number): Promise<AttendanceSessionDetail> {
      return call<AttendanceSessionDetail>(`/attendance/sessions/${id}`).then(
        (detail) => ({
          ...detail,
          marks: detail.marks.map(withoutFirstMark),
        }),
      );
    },

    /** PATCH /attendance/marks/{id} */
    mark(id: number, request: MarkPersonRequest): Promise<AttendanceMark> {
      return call<AttendanceMark>(`/attendance/marks/${id}`, {
        method: 'PATCH',
        body: request,
      }).then(withoutFirstMark);
    },
  },
  inventory: {
    /** GET /inventory/items?outlet_id=&search=&include_archived= */
    items(query: InventoryItemsQuery): Promise<Page<InventoryItem>> {
      return call<Page<InventoryItem>>('/inventory/items', {
        query: {
          outlet_id: query.outletId,
          search: query.search,
          include_archived: query.includeArchived,
          page: query.page,
          page_size: query.pageSize,
        },
      });
    },

    /** POST /inventory/items */
    createItem(request: CreateInventoryItemRequest): Promise<InventoryItem> {
      return call<InventoryItem>('/inventory/items', {
        method: 'POST',
        body: request,
      });
    },

    /** PATCH /inventory/items/{id} */
    updateItem(
      id: number,
      request: UpdateInventoryItemRequest,
    ): Promise<InventoryItem> {
      return call<InventoryItem>(`/inventory/items/${id}`, {
        method: 'PATCH',
        body: request,
      });
    },

    /**
     * GET /inventory/items/{id}/movements, or without an `itemId` the outlet-wide
     * log, GET /inventory/movements?outlet_id=. Both newest first.
     */
    movements(
      query: InventoryMovementsQuery,
    ): Promise<Page<InventoryMovement>> {
      if (query.itemId === undefined) {
        return call<Page<InventoryMovement>>('/inventory/movements', {
          query: {
            outlet_id: query.outletId,
            from: query.from,
            to: query.to,
            page: query.page,
            page_size: query.pageSize,
          },
        });
      }
      return call<Page<InventoryMovement>>(
        `/inventory/items/${query.itemId}/movements`,
        {
          query: {
            from: query.from,
            to: query.to,
            page: query.page,
            page_size: query.pageSize,
          },
        },
      );
    },

    /** POST /inventory/items/{id}/movements — append-only. */
    record(
      itemId: number,
      request: RecordMovementRequest,
    ): Promise<InventoryMovement> {
      return call<InventoryMovement>(`/inventory/items/${itemId}/movements`, {
        method: 'POST',
        body: request,
      });
    },

    /** GET /inventory/managers?outlet_id= — Inventory Managers of an outlet. */
    managers(outletId: number): Promise<InventoryManager[]> {
      return requestAll<InventoryManager>('/inventory/managers', {
        outlet_id: outletId,
      });
    },

    /** POST /inventory/managers — appoint an Inventory Manager. */
    appointManager(outletId: number, userId: number): Promise<void> {
      return call<InventoryManager>('/inventory/managers', {
        method: 'POST',
        body: { outlet_id: outletId, user_id: userId },
      }).then(() => undefined);
    },

    /** DELETE /inventory/managers/{user_id}?outlet_id= — remove one. */
    removeManager(outletId: number, userId: number): Promise<void> {
      return call<void>(`/inventory/managers/${userId}`, {
        method: 'DELETE',
        query: { outlet_id: outletId },
      });
    },

    /** GET /inventory/reports/stock-on-hand?outlet_id= */
    stockOnHand(
      query: Pick<StockReportQuery, 'outletId'>,
    ): Promise<StockOnHandReport> {
      return call<StockOnHandReport>('/inventory/reports/stock-on-hand', {
        query: { outlet_id: query.outletId },
      });
    },

    /** GET /inventory/reports/summary?outlet_id=&from=&to= */
    summary(query: StockReportQuery): Promise<StockSummaryReport> {
      return call<StockSummaryReport>('/inventory/reports/summary', {
        query: {
          outlet_id: query.outletId,
          from: query.from,
          to: query.to,
        },
      });
    },

    /** GET /inventory/reports/spend?outlet_id=&from=&to= */
    spend(query: StockReportQuery): Promise<StockSpendReport> {
      return call<StockSpendReport>('/inventory/reports/spend', {
        query: {
          outlet_id: query.outletId,
          from: query.from,
          to: query.to,
        },
      });
    },
  },
  incidents: {
    /**
     * GET /incidents — OPEN unless `status` says otherwise, newest first, 25 a
     * page. ADMIN and OWNER see all; a CL_ADMIN only their own assignments.
     */
    list(query: IncidentsQuery): Promise<Page<Incident>> {
      return call<Page<Incident>>('/incidents', {
        query: {
          status: query.status,
          outlet_id: query.outletId,
          checklist_id: query.checklistId,
          page: query.page,
          page_size: query.pageSize,
        },
      });
    },

    /** GET /incidents/{id} — with its failed and missed tasks. 404 when not yours. */
    get(id: number): Promise<IncidentDetail> {
      return call<IncidentDetail>(`/incidents/${id}`);
    },

    /**
     * POST /incidents/{id}/resolve — the incident back, score unchanged.
     * Resolving a resolved incident is a 200 that keeps the first resolver.
     */
    resolve(id: number): Promise<Incident> {
      return call<Incident>(`/incidents/${id}/resolve`, { method: 'POST' });
    },
  },
  reports: {
    /** GET /reports/checklist/{id}/outlets — the checklist scored at each outlet. */
    checklistOutlets(checklistId: number): Promise<ChecklistOutletsReport> {
      return call<ChecklistOutletsReport>(
        `/reports/checklist/${checklistId}/outlets`,
      );
    },

    /** GET /reports/checklist/{id}/history — one outlet's closed periods, newest first. */
    checklistHistory(
      checklistId: number,
      query: ChecklistHistoryQuery,
    ): Promise<Page<ChecklistHistoryRow>> {
      return call<Page<ChecklistHistoryRow>>(
        `/reports/checklist/${checklistId}/history`,
        {
          query: {
            assignment_id: query.assignmentId,
            from: query.from,
            to: query.to,
            page: query.page,
            page_size: query.pageSize,
          },
        },
      );
    },

    /** GET /reports/at-risk — ADMIN and OWNER; no lookback parameter (§10). */
    atRisk(): Promise<AtRiskReport> {
      return call<AtRiskReport>('/reports/at-risk');
    },

    /** GET /reports/home/live?outlet_id= — Happening now; every outlet without one. */
    homeLive(outletId?: number): Promise<HomeLive> {
      return call<HomeLive>('/reports/home/live', {
        query: { outlet_id: outletId },
      });
    },

    /** GET /reports/home/checklists?from=&to=&outlet_id= */
    homeChecklists(span: DaySpan, outletId?: number): Promise<HomeChecklists> {
      return call<HomeChecklists>('/reports/home/checklists', {
        query: { from: span.from, to: span.to, outlet_id: outletId },
      });
    },

    /**
     * GET /reports/home/spot-checks?from=&to=&outlet_id= — every outlet with spot checks
     * on, or the one given (404 unless it is live with spot checks on).
     */
    homeSpotChecks(span: DaySpan, outletId?: number): Promise<HomeSpotChecks> {
      return call<HomeSpotChecks>('/reports/home/spot-checks', {
        query: { from: span.from, to: span.to, outlet_id: outletId },
      });
    },

    /** GET /attendance/home?from=&to=&outlet_id= — 404 for an outlet with attendance off. */
    homeAttendance(span: DaySpan, outletId?: number): Promise<HomeAttendance> {
      return call<HomeAttendance>('/attendance/home', {
        query: { from: span.from, to: span.to, outlet_id: outletId },
      });
    },

    /** GET /inventory/reports/in-stock?outlet_id= — every outlet without one. */
    inStock(outletId?: number): Promise<InStockReport> {
      return call<InStockReport>('/inventory/reports/in-stock', {
        query: { outlet_id: outletId },
      });
    },
  },
  spotChecks: {
    /**
     * GET /outlets/{id}/areas. The platform lists areas per outlet, so with no outlet
     * there is nothing to ask for.
     */
    areas(query: AreasQuery): Promise<Page<Area>> {
      if (query.outletId === undefined) {
        return Promise.resolve({
          count: 0,
          next: null,
          previous: null,
          results: [],
        });
      }
      return call<Page<Area>>(`/outlets/${query.outletId}/areas`, {
        query: {
          include_archived: query.includeArchived,
          page: query.page,
          page_size: query.pageSize,
        },
      });
    },

    /** POST /outlets/{id}/areas: the outlet is in the path, not the body. */
    createArea(request: CreateAreaRequest): Promise<Area> {
      const { outlet_id, ...body } = request;
      return call<Area>(`/outlets/${outlet_id}/areas`, {
        method: 'POST',
        body,
      });
    },

    /** PATCH /areas/{id} */
    updateArea(id: number, request: UpdateAreaRequest): Promise<Area> {
      return call<Area>(`/areas/${id}`, { method: 'PATCH', body: request });
    },

    /** GET /spot-checks?outlet_id=&include_archived= */
    checks(query: SpotChecksQuery): Promise<Page<SpotCheck>> {
      return call<Page<SpotCheck>>('/spot-checks', {
        query: {
          outlet_id: query.outletId,
          include_archived: query.includeArchived,
          page: query.page,
          page_size: query.pageSize,
        },
      });
    },

    /** GET /spot-checks/{id}: the check with its prompts and items. */
    check(id: number): Promise<SpotCheck> {
      return call<SpotCheck>(`/spot-checks/${id}`);
    },

    /** POST /spot-checks: the check with its prompts and items, in one call. */
    createCheck(request: CreateSpotCheckRequest): Promise<SpotCheck> {
      return call<SpotCheck>('/spot-checks', { method: 'POST', body: request });
    },

    /**
     * PATCH /spot-checks/{id}. The prompts and items, when sent, are the whole new
     * lists. Archiving is its own call (`POST /spot-checks/{id}/archive`), and the
     * platform has no way to bring a check back. What the platform fixes at creation
     * (the subject and the outlet) is left out, since it refuses them.
     */
    updateCheck(
      id: number,
      request: UpdateSpotCheckRequest,
    ): Promise<SpotCheck> {
      const { is_archived, subject_type: _subject, ...rest } = request;
      if (is_archived === true) {
        return call<SpotCheck>(`/spot-checks/${id}/archive`, {
          method: 'POST',
        });
      }
      return call<SpotCheck>(`/spot-checks/${id}`, {
        method: 'PATCH',
        body: rest,
      });
    },

    /** GET /outlets/{id}/spot-check-managers: head office only; a plain list. */
    managers(outletId: number): Promise<SpotCheckManager[]> {
      return call<SpotCheckManager[]>(
        `/outlets/${outletId}/spot-check-managers`,
      );
    },

    /** POST /outlets/{id}/spot-check-managers. Appointing twice is a no-op. */
    async appointManager(outletId: number, userId: number): Promise<void> {
      await call<SpotCheckManager>(`/outlets/${outletId}/spot-check-managers`, {
        method: 'POST',
        body: { user_id: userId },
      });
    },

    /** DELETE /outlets/{id}/spot-check-managers/{user_id} */
    removeManager(outletId: number, userId: number): Promise<void> {
      return call<void>(`/outlets/${outletId}/spot-check-managers/${userId}`, {
        method: 'DELETE',
      });
    },

    /** GET /spot-check-runs?state=&outlet_id=&outcome= */
    runs(query: SpotCheckRunsQuery): Promise<Page<SpotCheckRun>> {
      return call<Page<SpotCheckRun>>('/spot-check-runs', {
        query: {
          state: query.state,
          outlet_id: query.outletId,
          outcome: query.outcome,
          verdict: query.verdict,
          today: query.today,
          page: query.page,
          page_size: query.pageSize,
        },
      });
    },

    /** GET /spot-check-runs/{id} */
    run(id: number): Promise<SpotCheckRun> {
      return call<SpotCheckRun>(`/spot-check-runs/${id}`);
    },

    /** POST /spot-check-runs/{id}/photos — 409 `window_closed` after the close. */
    submitPhoto(
      id: number,
      request: SubmitSpotCheckPhotoRequest,
    ): Promise<SpotCheckRun> {
      return call<SpotCheckRun>(`/spot-check-runs/${id}/photos`, {
        method: 'POST',
        body: request,
      });
    },

    /** PATCH /spot-check-results/{id} — 400 `override_note_required` without a note. */
    overrideResult(
      id: number,
      request: OverrideSpotCheckResultRequest,
    ): Promise<SpotCheckResult> {
      return call<SpotCheckResult>(`/spot-check-results/${id}`, {
        method: 'PATCH',
        body: request,
      });
    },
  },
} as const;
