export type UserRole = 'USER' | 'ADMIN';
export type AccountType = 'PERSONAL' | 'ORGANIZATION';

export type AttendanceStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'HALF_DAY'
  | 'PAID_LEAVE'
  | 'UNPAID_LEAVE'
  | 'HOLIDAY'
  | 'WEEKLY_OFF'
  | 'SITE_VISIT'
  | 'WORK_FROM_HOME';

export type EntryType = 'AUTOMATIC' | 'MANUAL';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type CorrectionStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';

export type LeaveType =
  | 'CASUAL'
  | 'SICK'
  | 'PAID'
  | 'UNPAID'
  | 'EMERGENCY'
  | 'HALF_DAY'
  | 'SHORT_LEAVE'
  | 'EARLY_LEAVE';

export type HolidayType =
  | 'NATIONAL'
  | 'PUBLIC'
  | 'FESTIVAL'
  | 'COMPANY'
  | 'PERSONAL';

export type SiteVisitStatus =
  | 'PLANNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type TravelMode =
  | 'TWO_WHEELER'
  | 'FOUR_WHEELER'
  | 'PUBLIC_TRANSPORT'
  | 'TRAIN'
  | 'BUS'
  | 'FLIGHT'
  | 'OTHER';

export type ExpenseCategory =
  | 'FUEL'
  | 'FOOD'
  | 'ACCOMMODATION'
  | 'TRANSPORTATION'
  | 'PARKING'
  | 'TOLL'
  | 'OTHER';

export type PaymentMethod =
  | 'CASH'
  | 'UPI'
  | 'CARD'
  | 'BANK_TRANSFER'
  | 'CORPORATE_CARD'
  | 'OTHER';

export interface GeofenceConfig {
  enabled: boolean;
  latitude: number | null;
  longitude: number | null;
  radius_meters: number;
  auto_punch: boolean;
  exit_grace_minutes: number;
}

export interface PersonalPolicyConfig {
  office_start_time?: string;
  office_close_time?: string;
  required_daily_hours?: number;
  grace_period_minutes?: number;
  weekly_off_days?: number[];
  /** "CALENDAR" = 1st–last of month (default). "CUSTOM" = cycleStartDay to (cycleStartDay-1). */
  cycle_type?: "CALENDAR" | "CUSTOM";
  /** Day of month (1-28) where the custom attendance cycle begins. Only used when cycle_type="CUSTOM". */
  cycle_start_day?: number;
  /** Optional smart geofence configuration for web auto-punch / prompt. */
  geofence?: GeofenceConfig;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  employee_id: string | null;
  role: UserRole;
  account_type: AccountType;
  is_active: boolean;
  department: string | null;
  designation: string | null;
  phone: string | null;
  avatar_url: string | null;
  personal_policy?: PersonalPolicyConfig | null;
  notification_preferences: {
    in_app: boolean;
    email: boolean;
  };
  created_at: string;
  updated_at: string;
}

export interface OrganizationSettings {
  id: string;
  organization_name: string;
  organization_logo_url: string | null;
  default_timezone: string;
  weekly_off_days: number[];
  email_notifications_enabled: boolean;
  allow_user_personal_holidays: boolean;
  allow_user_attendance_edit: boolean;
  site_visit_counts_as: 'PRESENT' | 'SITE_VISIT';
  created_at: string;
  updated_at: string;
}

export interface AttendancePolicy {
  id: string;
  name: string;
  is_active: boolean;
  office_start_time: string; // HH:mm:ss
  office_close_time: string; // HH:mm:ss
  required_daily_hours: number;
  grace_period_minutes: number;
  min_full_day_hours: number;
  min_half_day_hours: number;
  early_departure_threshold_minutes: number;
  overtime_enabled: boolean;
  present_unit: number;
  half_day_unit: number;
  paid_leave_unit: number;
  unpaid_leave_unit: number;
  wfh_counts_as_present: boolean;
  site_visit_counts_as_present: boolean;
  created_at: string;
  updated_at: string;
}

