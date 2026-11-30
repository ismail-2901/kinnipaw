-- KINNIPAW Migration 00009: Security RLS Hardening & High-Performance Indexes
-- Purpose:
--   1. Resolve PostgreSQL 42P17 infinite recursion on conversation_members RLS via SECURITY DEFINER helper.
--   2. Add missing INSERT/UPDATE policies on conversations, conversation_members, message_attachments,
--      group_posts, ai_match_candidates, provider_services, rescue_status_events, adoption_status_history,
--      content_reports (staff moderation), profiles/user_role_assignments (staff oversight).
--   3. Close privilege-escalation gaps on profiles.account_status, provider_profiles.verification_status,
--      adoption_applications self-approval, group_members self-owner promotion, audit_logs forgery,
--      and SECURITY DEFINER search_path safety.
--   4. Add PostGIS GIST spatial indexes, composite B-tree/partial indexes, and pg_trgm search indexes
--      to minimize query latency across all core modules.
--
-- Rollback / Recovery Notes:
--   Additive & policy-replacement migration. Policies and indexes can be dropped/reverted cleanly
--   without table data loss. Never run destructive resets against production.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ============================================================================
-- 1. SECURITY DEFINER RLS HELPERS (with immutable search_path)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_platform_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_role_assignments ura
    JOIN public.roles r ON r.id = ura.role_id
    WHERE ura.user_id = auth.uid()
      AND r.name IN ('moderator', 'admin', 'super_admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_conversation_member(p_conversation_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members cm
    WHERE cm.conversation_id = p_conversation_id
      AND cm.user_id = auth.uid()
  );
$$;

-- ============================================================================
-- 2. HARDEN SECURITY DEFINER TRIGGER FUNCTIONS (SET search_path = public)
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

  RETURN NEW;
END;
$$;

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
      old_status,
      new_status,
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
      old_status,
      new_status,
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
-- 3. FIX MESSAGING RLS (ELIMINATE 42P17 RECURSION & ADD WRITE POLICIES)
-- ============================================================================

DROP POLICY IF EXISTS "Members viewable by conversation members" ON public.conversation_members;
CREATE POLICY "Members viewable by conversation members"
  ON public.conversation_members FOR SELECT
  TO authenticated
  USING (public.is_conversation_member(conversation_id));

DROP POLICY IF EXISTS "Users can add conversation members" ON public.conversation_members;
CREATE POLICY "Users can add conversation members"
  ON public.conversation_members FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    OR public.is_conversation_member(conversation_id)
    OR NOT EXISTS (
      SELECT 1 FROM public.conversation_members cm
      WHERE cm.conversation_id = conversation_members.conversation_id
    )
  );

DROP POLICY IF EXISTS "Users can update own member read cursor" ON public.conversation_members;
CREATE POLICY "Users can update own member read cursor"
  ON public.conversation_members FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Conversations viewable by members" ON public.conversations;
CREATE POLICY "Conversations viewable by members"
  ON public.conversations FOR SELECT
  TO authenticated
  USING (public.is_conversation_member(id));

DROP POLICY IF EXISTS "Authenticated users can create conversations" ON public.conversations;
CREATE POLICY "Authenticated users can create conversations"
  ON public.conversations FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Members can update conversation timestamp" ON public.conversations;
CREATE POLICY "Members can update conversation timestamp"
  ON public.conversations FOR UPDATE
  TO authenticated
  USING (public.is_conversation_member(id))
  WITH CHECK (public.is_conversation_member(id));

DROP POLICY IF EXISTS "Messages viewable by conversation members" ON public.messages;
CREATE POLICY "Messages viewable by conversation members"
  ON public.messages FOR SELECT
  TO authenticated
  USING (public.is_conversation_member(conversation_id));

DROP POLICY IF EXISTS "Members can send messages" ON public.messages;
CREATE POLICY "Members can send messages"
  ON public.messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND public.is_conversation_member(conversation_id)
  );

DROP POLICY IF EXISTS "Attachments viewable by conversation members" ON public.message_attachments;
CREATE POLICY "Attachments viewable by conversation members"
  ON public.message_attachments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_attachments.message_id
        AND public.is_conversation_member(m.conversation_id)
    )
  );

DROP POLICY IF EXISTS "Senders can insert message attachments" ON public.message_attachments;
CREATE POLICY "Senders can insert message attachments"
  ON public.message_attachments FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_attachments.message_id
        AND m.sender_id = auth.uid()
    )
  );

-- ============================================================================
-- 4. CLOSE PRIVILEGE ESCALATION & MISSING STAFF/FEATURE RLS POLICIES
-- ============================================================================

-- Profiles: prevent non-staff from changing account_status (except self-deactivation)
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND (
      account_status = (SELECT p.account_status FROM public.profiles p WHERE p.id = auth.uid())
      OR account_status = 'deactivated'
    )
  );

DROP POLICY IF EXISTS "Staff can view all profiles" ON public.profiles;
CREATE POLICY "Staff can view all profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (public.is_platform_staff());

