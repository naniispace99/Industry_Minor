-- PayPing Initial Schema Migration
-- Defines all core tables, constraints, indexes, and payment recalculation triggers.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. profiles (extends auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT NOT NULL,
  avatar_url TEXT,
  onboarding_completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. workspaces
CREATE TABLE public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  business_email TEXT,
  country TEXT NOT NULL DEFAULT 'IN',
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency IN ('INR', 'USD', 'EUR', 'GBP')),
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  business_type TEXT CHECK (
    business_type IN ('freelance_development', 'marketing_agency', 'design_agency', 'consulting', 'other')
    OR business_type IS NULL
  ),
  invoice_tracking_method TEXT CHECK (
    invoice_tracking_method IN ('spreadsheet', 'accounting_software', 'manually', 'other')
    OR invoice_tracking_method IS NULL
  ),
  payment_instructions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_workspaces_updated_at
  BEFORE UPDATE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. workspace_members
CREATE TABLE public.workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, user_id)
);

CREATE INDEX idx_workspace_members_user_id ON public.workspace_members(user_id);
CREATE INDEX idx_workspace_members_workspace_id ON public.workspace_members(workspace_id);

-- 4. clients
CREATE TABLE public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  company_name TEXT,
  email TEXT NOT NULL,
  phone TEXT,
  country TEXT,
  billing_address TEXT,
  notes TEXT,
  reminders_paused BOOLEAN NOT NULL DEFAULT FALSE,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, id)
);

CREATE INDEX idx_clients_workspace_id ON public.clients(workspace_id);
CREATE INDEX idx_clients_workspace_archived ON public.clients(workspace_id, archived_at);

CREATE TRIGGER set_clients_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. invoices (all money stored in integer minor units)
CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
  invoice_number TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  issue_date DATE NOT NULL,
  due_date DATE NOT NULL,
  currency TEXT NOT NULL CHECK (currency IN ('INR', 'USD', 'EUR', 'GBP')),
  subtotal_minor BIGINT NOT NULL CHECK (subtotal_minor >= 0),
  tax_minor BIGINT NOT NULL DEFAULT 0 CHECK (tax_minor >= 0),
  total_minor BIGINT NOT NULL CHECK (total_minor > 0 AND total_minor = subtotal_minor + tax_minor),
  amount_paid_minor BIGINT NOT NULL DEFAULT 0 CHECK (amount_paid_minor >= 0),
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('draft', 'unpaid', 'partially_paid', 'paid', 'overdue', 'cancelled')),
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_invoices_due_after_issue CHECK (due_date >= issue_date),
  CONSTRAINT uq_invoices_workspace_number UNIQUE (workspace_id, invoice_number),
  CONSTRAINT uq_invoices_workspace_id_pair UNIQUE (workspace_id, id),
  CONSTRAINT fk_invoices_workspace_client FOREIGN KEY (workspace_id, client_id)
    REFERENCES public.clients(workspace_id, id) ON DELETE RESTRICT
);

CREATE INDEX idx_invoices_workspace_status ON public.invoices(workspace_id, status);
CREATE INDEX idx_invoices_workspace_due_date ON public.invoices(workspace_id, due_date);
CREATE INDEX idx_invoices_client_id ON public.invoices(client_id);

CREATE TRIGGER set_invoices_updated_at
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. payments
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL CHECK (currency IN ('INR', 'USD', 'EUR', 'GBP')),
  payment_date DATE NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('bank_transfer', 'upi', 'cash', 'card', 'other')),
  transaction_reference TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_payments_workspace_invoice FOREIGN KEY (workspace_id, invoice_id)
    REFERENCES public.invoices(workspace_id, id) ON DELETE RESTRICT
);

CREATE INDEX idx_payments_workspace_date ON public.payments(workspace_id, payment_date DESC);
CREATE INDEX idx_payments_invoice_id ON public.payments(invoice_id);
CREATE UNIQUE INDEX uq_payments_tx_ref_per_invoice
  ON public.payments(workspace_id, invoice_id, lower(trim(transaction_reference)))
  WHERE transaction_reference IS NOT NULL AND length(trim(transaction_reference)) > 0;

-- Validate payment currency & overpayment, and atomically recalculate invoice totals/status
CREATE OR REPLACE FUNCTION public.validate_payment_before_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_invoice RECORD;
  v_existing_paid BIGINT;
BEGIN
  SELECT id, currency, total_minor, status, archived_at
  INTO v_invoice
  FROM public.invoices
  WHERE id = NEW.invoice_id AND workspace_id = NEW.workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found in workspace';
  END IF;

  IF v_invoice.status = 'cancelled' THEN
    RAISE EXCEPTION 'Cannot record a payment on a cancelled invoice';
  END IF;

  IF v_invoice.currency <> NEW.currency THEN
    RAISE EXCEPTION 'Payment currency (%) does not match invoice currency (%)', NEW.currency, v_invoice.currency;
  END IF;

  SELECT COALESCE(SUM(amount_minor), 0) INTO v_existing_paid
  FROM public.payments
  WHERE invoice_id = NEW.invoice_id
    AND (TG_OP = 'INSERT' OR id <> NEW.id);

  IF v_existing_paid + NEW.amount_minor > v_invoice.total_minor THEN
    RAISE EXCEPTION 'Payment exceeds remaining invoice balance';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_payments_validate
  BEFORE INSERT OR UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.validate_payment_before_insert();

CREATE OR REPLACE FUNCTION public.recalculate_invoice_payment_state()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_invoice_id UUID;
  v_workspace_id UUID;
  v_total_paid BIGINT;
  v_invoice RECORD;
  v_tz TEXT;
  v_local_today DATE;
  v_next_status TEXT;
