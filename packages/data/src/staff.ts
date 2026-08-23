import { getAccessToken } from "./auth-token";

const GRAPHQL_URL: string =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:3000/graphql";

// ─── Transporte ──────────────────────────────────────────────────────────────

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

const request = async <T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> => {
  const token = getAccessToken();
  if (!token) throw new Error("Sin sesión");

  const response = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = (await response.json()) as GraphQLResponse<T>;
  if (json.errors?.length) throw new Error(json.errors[0].message);
  if (!json.data) throw new Error("El servidor no devolvió una respuesta.");
  return json.data;
};

const clean = <T extends object>(input: T): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(input).filter(
      ([, value]) => value !== undefined && value !== "" && value !== null,
    ),
  );

// ─── Tipos ───────────────────────────────────────────────────────────────────

export type StaffStatus = "ACTIVE" | "ON_LEAVE" | "SUSPENDED" | "TERMINATED";
export type StaffContractType =
  | "PERMANENT"
  | "FIXED_TERM"
  | "TEMPORARY"
  | "PART_TIME"
  | "SERVICES";
export type StaffContractStatus = "ACTIVE" | "EXPIRED" | "TERMINATED";
export type StaffCompensationType =
  | "BASE_SALARY"
  | "ALLOWANCE"
  | "BONUS"
  | "OVERTIME_RATE"
  | "OTHER";
export type StaffAttendanceStatus =
  | "PRESENT"
  | "LATE"
  | "ABSENT"
  | "EXCUSED"
  | "HOLIDAY";
export type StaffLeaveStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";
export type StaffDocumentType =
  | "IDENTITY"
  | "CONTRACT"
  | "CERTIFICATE"
  | "MEDICAL"
  | "OTHER";
export type StaffOrder = "NAME" | "RECENT" | "TENURE" | "SALARY";

export interface StaffRow {
  uuid: string;
  fullName: string;
  employeeCode: string | null;
  status: StaffStatus;
  positionName: string | null;
  departmentName: string | null;
  branchNames: string | null;
  phone: string | null;
  email: string | null;
  hireDate: string | null;
  terminationDate: string | null;
  tenureMonths: number | null;
  hasAccess: boolean;
  contractType: StaffContractType | null;
  contractEndDate: string | null;
  contractDaysLeft: number | null;
  baseSalary: number | null;
  commissionPlanName: string | null;
  isClockedIn: boolean;
  clockedInSince: string | null;
  isOnLeaveToday: boolean;
  leaveTypeToday: string | null;
  pendingLeaveCount: number;
  expiringDocumentCount: number;
  workedMinutes: number;
  overtimeMinutes: number;
  lateCount: number;
  absentCount: number;
}