DROP POLICY IF EXISTS "Staff can update user account status" ON public.profiles;
CREATE POLICY "Staff can update user account status"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.is_platform_staff())
  WITH CHECK (public.is_platform_staff());

-- Role assignments: staff can view all role assignments
DROP POLICY IF EXISTS "Staff can view all role assignments" ON public.user_role_assignments;
CREATE POLICY "Staff can view all role assignments"
  ON public.user_role_assignments FOR SELECT
  TO authenticated
  USING (public.is_platform_staff());

-- Content reports: staff can view & moderate all reports
DROP POLICY IF EXISTS "Staff can view all content reports" ON public.content_reports;
CREATE POLICY "Staff can view all content reports"
  ON public.content_reports FOR SELECT
  TO authenticated
  USING (public.is_platform_staff());

DROP POLICY IF EXISTS "Staff can moderate content reports" ON public.content_reports;
CREATE POLICY "Staff can moderate content reports"
  ON public.content_reports FOR UPDATE
  TO authenticated
  USING (public.is_platform_staff())
  WITH CHECK (public.is_platform_staff());

-- Audit logs: restrict INSERT to staff or explicit self-deactivation event
DROP POLICY IF EXISTS "Authorized users can insert audit logs" ON public.audit_logs;
CREATE POLICY "Authorized users can insert audit logs"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_platform_staff()
    OR (auth.uid() = actor_id AND action = 'account.deactivated')
  );

-- Posts: require is_published = true for public visibility + staff moderation access
DROP POLICY IF EXISTS "Public posts viewable by everyone" ON public.posts;
CREATE POLICY "Public posts viewable by everyone"
  ON public.posts FOR SELECT
  USING (
    (is_published = true AND visibility = 'public')
    OR auth.uid() = author_id
    OR public.is_platform_staff()
    OR (
      is_published = true
      AND visibility = 'group_only'
      AND EXISTS (
        SELECT 1 FROM public.group_posts gp
        JOIN public.group_members gm ON gp.group_id = gm.group_id
        WHERE gp.post_id = posts.id AND gm.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Staff can moderate posts" ON public.posts;
CREATE POLICY "Staff can moderate posts"
  ON public.posts FOR UPDATE
  TO authenticated
  USING (public.is_platform_staff())
  WITH CHECK (public.is_platform_staff());

-- Group members: prevent arbitrary self-promotion to owner
DROP POLICY IF EXISTS "Authenticated users can join groups" ON public.group_members;
CREATE POLICY "Authenticated users can join groups"
  ON public.group_members FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND (
      group_role = 'member'
      OR EXISTS (
        SELECT 1 FROM public.groups g
        WHERE g.id = group_members.group_id AND g.created_by = auth.uid()
      )
    )
  );

-- Group posts: allow verified group members to link their own posts
DROP POLICY IF EXISTS "Group members can link own posts" ON public.group_posts;
CREATE POLICY "Group members can link own posts"
  ON public.group_posts FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.group_members gm
      WHERE gm.group_id = group_posts.group_id AND gm.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.id = group_posts.post_id AND p.author_id = auth.uid()
    )
  );

-- Provider profiles: prevent self-verification by non-staff
DROP POLICY IF EXISTS "Providers can manage own profile" ON public.provider_profiles;
CREATE POLICY "Providers can insert own profile"
  ON public.provider_profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND verification_status = 'unverified'
  );

CREATE POLICY "Providers can update own profile without self-verifying"
  ON public.provider_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND verification_status = (SELECT pp.verification_status FROM public.provider_profiles pp WHERE pp.id = provider_profiles.id)
  );

CREATE POLICY "Staff can verify provider profiles"
  ON public.provider_profiles FOR UPDATE
  TO authenticated
  USING (public.is_platform_staff())
  WITH CHECK (public.is_platform_staff());

-- Provider services: providers can manage their own services
DROP POLICY IF EXISTS "Providers can manage own services" ON public.provider_services;
CREATE POLICY "Providers can manage own services"
  ON public.provider_services FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.provider_profiles pp
      WHERE pp.id = provider_services.provider_profile_id AND pp.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.provider_profiles pp
      WHERE pp.id = provider_services.provider_profile_id AND pp.user_id = auth.uid()
    )
  );

-- Adoption applications: applicants can only withdraw; listers control review/approval/rejection
DROP POLICY IF EXISTS "Applicant or lister can update application" ON public.adoption_applications;
CREATE POLICY "Applicant can withdraw own application"
  ON public.adoption_applications FOR UPDATE
  TO authenticated
  USING (auth.uid() = applicant_id)
  WITH CHECK (auth.uid() = applicant_id AND application_status = 'withdrawn');

CREATE POLICY "Lister can review applications"
  ON public.adoption_applications FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.adoption_listings al
      WHERE al.id = adoption_applications.listing_id AND al.listed_by = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.adoption_listings al
      WHERE al.id = adoption_applications.listing_id AND al.listed_by = auth.uid()
    )
  );