export interface AttendanceSession {
  id: string;
  attendance_record_id: string;
  user_id: string;
  session_date: string;
  check_in_at: string;
  check_out_at: string | null;
  duration_minutes: number;
  location_text: string | null;
  remarks: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceRecord {
  id: string;
  user_id: string;
  attendance_date: string; // YYYY-MM-DD in IST
  status: AttendanceStatus;
  check_in_at: string | null;
  check_out_at: string | null;
  total_working_minutes: number;
  break_minutes: number;
  late_arrival_minutes: number;
  early_departure_minutes: number;
  is_late: boolean;
  is_early_departure: boolean;
  entry_type: EntryType;
  location_text: string | null;
  remarks: string | null;
  correction_reason: string | null;
  correction_status: CorrectionStatus;
  corrected_by: string | null;
  created_at: string;
  updated_at: string;
  sessions?: AttendanceSession[];
  profile?: Pick<Profile, 'id' | 'full_name' | 'email' | 'employee_id' | 'department'>;
}

export interface LeaveApplication {
  id: string;
  user_id: string;
  leave_type: LeaveType;
  from_date: string;
  to_date: string;
  duration_type: 'FULL_DAY' | 'HALF_DAY' | 'SHORT_LEAVE' | 'HOURLY';
  total_days: number;
  reason: string;
  attachment_path: string | null;
  applied_at: string;
  status: ApprovalStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_remarks: string | null;
  created_at: string;
  updated_at: string;
  profile?: Pick<Profile, 'id' | 'full_name' | 'email' | 'employee_id' | 'department'>;
}

export interface HolidayRecord {
  id: string;
  holiday_name: string;
  holiday_date: string;
  holiday_type: HolidayType;
  description: string | null;
  is_org_wide: boolean;
  applicable_user_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SiteVisit {
  id: string;
  user_id: string;
  attendance_record_id: string | null;
  visit_date: string;
  client_name: string;
  company_name: string;
  site_location: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  contact_person: string | null;
  contact_number: string | null;
  visit_purpose: string;
  check_in_at: string | null;
  check_out_at: string | null;
  visit_duration_minutes: number;
  visit_status: SiteVisitStatus;
  remarks: string | null;
  attachment_paths: string[];
  created_at: string;
  updated_at: string;
  profile?: Pick<Profile, 'id' | 'full_name' | 'email' | 'employee_id'>;
}

export interface TravelRecord {
  id: string;
  user_id: string;
  site_visit_id: string | null;
  travel_date: string;
  starting_location: string;
  starting_lat: number | null;
  starting_lng: number | null;
  destination: string;
  destination_lat: number | null;
  destination_lng: number | null;
  travel_purpose: string;
  travel_mode: TravelMode;
  departure_time: string | null;
  arrival_time: string | null;
  distance_km: number;
  distance_source: 'MANUAL' | 'GOOGLE_MAPS';
  client_company_name: string | null;
  remarks: string | null;
  created_at: string;
  updated_at: string;
  site_visit?: Pick<SiteVisit, 'id' | 'client_name' | 'company_name' | 'site_location'> | null;
  profile?: Pick<Profile, 'id' | 'full_name' | 'email' | 'employee_id'>;
}

export interface ExpenseRecord {
  id: string;
  user_id: string;
  travel_record_id: string | null;
  expense_date: string;
  category: ExpenseCategory;
  amount: number;
  description: string;
  receipt_path: string | null;
  payment_method: PaymentMethod;
  approval_status: ApprovalStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_remarks: string | null;
  created_at: string;
  updated_at: string;
  travel_record?: Pick<TravelRecord, 'id' | 'starting_location' | 'destination' | 'travel_date'> | null;
  profile?: Pick<Profile, 'id' | 'full_name' | 'email' | 'employee_id' | 'department'>;
}

export interface PortalNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  category: string;
  is_read: boolean;
  action_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
}

export interface MonthlyCalculationSummary {
  year: number;
  month: number; // 1-12
  monthLabel: string;
  totalCalendarDays: number;
  totalScheduledWorkingDays: number;
  presentDays: number;
  wfhDays: number;
  siteVisitDays: number;
  halfDays: number;
  paidLeaves: number;
  unpaidLeaves: number;
  holidays: number;
  weeklyOffs: number;
  absentDays: number;
  lateArrivalCount: number;
  earlyLeaveCount: number;
  totalWorkingMinutes: number;
  totalWorkingHours: number;
  totalOvertimeMinutes: number;
  totalOvertimeHours: number;
  totalSiteVisits: number;
  totalTravelDays: number;
  totalTravelDistanceKm: number;
  totalExpensesAmount: number;
  approvedExpensesAmount: number;
  presentUnits: number;
  paidLeaveUnits: number;
  unpaidLeaveUnits: number;
  attendancePercentage: number;
  physicalPresencePercentage: number;
  formulaBreakdown: {
    presentUnitWeight: number;
    halfDayUnitWeight: number;
    paidLeaveUnitWeight: number;
    unpaidLeaveUnitWeight: number;
    wfhCountsAsPresent: boolean;
    siteVisitCountsAsPresent: boolean;
    attendanceNumerator: number;
    physicalNumerator: number;
    denominator: number;
  };
}