export interface StaffDirectory {
  data: StaffRow[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  activeCount: number;
  onLeaveCount: number;
  clockedInCount: number;
  monthlyPayroll: number;
  pendingLeaveCount: number;
  expiringDocumentCount: number;
  withoutContractCount: number;
}

export interface StaffContract {
  uuid: string;
  contractType: StaffContractType;
  startDate: string;
  endDate: string | null;
  salary: number | null;
  currencyCode: string | null;
  workingHours: number | null;
  status: StaffContractStatus;
  daysLeft: number | null;
  isCurrent: boolean;
}

export interface StaffCompensation {
  uuid: string;
  compensationType: StaffCompensationType;
  amount: number;
  currencyCode: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  isCurrent: boolean;
}

export interface StaffScheduleDay {
  dayOfWeek: number;
  startTime: string | null;
  endTime: string | null;
  breakStartTime: string | null;
  breakEndTime: string | null;
  isDayOff: boolean;
  plannedMinutes: number;
}

export interface StaffAttendance {
  uuid: string;
  employeeUuid: string;
  employeeName: string;
  checkIn: string;
  checkOut: string | null;
  workedMinutes: number;
  overtimeMinutes: number;
  plannedMinutes: number;
  status: StaffAttendanceStatus;
  branchName: string | null;
  notes: string | null;
  isOpen: boolean;
}

export interface StaffAttendanceView {
  data: StaffAttendance[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  workedMinutes: number;
  overtimeMinutes: number;
  lateCount: number;
  openCount: number;
}

export interface StaffLeave {
  uuid: string;
  employeeUuid: string;
  employeeName: string;
  leaveTypeName: string;
  isPaid: boolean;
  startDate: string;
  endDate: string;
  dayCount: number;
  status: StaffLeaveStatus;
  reason: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  isActiveToday: boolean;
  /** Quién más está de permiso autorizado en esos mismos días. */
  overlappingNames: string[];
  allowedActions: string[];
}

export interface StaffLeavesView {
  data: StaffLeave[];
  total: number;
  currentPage: number | null;
  lastPage: number | null;
  pendingCount: number;
  paidDayCount: number;
  unpaidDayCount: number;
}

export interface StaffDocument {
  uuid: string;
  documentType: StaffDocumentType;
  name: string;
  fileUrl: string;
  expiresAt: string | null;
  daysToExpiry: number | null;
  createdAt: string;
}

export interface StaffStatusChange {
  oldStatus: StaffStatus | null;
  newStatus: StaffStatus;
  reason: string | null;
  changedByName: string | null;
  changedAt: string;
}

export interface StaffPositionHistory {
  positionName: string;
  departmentName: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
}

export interface StaffProfile {
  summary: StaffRow;
  identityDocument: string | null;
  birthDate: string | null;
  address: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  contracts: StaffContract[];
  compensation: StaffCompensation[];
  schedule: StaffScheduleDay[];
  documents: StaffDocument[];
  statusHistory: StaffStatusChange[];
  positionHistory: StaffPositionHistory[];
  recentLeaves: StaffLeave[];
  recentAttendance: StaffAttendance[];
  salesTotal: number;
  salesCount: number;
  commissionOwed: number;
  weeklyPlannedMinutes: number;
}

export interface StaffDepartment {
  uuid: string;
  name: string;
  description: string | null;
  isActive: boolean;
  positionCount: number;
  employeeCount: number;
}

export interface StaffPosition {
  uuid: string;
  name: string;
  description: string | null;
  departmentName: string | null;
  departmentUuid: string | null;
  isActive: boolean;
  employeeCount: number;
  averageSalary: number | null;
}

export interface StaffLeaveType {
  uuid: string;
  name: string;
  description: string | null;
  isPaid: boolean;
  requiresApproval: boolean;
  isActive: boolean;
  usageCount: number;
  dayCount: number;
}

export interface StaffResult {
  status: string;
  uuid: string | null;
  message: string | null;
}

const RESULT = `status uuid message`;

const STAFF_ROW = `uuid fullName employeeCode status positionName departmentName
  branchNames phone email hireDate terminationDate tenureMonths hasAccess
  contractType contractEndDate contractDaysLeft baseSalary commissionPlanName
  isClockedIn clockedInSince isOnLeaveToday leaveTypeToday pendingLeaveCount
  expiringDocumentCount workedMinutes overtimeMinutes lateCount absentCount`;

const LEAVE = `uuid employeeUuid employeeName leaveTypeName isPaid startDate
  endDate dayCount status reason approvedByName approvedAt isActiveToday
  overlappingNames allowedActions`;

const ATTENDANCE = `uuid employeeUuid employeeName checkIn checkOut
  workedMinutes overtimeMinutes plannedMinutes status branchName notes isOpen`;

// ─── Lectura ─────────────────────────────────────────────────────────────────

export interface StaffFilters {
  storeUuid: string;
  search?: string;
  statuses?: StaffStatus[];
  branchUuid?: string;
  positionUuid?: string;
  departmentUuid?: string;
  from?: string;
  to?: string;
  clockedInOnly?: boolean;
  onLeaveTodayOnly?: boolean;
  withoutContractOnly?: boolean;
  contractExpiringOnly?: boolean;
  expiringDocumentsOnly?: boolean;
  withAccessOnly?: boolean;
  withoutCommissionPlanOnly?: boolean;
  order?: StaffOrder;
  page?: number;
  take?: number;
}

export const fetchStaffDirectory = (
  filters: StaffFilters,
): Promise<StaffDirectory> =>
  request<{ employeeDirectory: StaffDirectory }>(
    `query EmployeeDirectory(
      $storeUuid: String, $search: String, $statuses: [EmployeeStatus!],
      $branchUuid: String, $positionUuid: String, $departmentUuid: String,
      $from: String, $to: String, $clockedInOnly: Boolean,
      $onLeaveTodayOnly: Boolean, $withoutContractOnly: Boolean,
      $contractExpiringOnly: Boolean, $expiringDocumentsOnly: Boolean,
      $withAccessOnly: Boolean, $withoutCommissionPlanOnly: Boolean,
      $order: EmployeeOrder, $page: Int!, $take: Int!
    ) {
      employeeDirectory(
        storeUuid: $storeUuid, search: $search, statuses: $statuses,
        branchUuid: $branchUuid, positionUuid: $positionUuid,
        departmentUuid: $departmentUuid, from: $from, to: $to,
        clockedInOnly: $clockedInOnly, onLeaveTodayOnly: $onLeaveTodayOnly,
        withoutContractOnly: $withoutContractOnly,
        contractExpiringOnly: $contractExpiringOnly,
        expiringDocumentsOnly: $expiringDocumentsOnly,
        withAccessOnly: $withAccessOnly,
        withoutCommissionPlanOnly: $withoutCommissionPlanOnly,
        order: $order, page: $page, take: $take
      ) {
        total currentPage lastPage activeCount onLeaveCount clockedInCount
        monthlyPayroll pendingLeaveCount expiringDocumentCount
        withoutContractCount
        data { ${STAFF_ROW} }
      }
    }`,
    { page: 1, take: 25, ...clean(filters) },
  ).then((d) => d.employeeDirectory);

export const fetchStaffProfile = (variables: {
  storeUuid: string;
  employeeUuid: string;
  from?: string;
  to?: string;
}): Promise<StaffProfile> =>
  request<{ employeeProfile: StaffProfile }>(
    `query EmployeeProfile(
      $storeUuid: String, $employeeUuid: String!, $from: String, $to: String
    ) {
      employeeProfile(
        storeUuid: $storeUuid, employeeUuid: $employeeUuid, from: $from, to: $to
      ) {
        summary { ${STAFF_ROW} }
        identityDocument birthDate address
        emergencyContactName emergencyContactPhone
        salesTotal salesCount commissionOwed weeklyPlannedMinutes
        contracts {
          uuid contractType startDate endDate salary currencyCode workingHours
          status daysLeft isCurrent
        }
        compensation {
          uuid compensationType amount currencyCode effectiveFrom effectiveTo
          isCurrent
        }
        schedule {
          dayOfWeek startTime endTime breakStartTime breakEndTime isDayOff
          plannedMinutes
        }
        documents {
          uuid documentType name fileUrl expiresAt daysToExpiry createdAt
        }
        statusHistory { oldStatus newStatus reason changedByName changedAt }
        positionHistory {
          positionName departmentName startDate endDate isCurrent
        }
        recentLeaves { ${LEAVE} }
        recentAttendance { ${ATTENDANCE} }
      }
    }`,
    clean(variables),
  ).then((d) => d.employeeProfile);

export const fetchStaffAttendance = (filters: {
  storeUuid: string;
  employeeUuid?: string;
  branchUuid?: string;
  statuses?: StaffAttendanceStatus[];
  from?: string;
  to?: string;
  openOnly?: boolean;
  overtimeOnly?: boolean;
  page?: number;
  take?: number;
}): Promise<StaffAttendanceView> =>
  request<{ attendanceView: StaffAttendanceView }>(
    `query AttendanceView(
      $storeUuid: String, $employeeUuid: String, $branchUuid: String,
      $statuses: [AttendanceStatus!], $from: String, $to: String,
      $openOnly: Boolean, $overtimeOnly: Boolean, $page: Int!, $take: Int!
    ) {
      attendanceView(
        storeUuid: $storeUuid, employeeUuid: $employeeUuid,
        branchUuid: $branchUuid, statuses: $statuses, from: $from, to: $to,
        openOnly: $openOnly, overtimeOnly: $overtimeOnly, page: $page,
        take: $take
      ) {
        total currentPage lastPage workedMinutes overtimeMinutes lateCount
        openCount
        data { ${ATTENDANCE} }
      }
    }`,
    { page: 1, take: 30, ...clean(filters) },
  ).then((d) => d.attendanceView);

export const fetchStaffLeaves = (filters: {
  storeUuid: string;
  employeeUuid?: string;
  leaveTypeUuid?: string;
  statuses?: StaffLeaveStatus[];
  from?: string;
  to?: string;
  activeTodayOnly?: boolean;
  unpaidOnly?: boolean;
  page?: number;
  take?: number;
}): Promise<StaffLeavesView> =>
  request<{ leavesView: StaffLeavesView }>(
    `query LeavesView(
      $storeUuid: String, $employeeUuid: String, $leaveTypeUuid: String,
      $statuses: [LeaveStatus!], $from: String, $to: String,
      $activeTodayOnly: Boolean, $unpaidOnly: Boolean, $page: Int!, $take: Int!
    ) {
      leavesView(
        storeUuid: $storeUuid, employeeUuid: $employeeUuid,
        leaveTypeUuid: $leaveTypeUuid, statuses: $statuses, from: $from,
        to: $to, activeTodayOnly: $activeTodayOnly, unpaidOnly: $unpaidOnly,
        page: $page, take: $take
      ) {
        total currentPage lastPage pendingCount paidDayCount unpaidDayCount
        data { ${LEAVE} }
      }
    }`,
    { page: 1, take: 30, ...clean(filters) },
  ).then((d) => d.leavesView);

export const fetchDepartments = (
  storeUuid: string,
): Promise<StaffDepartment[]> =>
  request<{ departmentsView: StaffDepartment[] }>(
    `query DepartmentsView($storeUuid: String) {
      departmentsView(storeUuid: $storeUuid) {
        uuid name description isActive positionCount employeeCount
      }
    }`,
    { storeUuid },
  ).then((d) => d.departmentsView);

export const fetchPositions = (storeUuid: string): Promise<StaffPosition[]> =>
  request<{ positionsView: StaffPosition[] }>(
    `query PositionsView($storeUuid: String) {
      positionsView(storeUuid: $storeUuid) {
        uuid name description departmentName departmentUuid isActive
        employeeCount averageSalary
      }
    }`,
    { storeUuid },
  ).then((d) => d.positionsView);

export const fetchLeaveTypes = (storeUuid: string): Promise<StaffLeaveType[]> =>
  request<{ leaveTypesView: StaffLeaveType[] }>(
    `query LeaveTypesView($storeUuid: String) {
      leaveTypesView(storeUuid: $storeUuid) {
        uuid name description isPaid requiresApproval isActive usageCount
        dayCount
      }
    }`,
    { storeUuid },
  ).then((d) => d.leaveTypesView);

// ─── Escritura ───────────────────────────────────────────────────────────────

export interface StaffInput {
  storeUuid: string;
  uuid?: string;
  firstname: string;
  lastname: string;
  employeeCode?: string;
  identityDocument?: string;
  email?: string;
  phone?: string;
  birthDate?: string;
  hireDate?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  branchUuids?: string[];
  positionUuid?: string;
}

export const saveStaff = (input: StaffInput): Promise<StaffResult> =>
  request<{ saveEmployee: StaffResult }>(
    `mutation SaveEmployee($input: EmployeeInput!) {
      saveEmployee(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.saveEmployee);

export const setStaffStatus = (input: {
  storeUuid: string;
  employeeUuid: string;
  status: StaffStatus;
  reason: string;
  effectiveDate?: string;
}): Promise<StaffResult> =>
  request<{ setEmployeeStatus: StaffResult }>(
    `mutation SetEmployeeStatus($input: EmployeeStatusInput!) {
      setEmployeeStatus(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.setEmployeeStatus);

export const saveStaffContract = (input: {
  storeUuid: string;
  employeeUuid: string;
  uuid?: string;
  contractType: StaffContractType;
  startDate: string;
  endDate?: string;
  salary?: number;
  currencyCode?: string;
  workingHours?: number;
  status?: StaffContractStatus;
}): Promise<StaffResult> =>
  request<{ saveEmployeeContract: StaffResult }>(
    `mutation SaveEmployeeContract($input: ContractInput!) {
      saveEmployeeContract(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.saveEmployeeContract);

export const saveStaffCompensation = (input: {
  storeUuid: string;
  employeeUuid: string;
  compensationType: StaffCompensationType;
  amount: number;
  currencyCode?: string;
  effectiveFrom: string;
}): Promise<StaffResult> =>
  request<{ saveEmployeeCompensation: StaffResult }>(
    `mutation SaveEmployeeCompensation($input: CompensationInput!) {
      saveEmployeeCompensation(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.saveEmployeeCompensation);

export const saveStaffSchedule = (input: {
  storeUuid: string;
  employeeUuid: string;
  days: Array<{
    dayOfWeek: number;
    startTime?: string;
    endTime?: string;
    breakStartTime?: string;
    breakEndTime?: string;
    isDayOff?: boolean;
  }>;
}): Promise<StaffResult> =>
  request<{ saveEmployeeSchedule: StaffResult }>(
    `mutation SaveEmployeeSchedule($input: ScheduleInput!) {
      saveEmployeeSchedule(input: $input) { ${RESULT} }
    }`,
    { input },
  ).then((d) => d.saveEmployeeSchedule);

export const staffCheckIn = (input: {
  storeUuid: string;
  employeeUuid: string;
  branchUuid?: string;
  notes?: string;
}): Promise<StaffResult> =>
  request<{ employeeCheckIn: StaffResult }>(
    `mutation EmployeeCheckIn($input: AttendanceInput!) {
      employeeCheckIn(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.employeeCheckIn);

export const staffCheckOut = (input: {
  storeUuid: string;
  employeeUuid: string;
  notes?: string;
}): Promise<StaffResult> =>
  request<{ employeeCheckOut: StaffResult }>(
    `mutation EmployeeCheckOut($input: AttendanceInput!) {
      employeeCheckOut(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.employeeCheckOut);

export const adjustStaffAttendance = (input: {
  storeUuid: string;
  uuid?: string;
  employeeUuid?: string;
  checkIn?: string;
  checkOut?: string;
  status?: StaffAttendanceStatus;
  notes?: string;
}): Promise<StaffResult> =>
  request<{ adjustAttendance: StaffResult }>(
    `mutation AdjustAttendance($input: AttendanceAdjustInput!) {
      adjustAttendance(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.adjustAttendance);

export const requestStaffLeave = (input: {
  storeUuid: string;
  employeeUuid: string;
  leaveTypeUuid: string;
  startDate: string;
  endDate: string;
  reason?: string;
}): Promise<StaffResult> =>
  request<{ requestEmployeeLeave: StaffResult }>(
    `mutation RequestEmployeeLeave($input: LeaveInput!) {
      requestEmployeeLeave(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.requestEmployeeLeave);

export const resolveStaffLeave = (variables: {
  storeUuid: string;
  uuid: string;
  approve: boolean;
  reason?: string;
}): Promise<StaffResult> =>
  request<{ resolveEmployeeLeave: StaffResult }>(
    `mutation ResolveEmployeeLeave(
      $storeUuid: String!, $uuid: String!, $approve: Boolean!, $reason: String
    ) {
      resolveEmployeeLeave(
        storeUuid: $storeUuid, uuid: $uuid, approve: $approve, reason: $reason
      ) { ${RESULT} }
    }`,
    clean(variables),
  ).then((d) => d.resolveEmployeeLeave);

export const cancelStaffLeave = (variables: {
  storeUuid: string;
  uuid: string;
  reason: string;
}): Promise<StaffResult> =>
  request<{ cancelEmployeeLeave: StaffResult }>(
    `mutation CancelEmployeeLeave(
      $storeUuid: String!, $uuid: String!, $reason: String!
    ) {
      cancelEmployeeLeave(storeUuid: $storeUuid, uuid: $uuid, reason: $reason) {
        ${RESULT}
      }
    }`,
    variables,
  ).then((d) => d.cancelEmployeeLeave);

export const saveLeaveType = (input: {
  storeUuid: string;
  uuid?: string;
  name: string;
  description?: string;
  isPaid?: boolean;
  requiresApproval?: boolean;
  isActive?: boolean;
}): Promise<StaffResult> =>
  request<{ saveLeaveType: StaffResult }>(
    `mutation SaveLeaveType($input: LeaveTypeInput!) {
      saveLeaveType(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.saveLeaveType);

export const saveStaffDocument = (input: {
  storeUuid: string;
  employeeUuid: string;
  documentType: StaffDocumentType;
  name: string;
  fileUrl: string;
  expiresAt?: string;
}): Promise<StaffResult> =>
  request<{ saveEmployeeDocument: StaffResult }>(
    `mutation SaveEmployeeDocument($input: EmployeeDocumentInput!) {
      saveEmployeeDocument(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.saveEmployeeDocument);

export const deleteStaffDocument = (variables: {
  storeUuid: string;
  uuid: string;
}): Promise<StaffResult> =>
  request<{ deleteEmployeeDocument: StaffResult }>(
    `mutation DeleteEmployeeDocument($storeUuid: String!, $uuid: String!) {
      deleteEmployeeDocument(storeUuid: $storeUuid, uuid: $uuid) { ${RESULT} }
    }`,
    variables,
  ).then((d) => d.deleteEmployeeDocument);

export const saveDepartment = (input: {
  storeUuid: string;
  uuid?: string;
  name: string;
  description?: string;
  isActive?: boolean;
}): Promise<StaffResult> =>
  request<{ saveDepartment: StaffResult }>(
    `mutation SaveDepartment($input: OrgUnitInput!) {
      saveDepartment(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.saveDepartment);

export const savePosition = (input: {
  storeUuid: string;
  uuid?: string;
  name: string;
  description?: string;
  departmentUuid?: string;
  isActive?: boolean;
}): Promise<StaffResult> =>
  request<{ savePosition: StaffResult }>(
    `mutation SavePosition($input: OrgUnitInput!) {
      savePosition(input: $input) { ${RESULT} }
    }`,
    { input: clean(input) },
  ).then((d) => d.savePosition);
