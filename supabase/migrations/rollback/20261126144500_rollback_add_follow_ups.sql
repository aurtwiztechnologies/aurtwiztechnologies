-- ==============================================================================
-- AURTWIZ BUSINESS OS — ROLLBACK: FOLLOW-UP MANAGEMENT (STEP 8)
-- ==============================================================================

DROP TRIGGER IF EXISTS trg_follow_ups_updated_at ON public.follow_ups;
DROP TABLE IF EXISTS public.follow_ups CASCADE;
DROP TYPE IF EXISTS public.follow_up_status CASCADE;
DROP TYPE IF EXISTS public.follow_up_channel CASCADE;
