DROP INDEX public.ai_usage_meeting_idx, public.decisions_meeting_idx, public.requirements_meeting_idx,
  public.meetings_project_idx, public.tasks_meeting_idx, public.tasks_project_idx;
CREATE INDEX ai_usage_meeting_idx ON public.ai_usage (meeting_id, user_id);
CREATE INDEX decisions_meeting_idx ON public.decisions (meeting_id, client_id, user_id);
CREATE INDEX requirements_meeting_idx ON public.requirements (meeting_id, client_id, user_id);
CREATE INDEX meetings_project_idx ON public.meetings (project_id, client_id, user_id);
CREATE INDEX tasks_meeting_idx ON public.tasks (meeting_id, client_id, user_id);
CREATE INDEX tasks_project_idx ON public.tasks (project_id, client_id, user_id);
CREATE INDEX followups_meeting_idx ON public.followups (meeting_id, user_id);