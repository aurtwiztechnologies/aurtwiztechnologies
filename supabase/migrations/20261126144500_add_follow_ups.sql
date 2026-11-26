-- ==============================================================================
-- AURTWIZ BUSINESS OS — INCREMENTAL MIGRATION: FOLLOW-UP MANAGEMENT (STEP 8)
-- ==============================================================================
-- COMPANY: Aurtwiz Technologies
-- TABLE: public.follow_ups
-- SECURITY: Division-scoped & owner-isolated Row Level Security
-- ==============================================================================

-- 1. ENUM TYPES
DO $$ BEGIN
  CREATE TYPE follow_up_channel AS ENUM (
    'call',
    'email',
    'meeting',
    'whatsapp',
    'demo'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE follow_up_status AS ENUM (
    'pending',
    'completed',
    'cancelled',
    'rescheduled'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2. FOLLOW-UPS TABLE
CREATE TABLE IF NOT EXISTS public.follow_ups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  division_id UUID NOT NULL REFERENCES public.divisions(id) ON DELETE RESTRICT,
  lead_id UUID REFERENCES public.leads(id) ON DELETE CASCADE,
  deal_id UUID REFERENCES public.deals(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  channel follow_up_channel NOT NULL DEFAULT 'call',
  status follow_up_status NOT NULL DEFAULT 'pending',
  scheduled_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  notes TEXT,
  outcome TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_follow_up_target CHECK (
    lead_id IS NOT NULL OR deal_id IS NOT NULL OR client_id IS NOT NULL
  )
);

-- 3. INDEXES
CREATE INDEX IF NOT EXISTS idx_follow_ups_division ON public.follow_ups(division_id);
CREATE INDEX IF NOT EXISTS idx_follow_ups_lead ON public.follow_ups(lead_id);
CREATE INDEX IF NOT EXISTS idx_follow_ups_deal ON public.follow_ups(deal_id);
CREATE INDEX IF NOT EXISTS idx_follow_ups_client ON public.follow_ups(client_id);
CREATE INDEX IF NOT EXISTS idx_follow_ups_assigned ON public.follow_ups(assigned_to);
CREATE INDEX IF NOT EXISTS idx_follow_ups_status ON public.follow_ups(status);
CREATE INDEX IF NOT EXISTS idx_follow_ups_scheduled ON public.follow_ups(scheduled_at);

-- 4. UPDATED_AT TRIGGER
DROP TRIGGER IF EXISTS trg_follow_ups_updated_at ON public.follow_ups;
CREATE TRIGGER trg_follow_ups_updated_at
  BEFORE UPDATE ON public.follow_ups
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 5. ROW LEVEL SECURITY
ALTER TABLE public.follow_ups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Follow-ups viewable by division staff or owners" ON public.follow_ups;
CREATE POLICY "Follow-ups viewable by division staff or owners" ON public.follow_ups
  FOR SELECT TO authenticated
  USING (
    public.has_division_access(division_id)
    OR assigned_to = auth.uid()
    OR created_by = auth.uid()
  );

DROP POLICY IF EXISTS "Follow-ups insertable by authorized division staff" ON public.follow_ups;
CREATE POLICY "Follow-ups insertable by authorized division staff" ON public.follow_ups
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.has_division_access(division_id)
    OR assigned_to = auth.uid()
    OR created_by = auth.uid()
  );

DROP POLICY IF EXISTS "Follow-ups updateable by division staff or owners" ON public.follow_ups;
CREATE POLICY "Follow-ups updateable by division staff or owners" ON public.follow_ups
  FOR UPDATE TO authenticated
  USING (
    public.has_division_access(division_id)
    OR assigned_to = auth.uid()
    OR created_by = auth.uid()
  );

DROP POLICY IF EXISTS "Follow-ups deletable by super admin or creator" ON public.follow_ups;
CREATE POLICY "Follow-ups deletable by super admin or creator" ON public.follow_ups
  FOR DELETE TO authenticated
  USING (public.is_super_admin() OR created_by = auth.uid());