-- Missing INSERT policies on workflow history / AI match candidates
DROP POLICY IF EXISTS "Authorized users can insert adoption status history" ON public.adoption_status_history;
CREATE POLICY "Authorized users can insert adoption status history"
  ON public.adoption_status_history FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = changed_by
    AND EXISTS (
      SELECT 1 FROM public.adoption_applications aa
      JOIN public.adoption_listings al ON al.id = aa.listing_id
      WHERE aa.id = adoption_status_history.application_id
        AND (aa.applicant_id = auth.uid() OR al.listed_by = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Authorized users can insert rescue status events" ON public.rescue_status_events;
CREATE POLICY "Authorized users can insert rescue status events"
  ON public.rescue_status_events FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = changed_by
    AND EXISTS (
      SELECT 1 FROM public.rescue_cases rc
      WHERE rc.id = rescue_status_events.rescue_case_id
        AND (
          rc.reported_by = auth.uid()
          OR public.is_platform_staff()
          OR EXISTS (
            SELECT 1 FROM public.rescue_assignments ra
            WHERE ra.rescue_case_id = rc.id AND ra.assigned_to = auth.uid()
          )
        )
    )
  );

DROP POLICY IF EXISTS "Users can insert AI match candidates for accessible posts" ON public.ai_match_candidates;
CREATE POLICY "Users can insert AI match candidates for accessible posts"
  ON public.ai_match_candidates FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.lost_found_posts lfp
      WHERE lfp.id = ai_match_candidates.source_post_id
        AND (lfp.reporter_id = auth.uid() OR lfp.status = 'active')
    )
  );

-- ============================================================================
-- 5. HIGH-PERFORMANCE COMPOSITE, PARTIAL, TRIGRAM & POSTGIS GIST INDEXES
-- ============================================================================

-- PostGIS Spatial GIST Indexes
CREATE INDEX IF NOT EXISTS idx_lost_found_posts_location_gist ON public.lost_found_posts USING GIST(last_seen_location);
CREATE INDEX IF NOT EXISTS idx_lost_found_sightings_location_gist ON public.lost_found_sightings USING GIST(sighting_location);
CREATE INDEX IF NOT EXISTS idx_rescue_cases_location_gist ON public.rescue_cases USING GIST(location);
CREATE INDEX IF NOT EXISTS idx_organizations_service_area_gist ON public.organizations USING GIST(service_area);
CREATE INDEX IF NOT EXISTS idx_provider_profiles_service_area_gist ON public.provider_profiles USING GIST(service_area);

-- Profiles, Animals & Health
CREATE INDEX IF NOT EXISTS idx_profiles_status_created ON public.profiles(account_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_animals_owner_created ON public.animals(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_animal_health_animal_occurred ON public.animal_health_records(animal_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_vaccinations_animal_date ON public.vaccinations(animal_id, administered_date DESC);
CREATE INDEX IF NOT EXISTS idx_medications_animal_created ON public.medications(animal_id, created_at DESC);

-- Community, Groups & Moderation
CREATE INDEX IF NOT EXISTS idx_posts_public_published_created ON public.posts(created_at DESC) WHERE is_published = true AND visibility = 'public';
CREATE INDEX IF NOT EXISTS idx_post_media_post_id ON public.post_media(post_id);
CREATE INDEX IF NOT EXISTS idx_group_posts_post_id ON public.group_posts(post_id);
CREATE INDEX IF NOT EXISTS idx_content_reports_status_created ON public.content_reports(report_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_reports_reporter ON public.content_reports(reporter_id);

-- Adoption
CREATE INDEX IF NOT EXISTS idx_adoption_listings_status_created ON public.adoption_listings(listing_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_adoption_apps_applicant_submitted ON public.adoption_applications(applicant_id, submitted_at DESC);

-- Lost & Found and Rescue
CREATE INDEX IF NOT EXISTS idx_lost_found_status_type_created ON public.lost_found_posts(status, report_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lost_found_area_trgm ON public.lost_found_posts USING GIN(last_seen_area_label gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_lost_found_matches_lost ON public.lost_found_matches(lost_post_id);
CREATE INDEX IF NOT EXISTS idx_lost_found_matches_found ON public.lost_found_matches(found_post_id);
CREATE INDEX IF NOT EXISTS idx_rescue_cases_status_urgency_created ON public.rescue_cases(case_status, urgency, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rescue_cases_reported_by ON public.rescue_cases(reported_by);
CREATE INDEX IF NOT EXISTS idx_rescue_status_events_case_changed ON public.rescue_status_events(rescue_case_id, changed_at ASC);

-- Messaging, Providers, Notifications & AI
CREATE INDEX IF NOT EXISTS idx_messages_conv_active_sent ON public.messages(conversation_id, sent_at ASC) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_message_attachments_msg ON public.message_attachments(message_id);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_read_created ON public.notifications(recipient_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_provider_req ON public.appointments(provider_profile_id, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_requester_req ON public.appointments(requested_by, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_provider_profiles_type_created ON public.provider_profiles(provider_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_provider_profiles_address_trgm ON public.provider_profiles USING GIN(public_address gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_org_members_user_id ON public.organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_jobs_user_created ON public.ai_jobs(requested_by, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_match_candidates_candidate ON public.ai_match_candidates(candidate_post_id);

COMMIT;
