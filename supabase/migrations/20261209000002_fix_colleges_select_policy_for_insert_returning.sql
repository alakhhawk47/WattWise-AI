-- Migration: Fix colleges SELECT RLS policy for INSERT ... RETURNING * during new-user onboarding
-- Description: Evaluates auth.uid() = owner_id directly on the row tuple so INSERT ... RETURNING *
--              succeeds immediately for newly created colleges while retaining multi-member SELECT via is_college_member(id).

DROP POLICY IF EXISTS "Users can view own or member college" ON public.colleges;
CREATE POLICY "Users can view own or member college"
  ON public.colleges FOR SELECT
  USING (auth.uid() = owner_id OR public.is_college_member(id));