BEGIN
  v_invoice_id := COALESCE(NEW.invoice_id, OLD.invoice_id);
  v_workspace_id := COALESCE(NEW.workspace_id, OLD.workspace_id);

  SELECT COALESCE(SUM(amount_minor), 0)
  INTO v_total_paid
  FROM public.payments
  WHERE invoice_id = v_invoice_id AND workspace_id = v_workspace_id;

  SELECT id, total_minor, due_date, status
  INTO v_invoice
  FROM public.invoices
  WHERE id = v_invoice_id AND workspace_id = v_workspace_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(timezone, 'UTC') INTO v_tz
  FROM public.workspaces
  WHERE id = v_workspace_id;

  v_local_today := (NOW() AT TIME ZONE v_tz)::DATE;

  IF v_invoice.status IN ('cancelled', 'draft') THEN
    v_next_status := v_invoice.status;
  ELSIF v_total_paid >= v_invoice.total_minor THEN
    v_next_status := 'paid';
  ELSIF v_invoice.due_date < v_local_today THEN
    v_next_status := 'overdue';
  ELSIF v_total_paid > 0 THEN
    v_next_status := 'partially_paid';
  ELSE
    v_next_status := 'unpaid';
  END IF;

  UPDATE public.invoices
  SET amount_paid_minor = v_total_paid,
      status = v_next_status
  WHERE id = v_invoice_id AND workspace_id = v_workspace_id;

  -- Fulfill any pending payment promises if invoice is now paid
  IF v_next_status = 'paid' THEN
    UPDATE public.payment_promises
    SET status = 'fulfilled'
    WHERE invoice_id = v_invoice_id
      AND workspace_id = v_workspace_id
      AND status = 'pending';
  END IF;

  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_payments_recalculate_invoice
  AFTER INSERT OR UPDATE OR DELETE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.recalculate_invoice_payment_state();

-- 7. payment_promises
CREATE TABLE public.payment_promises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  promised_amount_minor BIGINT NOT NULL CHECK (promised_amount_minor > 0),
  promised_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'fulfilled', 'missed', 'cancelled')),
  client_response TEXT,
  internal_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_promises_workspace_invoice FOREIGN KEY (workspace_id, invoice_id)
    REFERENCES public.invoices(workspace_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_payment_promises_workspace_status ON public.payment_promises(workspace_id, status, promised_date);
CREATE INDEX idx_payment_promises_invoice_id ON public.payment_promises(invoice_id);

CREATE TRIGGER set_payment_promises_updated_at
  BEFORE UPDATE ON public.payment_promises
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. reminder_settings
CREATE TABLE public.reminder_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_schedule JSONB NOT NULL DEFAULT '[
    {"key":"before_due_3","offset_days":-3,"label":"3 days before due date","enabled":true},
    {"key":"on_due_0","offset_days":0,"label":"On due date","enabled":true},
    {"key":"after_due_3","offset_days":3,"label":"3 days after due date","enabled":true},
    {"key":"after_due_7","offset_days":7,"label":"7 days after due date","enabled":true},
    {"key":"after_due_14","offset_days":14,"label":"14 days after due date","enabled":true}
  ]'::jsonb,
  email_template JSONB NOT NULL DEFAULT '{
    "subject":"Payment reminder: Invoice {{invoice_number}} ({{outstanding_amount}})",
    "greeting":"Hi {{client_name}},",
    "body":"I hope you are doing well. This is a friendly reminder regarding invoice {{invoice_number}} for {{outstanding_amount}}, which is due on {{due_date}}.\n\nIf you have already processed this payment, please ignore this note. Otherwise, we would appreciate it if you could share an update or let us know when payment can be expected.",
    "closing":"Thank you for your business,\n{{workspace_name}}"
  }'::jsonb,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_reminder_settings_updated_at
  BEFORE UPDATE ON public.reminder_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. reminder_jobs
CREATE TABLE public.reminder_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  reminder_type TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  sent_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'processing', 'sent', 'failed', 'skipped', 'cancelled')),
  idempotency_key TEXT NOT NULL UNIQUE,
  provider_message_id TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_reminder_jobs_workspace_invoice FOREIGN KEY (workspace_id, invoice_id)
    REFERENCES public.invoices(workspace_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_reminder_jobs_due ON public.reminder_jobs(status, scheduled_at);
CREATE INDEX idx_reminder_jobs_workspace_invoice ON public.reminder_jobs(workspace_id, invoice_id);
CREATE INDEX idx_reminder_jobs_provider_msg ON public.reminder_jobs(provider_message_id)
  WHERE provider_message_id IS NOT NULL;

CREATE TRIGGER set_reminder_jobs_updated_at
  BEFORE UPDATE ON public.reminder_jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10. communication_events
CREATE TABLE public.communication_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'email_scheduled',
      'email_sent',
      'email_failed',
      'email_delivered',
      'email_bounced',
      'email_opened',
      'manual_reminder',
      'payment_promise',
      'promise_missed',
      'promise_fulfilled',
      'payment_recorded',
      'internal_note'
    )
  ),
  description TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_comm_events_workspace_client FOREIGN KEY (workspace_id, client_id)
    REFERENCES public.clients(workspace_id, id) ON DELETE CASCADE
);

CREATE INDEX idx_comm_events_workspace_created ON public.communication_events(workspace_id, created_at DESC);
CREATE INDEX idx_comm_events_invoice_created ON public.communication_events(invoice_id, created_at DESC);
CREATE INDEX idx_comm_events_client_created ON public.communication_events(client_id, created_at DESC);

-- 11. subscriptions
CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'starter', 'agency')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'trialing', 'past_due', 'cancelled', 'incomplete')),
  billing_provider TEXT CHECK (billing_provider IN ('stripe', 'razorpay') OR billing_provider IS NULL),
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
