-- KINNIPAW Migration 000010: Fix Status Triggers, Leftover Permissive RLS Policies & Seed Production Reference Catalog
-- Purpose:
--   1. Fix record_adoption_status_change() and record_rescue_status_change() column names
--      (from_status, to_status instead of old_status, new_status introduced in 00009).
--   2. Drop 3 leftover permissive RLS policies whose original names differed from DROP statements in 00009:
--      - "Lister or applicant can update application status" on public.adoption_applications
--      - "Users can join groups" on public.group_members
--      - "Authenticated users can record audit actions" on public.audit_logs
--   3. Idempotently populate mandatory reference catalog tables in production migrations
--      (roles, permissions, role_permissions, species, breeds) because `supabase db push` does not execute seed.sql.
--   4. Ensure handle_new_user() assigns the default 'user' role idempotently.
--
-- Rollback / Recovery Notes:
--   Forward-only fix. Reference catalog rows use ON CONFLICT DO NOTHING and trigger functions use
--   CREATE OR REPLACE FUNCTION without modifying existing user data or schema structure.

BEGIN;

-- ============================================================================
-- 1. FIX STATUS AUDIT TRIGGER FUNCTIONS (from_status / to_status)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.record_adoption_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (OLD.application_status IS DISTINCT FROM NEW.application_status) THEN
    INSERT INTO public.adoption_status_history (
      application_id,
      from_status,
      to_status,
      changed_by
    ) VALUES (
      NEW.id,
      OLD.application_status,
      NEW.application_status,
      COALESCE(auth.uid(), NEW.applicant_id)
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_rescue_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (OLD.case_status IS DISTINCT FROM NEW.case_status) THEN
    INSERT INTO public.rescue_status_events (
      rescue_case_id,
      from_status,
      to_status,
      changed_by
    ) VALUES (
      NEW.id,
      OLD.case_status,
      NEW.case_status,
      COALESCE(auth.uid(), NEW.reported_by)
    );
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 2. DROP LEFTOVER PERMISSIVE RLS POLICIES MISSED IN 00009
-- ============================================================================

DROP POLICY IF EXISTS "Lister or applicant can update application status" ON public.adoption_applications;
DROP POLICY IF EXISTS "Users can join groups" ON public.group_members;
DROP POLICY IF EXISTS "Authenticated users can record audit actions" ON public.audit_logs;

-- ============================================================================
-- 3. IDEMPOTENT PRODUCTION REFERENCE CATALOG (RBAC & SPECIES TAXONOMY)
-- ============================================================================

INSERT INTO public.roles (id, name, description) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'user', 'Standard registered guardian, adopter, or volunteer'),
  ('a0000000-0000-0000-0000-000000000002', 'moderator', 'Community moderator with content review privileges'),
  ('a0000000-0000-0000-0000-000000000003', 'admin', 'Platform administrator with operations management privileges'),
  ('a0000000-0000-0000-0000-000000000004', 'super_admin', 'System super-administrator with full access')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.permissions (id, name, description) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'adoption.review', 'Review and approve adoption applications'),
  ('b0000000-0000-0000-0000-000000000002', 'content.moderate', 'Hide, unhide, and review flagged posts and comments'),
  ('b0000000-0000-0000-0000-000000000003', 'rescue.coordinate', 'Assign and manage rescue cases'),
  ('b0000000-0000-0000-0000-000000000004', 'user.suspend', 'Suspend or reinstate user accounts')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON (
  (r.name = 'moderator' AND p.name = 'content.moderate')
  OR (r.name = 'admin' AND p.name IN ('adoption.review', 'content.moderate', 'rescue.coordinate'))
  OR (r.name = 'super_admin' AND p.name IN ('adoption.review', 'content.moderate', 'rescue.coordinate', 'user.suspend'))
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO public.species (id, name, slug, is_domestic, is_active, jurisdiction_notes) VALUES
  ('c0000000-0000-0000-0000-000000000001', 'Dog', 'dog', true, true, 'Domestic dog. Full adoption and care features enabled.'),
  ('c0000000-0000-0000-0000-000000000002', 'Cat', 'cat', true, true, 'Domestic cat. Full adoption and care features enabled.'),
  ('c0000000-0000-0000-0000-000000000003', 'Bird', 'bird', true, true, 'Domestic/captive birds only. Wildlife (Conservation and Security) Act, 2026 (Act No. 86 of 2026) applies; native wild species strictly prohibited from trade and adoption.'),
  ('c0000000-0000-0000-0000-000000000004', 'Rabbit', 'rabbit', true, true, 'Domestic rabbit. Full care and adoption enabled.'),
  ('c0000000-0000-0000-0000-000000000005', 'Small Mammal', 'small-mammal', true, true, 'Hamsters, guinea pigs, etc. Domestic only.'),
  ('c0000000-0000-0000-0000-000000000006', 'Fish', 'fish', true, true, 'Ornamental freshwater/marine fish only.'),
  ('c0000000-0000-0000-0000-000000000007', 'Reptile', 'reptile', false, true, 'Wild native reptiles prohibited from listing under Wildlife Act 2026; uncertain classifications restricted.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.breeds (id, species_id, name, slug)
SELECT b.id::UUID, s.id, b.name, b.slug
FROM (VALUES
  ('d0000000-0000-0000-0000-000000000001', 'dog', 'Deshi / Native Mixed', 'deshi-mixed'),
  ('d0000000-0000-0000-0000-000000000002', 'dog', 'German Shepherd', 'german-shepherd'),
  ('d0000000-0000-0000-0000-000000000003', 'dog', 'Golden Retriever', 'golden-retriever'),
  ('d0000000-0000-0000-0000-000000000004', 'dog', 'Labrador Retriever', 'labrador-retriever'),
  ('d0000000-0000-0000-0000-000000000005', 'dog', 'Spitz', 'spitz'),
  ('d0000000-0000-0000-0000-000000000006', 'dog', 'Pug', 'pug'),
  ('d0000000-0000-0000-0000-000000000011', 'cat', 'Deshi / Domestic Shorthair', 'deshi-shorthair'),
  ('d0000000-0000-0000-0000-000000000012', 'cat', 'Persian', 'persian'),
  ('d0000000-0000-0000-0000-000000000013', 'cat', 'Siamese', 'siamese'),
  ('d0000000-0000-0000-0000-000000000014', 'cat', 'British Shorthair', 'british-shorthair')
) AS b(id, species_slug, name, slug)
JOIN public.species s ON s.slug = b.species_slug
ON CONFLICT (species_id, slug) DO NOTHING;

-- ============================================================================
-- 4. ASSIGN DEFAULT 'user' ROLE IN handle_new_user()
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_username TEXT;
  safe_username TEXT;
  default_role_id UUID;
BEGIN
  base_username := regexp_replace(
    lower(COALESCE(split_part(NEW.email, '@', 1), 'guardian')),
    '[^a-z0-9_]',
    '',
    'g'
  );
  IF length(base_username) < 3 THEN
    base_username := 'guardian';
  END IF;
  safe_username := base_username || '_' || substr(replace(NEW.id::TEXT, '-', ''), 1, 8);

  INSERT INTO public.profiles (id, username, display_name, preferred_locale)
  VALUES (
    NEW.id,
    safe_username,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), ''), 'KINNIPAW Guardian'),
    CASE
      WHEN NEW.raw_user_meta_data->>'preferred_locale' IN ('en', 'bn') THEN NEW.raw_user_meta_data->>'preferred_locale'
      ELSE 'en'
    END
  )
  ON CONFLICT (id) DO NOTHING;

  SELECT id INTO default_role_id
  FROM public.roles
  WHERE name = 'user'
  LIMIT 1;

  IF default_role_id IS NOT NULL THEN
    INSERT INTO public.user_role_assignments (user_id, role_id)
    VALUES (NEW.id, default_role_id)
    ON CONFLICT (user_id, role_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

COMMIT;
