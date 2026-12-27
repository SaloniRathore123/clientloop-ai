-- Counts and records one extraction in a single locked step, so simultaneous requests cannot
-- pass the monthly limit. Only server code (service_role) may call it.
CREATE FUNCTION public.reserve_extraction(p_user_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_limit integer;
  v_used integer;
  v_usage_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('extract:' || p_user_id::text, 0));
  INSERT INTO public.profiles (user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;
  SELECT CASE WHEN plan = 'pro' THEN 100 ELSE 5 END INTO v_limit
    FROM public.profiles WHERE user_id = p_user_id;
  SELECT count(*) INTO v_used FROM public.ai_usage
    WHERE user_id = p_user_id AND kind = 'extract'
      AND created_at >= date_trunc('month', now(), 'UTC');
  IF v_used < v_limit THEN
    INSERT INTO public.ai_usage (user_id, kind) VALUES (p_user_id, 'extract')
      RETURNING id INTO v_usage_id;
  END IF;
  RETURN jsonb_build_object('usage_id', v_usage_id, 'limit', v_limit);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.reserve_extraction(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_extraction(uuid) TO service_role;

-- Saves the optional new client, the meeting and every item together or not at all.
-- Runs as the signed-in user, so row-level security applies to every statement.
CREATE FUNCTION public.save_meeting(p_meeting jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_user uuid := auth.uid();
  v_id uuid := (p_meeting->>'id')::uuid;
  v_client uuid := (p_meeting->>'client_id')::uuid;
  v_project uuid := (p_meeting->>'project_id')::uuid;
  v_saved_client uuid;
BEGIN
  IF v_user IS NULL OR v_id IS NULL THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  -- A repeated request for the same meeting returns the first result.
  PERFORM pg_advisory_xact_lock(hashtextextended('meeting:' || v_id::text, 0));
  SELECT client_id INTO v_saved_client FROM public.meetings WHERE id = v_id AND user_id = v_user;
  IF FOUND THEN
    RETURN jsonb_build_object('meeting_id', v_id, 'client_id', v_saved_client);
  END IF;

  IF v_client IS NULL THEN
    INSERT INTO public.clients (user_id, name)
      VALUES (v_user, btrim(p_meeting->>'new_client_name'))
      RETURNING id INTO v_client;
    v_project := NULL;
  ELSIF NOT EXISTS (SELECT 1 FROM public.clients WHERE id = v_client AND user_id = v_user) THEN
    RAISE EXCEPTION 'client_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF v_project IS NULL THEN
    SELECT id INTO v_project FROM public.projects
      WHERE client_id = v_client AND user_id = v_user
      ORDER BY is_default DESC, created_at LIMIT 1;
  END IF;

  INSERT INTO public.meetings (id, user_id, client_id, project_id, meeting_date, raw_notes, summary)
    VALUES (v_id, v_user, v_client, v_project, (p_meeting->>'meeting_date')::date,
      p_meeting->>'notes', p_meeting->>'summary');

  -- created_at steps down by a microsecond so lists keep the order shown on the review screen.
  INSERT INTO public.tasks
    (user_id, client_id, project_id, meeting_id, title, due_date, priority, source_quote, created_at)
  SELECT v_user, v_client, v_project, v_id, btrim(item->>'title'), (item->>'due_date')::date,
    item->>'priority', item->>'source_quote', now() - ord * interval '1 microsecond'
  FROM jsonb_array_elements(p_meeting->'tasks') WITH ORDINALITY AS t(item, ord);

  INSERT INTO public.decisions (user_id, client_id, meeting_id, text, source_quote, created_at)
  SELECT v_user, v_client, v_id, btrim(item->>'text'), item->>'source_quote',
    now() - ord * interval '1 microsecond'
  FROM jsonb_array_elements(p_meeting->'decisions') WITH ORDINALITY AS t(item, ord);

  INSERT INTO public.requirements
    (user_id, client_id, meeting_id, text, type, source_quote, created_at)
  SELECT v_user, v_client, v_id, btrim(item->>'text'), item->>'type', item->>'source_quote',
    now() - ord * interval '1 microsecond'
  FROM jsonb_array_elements(p_meeting->'requirements') WITH ORDINALITY AS t(item, ord);

  RETURN jsonb_build_object('meeting_id', v_id, 'client_id', v_client);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.save_meeting(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_meeting(jsonb) TO authenticated;