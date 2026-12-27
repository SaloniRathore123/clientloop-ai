CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  full_name text NOT NULL DEFAULT '',
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (user_id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 200),
  contact_name text,
  email text,
  is_sample boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id)
);

CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 200),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, client_id, user_id),
  FOREIGN KEY (client_id, user_id) REFERENCES public.clients (id, user_id) ON DELETE CASCADE
);

CREATE TABLE public.meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_id uuid NOT NULL,
  project_id uuid NOT NULL,
  meeting_date date NOT NULL DEFAULT CURRENT_DATE,
  raw_notes text NOT NULL CHECK (char_length(raw_notes) <= 20000),
  summary text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id),
  UNIQUE (id, client_id, user_id),
  FOREIGN KEY (client_id, user_id) REFERENCES public.clients (id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (project_id, client_id, user_id) REFERENCES public.projects (id, client_id, user_id) ON DELETE CASCADE
);

CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_id uuid NOT NULL,
  project_id uuid NOT NULL,
  meeting_id uuid,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 500),
  due_date date,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  source_quote text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (client_id, user_id) REFERENCES public.clients (id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (project_id, client_id, user_id) REFERENCES public.projects (id, client_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (meeting_id, client_id, user_id) REFERENCES public.meetings (id, client_id, user_id) ON DELETE CASCADE
);

CREATE TABLE public.decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_id uuid NOT NULL,
  meeting_id uuid NOT NULL,
  text text NOT NULL,
  source_quote text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (client_id, user_id) REFERENCES public.clients (id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (meeting_id, client_id, user_id) REFERENCES public.meetings (id, client_id, user_id) ON DELETE CASCADE
);

CREATE TABLE public.requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_id uuid NOT NULL,
  meeting_id uuid NOT NULL,
  text text NOT NULL,
  type text NOT NULL DEFAULT 'new' CHECK (type IN ('new', 'change')),
  source_quote text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (client_id, user_id) REFERENCES public.clients (id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (meeting_id, client_id, user_id) REFERENCES public.meetings (id, client_id, user_id) ON DELETE CASCADE
);

CREATE TABLE public.followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  meeting_id uuid NOT NULL UNIQUE,
  subject text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (meeting_id, user_id) REFERENCES public.meetings (id, user_id) ON DELETE CASCADE
);

CREATE TABLE public.ai_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (user_id) ON DELETE CASCADE,
  kind text NOT NULL,
  meeting_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Deleting a meeting must not give monthly quota back.
  FOREIGN KEY (meeting_id, user_id) REFERENCES public.meetings (id, user_id) ON DELETE SET NULL (meeting_id)
);

CREATE TABLE public.waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE DEFAULT auth.uid() REFERENCES public.profiles (user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX clients_user_idx ON public.clients (user_id, name);
CREATE INDEX projects_client_idx ON public.projects (client_id, user_id);
CREATE INDEX projects_user_idx ON public.projects (user_id);
CREATE UNIQUE INDEX projects_one_default_per_client ON public.projects (client_id) WHERE is_default;
CREATE INDEX meetings_client_idx ON public.meetings (client_id, user_id);
CREATE INDEX meetings_project_idx ON public.meetings (project_id);
CREATE INDEX meetings_user_idx ON public.meetings (user_id);
CREATE INDEX tasks_client_idx ON public.tasks (client_id, user_id);
CREATE INDEX tasks_project_idx ON public.tasks (project_id);
CREATE INDEX tasks_meeting_idx ON public.tasks (meeting_id);
CREATE INDEX tasks_user_idx ON public.tasks (user_id);
CREATE INDEX decisions_client_idx ON public.decisions (client_id, user_id);
CREATE INDEX decisions_meeting_idx ON public.decisions (meeting_id);
CREATE INDEX decisions_user_idx ON public.decisions (user_id);
CREATE INDEX requirements_client_idx ON public.requirements (client_id, user_id);
CREATE INDEX requirements_meeting_idx ON public.requirements (meeting_id);
CREATE INDEX requirements_user_idx ON public.requirements (user_id);
CREATE INDEX followups_user_idx ON public.followups (user_id);
CREATE INDEX ai_usage_user_idx ON public.ai_usage (user_id, created_at DESC);
CREATE INDEX ai_usage_meeting_idx ON public.ai_usage (meeting_id);

-- Nothing is readable without signing in; plan and usage are not writable from the browser.
REVOKE ALL ON public.profiles, public.clients, public.projects, public.meetings, public.tasks,
  public.decisions, public.requirements, public.followups, public.ai_usage, public.waitlist
  FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clients, public.projects, public.meetings,
  public.tasks, public.decisions, public.requirements, public.followups TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name) ON public.profiles TO authenticated;
GRANT SELECT ON public.ai_usage TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.waitlist TO authenticated;
GRANT ALL ON public.profiles, public.clients, public.projects, public.meetings, public.tasks,
  public.decisions, public.requirements, public.followups, public.ai_usage, public.waitlist
  TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.followups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Read own profile" ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Own clients" ON public.clients FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Own projects" ON public.projects FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Own meetings" ON public.meetings FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Own tasks" ON public.tasks FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Own decisions" ON public.decisions FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Own requirements" ON public.requirements FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Own followups" ON public.followups FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Read own usage" ON public.ai_usage FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Read own waitlist entry" ON public.waitlist FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Join waitlist" ON public.waitlist FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Leave waitlist" ON public.waitlist FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- A signed-in user whose profile was not created at sign-in still gets one before their first client.
-- If the access rule then rejects the client, the whole statement, profile included, rolls back.
CREATE FUNCTION public.ensure_client_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (user_id) VALUES (NEW.user_id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.create_default_project() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  INSERT INTO public.projects (client_id, user_id, name, is_default)
  VALUES (NEW.id, NEW.user_id, 'General', true);
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.ensure_client_profile() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.create_default_project() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER ensure_client_profile BEFORE INSERT ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.ensure_client_profile();
CREATE TRIGGER create_default_project AFTER INSERT ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.create_default_project();
