export type SupportedCurrency = "INR" | "USD" | "EUR" | "GBP";

export type WorkspaceRole = "owner" | "admin" | "member" | "viewer";

export type BusinessType =
  | "freelance_development"
  | "marketing_agency"
  | "design_agency"
  | "consulting"
  | "other";

export type InvoiceTrackingMethod =
  | "spreadsheet"
  | "accounting_software"
  | "manually"
  | "other";

export type InvoiceStatus =
  | "draft"
  | "unpaid"
  | "partially_paid"
  | "paid"
  | "overdue"
  | "cancelled";

export type PaymentMethod =
  | "bank_transfer"
  | "upi"
  | "cash"
  | "card"
  | "other";

export type PromiseStatus = "pending" | "fulfilled" | "missed" | "cancelled";

export type ReminderJobStatus =
  | "scheduled"
  | "processing"
  | "sent"
  | "failed"
  | "skipped"
  | "cancelled";

export type CommunicationEventType =
  | "email_scheduled"
  | "email_sent"
  | "email_failed"
  | "email_delivered"
  | "email_bounced"
  | "email_opened"
  | "manual_reminder"
  | "payment_promise"
  | "promise_missed"
  | "promise_fulfilled"
  | "payment_recorded"
  | "internal_note";

export type SubscriptionPlan = "free" | "starter" | "agency";

export interface Profile {
  id: string;
  full_name: string | null;
  email: string;
  avatar_url: string | null;
  onboarding_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  business_email: string | null;
  country: string;
  currency: SupportedCurrency;
  timezone: string;
  business_type: BusinessType | null;
  invoice_tracking_method: InvoiceTrackingMethod | null;
  payment_instructions: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  created_at: string;
}

export interface Client {
  id: string;
  workspace_id: string;
  name: string;
  company_name: string | null;
  email: string;
  phone: string | null;
  country: string | null;
  billing_address: string | null;
  notes: string | null;
  reminders_paused: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  workspace_id: string;
  client_id: string;
  invoice_number: string;
  title: string;
  description: string | null;
  issue_date: string;
  due_date: string;
  currency: SupportedCurrency;
  subtotal_minor: number;
  tax_minor: number;
  total_minor: number;
  amount_paid_minor: number;
  notes: string | null;
  status: InvoiceStatus;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  workspace_id: string;
  invoice_id: string;
  amount_minor: number;
  currency: SupportedCurrency;
  payment_date: string;
  payment_method: PaymentMethod;
  transaction_reference: string | null;
  notes: string | null;
  created_at: string;
}

export interface PaymentPromise {
  id: string;
  workspace_id: string;
  invoice_id: string;
  promised_amount_minor: number;
  promised_date: string;
  status: PromiseStatus;
  client_response: string | null;
  internal_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReminderScheduleStep {
  key: string;
  offset_days: number;
  label: string;
  enabled: boolean;
}

export interface ReminderEmailTemplate {
  subject: string;
  greeting: string;
  body: string;
  closing: string;
}

export interface ReminderSettings {
  id: string;
  workspace_id: string;
  enabled: boolean;
  reminder_schedule: ReminderScheduleStep[];
  email_template: ReminderEmailTemplate;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface ReminderJob {
  id: string;
  workspace_id: string;
  invoice_id: string;
  reminder_type: string;
  scheduled_at: string;
  sent_at: string | null;
  status: ReminderJobStatus;
  idempotency_key: string;
  provider_message_id: string | null;
  attempts: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface CommunicationEvent {
  id: string;
  workspace_id: string;
  client_id: string;
  invoice_id: string | null;
  event_type: CommunicationEventType;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Subscription {
  id: string;
  workspace_id: string;
  plan: SubscriptionPlan;
  status: "active" | "trialing" | "past_due" | "cancelled" | "incomplete";
  billing_provider: "stripe" | "razorpay" | null;
  provider_customer_id: string | null;
  provider_subscription_id: string | null;
  current_period_end: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceContext {
  userId: string;
  userEmail: string;
  profile: Profile;
  workspace: Workspace;
  role: WorkspaceRole;
  subscription: Subscription;
}
