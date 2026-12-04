create table public.buddy_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  alias text not null unique default (
    'Buddy-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  ),
  interests text[] not null,
  is_available boolean not null default false,
  is_restricted boolean not null default false,
  adult_confirmed_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    cardinality(interests) between 1 and 5
    and interests <@ array[
      'Books & writing', 'Music', 'Art & creativity', 'Gaming',
      'Nature & outdoors', 'Movies & shows', 'Study & work',
      'Pets', 'Cooking', 'Self-care', 'Relationships', 'Life changes'
    ]::text[]
  )
);

create table public.buddy_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  shared_interest text not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> recipient_id),
  check (shared_interest in (
    'Books & writing', 'Music', 'Art & creativity', 'Gaming',
    'Nature & outdoors', 'Movies & shows', 'Study & work',
    'Pets', 'Cooking', 'Self-care', 'Relationships', 'Life changes'
  ))
);
create unique index buddy_requests_active_pair
  on public.buddy_requests (least(requester_id, recipient_id), greatest(requester_id, recipient_id))
  where status in ('pending', 'accepted');
create index buddy_requests_participants on public.buddy_requests (requester_id, recipient_id, updated_at desc);

create table public.buddy_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.buddy_requests(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index buddy_messages_conversation on public.buddy_messages (request_id, created_at);

create table public.buddy_reports (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.buddy_requests(id) on delete cascade,
  message_id uuid references public.buddy_messages(id) on delete set null,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in (
    'Harassment or bullying', 'Threats or violence',
    'Personal information', 'Inappropriate content', 'Spam', 'Other'
  )),
  details text check (details is null or char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (reporter_id <> reported_user_id)
);
create index buddy_reports_open_recent on public.buddy_reports (created_at) where status = 'open';

create table public.buddy_action_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('request', 'message', 'report')),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0,
  primary key (user_id, action)
);

revoke all on table
  public.buddy_profiles,
  public.buddy_requests,
  public.buddy_messages,
  public.buddy_reports,
  public.buddy_action_limits
from anon, authenticated;

alter table public.buddy_profiles enable row level security;
alter table public.buddy_requests enable row level security;
alter table public.buddy_messages enable row level security;
alter table public.buddy_reports enable row level security;
alter table public.buddy_action_limits enable row level security;

create or replace function public.is_buddy_connection_blocked(p_other_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.blocked_users b
    where (b.blocker_id = (select auth.uid()) and b.blocked_id = p_other_user_id)
       or (b.blocker_id = p_other_user_id and b.blocked_id = (select auth.uid()))
  );
$$;
grant execute on function public.is_buddy_connection_blocked(uuid) to authenticated;
revoke all on function public.is_buddy_connection_blocked(uuid) from public, anon;

create policy "Users read their own or available buddy cards"
  on public.buddy_profiles for select to authenticated
  using (
    user_id = (select auth.uid())
    or (
      is_available
      and not is_restricted
      and adult_confirmed_at is not null
      and not public.is_buddy_connection_blocked(user_id)
    )
    or exists (
      select 1 from public.buddy_requests r
      where r.status in ('pending', 'accepted', 'ended')
        and (
          (r.requester_id = (select auth.uid()) and r.recipient_id = user_id)
          or (r.recipient_id = (select auth.uid()) and r.requester_id = user_id)
        )
        and not public.is_buddy_connection_blocked(user_id)
    )
  );
create policy "Users create their adult buddy card"
  on public.buddy_profiles for insert to authenticated
  with check (user_id = (select auth.uid()) and adult_confirmed_at is not null);
create policy "Users update their buddy card"
  on public.buddy_profiles for update to authenticated
  using (user_id = (select auth.uid()) and not is_restricted)
  with check (user_id = (select auth.uid()) and not is_restricted and adult_confirmed_at is not null);

create policy "Participants read buddy requests"
  on public.buddy_requests for select to authenticated
  using (requester_id = (select auth.uid()) or recipient_id = (select auth.uid()));

create policy "Participants read accepted buddy messages"
  on public.buddy_messages for select to authenticated
  using (
    exists (
      select 1 from public.buddy_requests r
      where r.id = request_id
        and r.status in ('accepted', 'ended')
        and (r.requester_id = (select auth.uid()) or r.recipient_id = (select auth.uid()))
        and not public.is_buddy_connection_blocked(
          case when r.requester_id = (select auth.uid()) then r.recipient_id else r.requester_id end
        )
    )
  );
create policy "Participants send messages in accepted chats"
  on public.buddy_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.buddy_requests r
      where r.id = request_id
        and r.status = 'accepted'
        and (r.requester_id = (select auth.uid()) or r.recipient_id = (select auth.uid()))
        and not public.is_buddy_connection_blocked(
          case when r.requester_id = (select auth.uid()) then r.recipient_id else r.requester_id end
        )
    )
  );

create policy "Participants create and admins review buddy reports"
  on public.buddy_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or public.is_heartspace_admin());
create policy "Admins read only reported buddy messages"
  on public.buddy_messages for select to authenticated
  using (
    public.is_heartspace_admin()
    and exists (
      select 1 from public.buddy_reports br
      where br.message_id = id and br.status = 'open'
    )
  );

create or replace function public.consume_buddy_action(p_action text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  current_window timestamptz := now();
  window_length interval;
  action_limit integer;
  allowed boolean := false;
begin
  if current_user_id is null then
    return false;
  end if;
  if p_action = 'request' then
    window_length := interval '1 hour';
    action_limit := 5;
  elsif p_action = 'message' then
    window_length := interval '1 minute';
    action_limit := 12;
  elsif p_action = 'report' then
    window_length := interval '1 hour';
    action_limit := 5;
  else
    raise exception 'Invalid buddy action';
  end if;
  insert into public.buddy_action_limits (user_id, action, window_started_at, request_count)
  values (current_user_id, p_action, current_window, 1)
  on conflict (user_id, action) do update
  set window_started_at = case
        when public.buddy_action_limits.window_started_at < current_window - window_length
        then current_window else public.buddy_action_limits.window_started_at end,
      request_count = case
        when public.buddy_action_limits.window_started_at < current_window - window_length
        then 1 else least(public.buddy_action_limits.request_count + 1, action_limit + 1) end
  returning request_count <= action_limit into allowed;
  return allowed;
end;
$$;
grant execute on function public.consume_buddy_action(text) to authenticated;
revoke all on function public.consume_buddy_action(text) from public, anon;

create or replace function public.create_buddy_request(p_recipient_id uuid, p_shared_interest text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  new_request_id uuid;
begin
  if current_user_id is null or p_recipient_id = current_user_id then
    raise exception 'Invalid buddy request';
  end if;
  if not exists (
    select 1 from public.buddy_profiles p
    where p.user_id = current_user_id and p.is_available and not p.is_restricted and p.adult_confirmed_at is not null
      and p_shared_interest = any(p.interests)
  ) or not exists (
    select 1 from public.buddy_profiles p
    where p.user_id = p_recipient_id and p.is_available and not p.is_restricted and p.adult_confirmed_at is not null
      and p_shared_interest = any(p.interests)
  ) then
    raise exception 'Buddy is no longer available for that interest';
  end if;
  if exists (
    select 1 from public.blocked_users b
    where (b.blocker_id = current_user_id and b.blocked_id = p_recipient_id)
       or (b.blocker_id = p_recipient_id and b.blocked_id = current_user_id)
  ) then
    raise exception 'Buddy connection unavailable';
  end if;
  if not public.consume_buddy_action('request') then
    raise exception 'Buddy request rate limit reached';
  end if;
  insert into public.buddy_requests (requester_id, recipient_id, shared_interest)
  values (current_user_id, p_recipient_id, p_shared_interest)
  returning id into new_request_id;
  return new_request_id;
end;
$$;
grant execute on function public.create_buddy_request(uuid, text) to authenticated;
revoke all on function public.create_buddy_request(uuid, text) from public, anon;

create or replace function public.respond_buddy_request(p_request_id uuid, p_decision text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null or p_decision not in ('accept', 'decline', 'cancel') then
    raise exception 'Invalid buddy request action';
  end if;
  update public.buddy_requests
  set status = case p_decision
        when 'accept' then 'accepted'
        when 'decline' then 'declined'
        else 'cancelled'
      end,
      updated_at = now()
  where id = p_request_id and status = 'pending'
    and ((p_decision in ('accept', 'decline') and recipient_id = current_user_id)
      or (p_decision = 'cancel' and requester_id = current_user_id))
    and (p_decision <> 'accept' or not public.is_buddy_connection_blocked(
      case when requester_id = current_user_id then recipient_id else requester_id end
    ));
  if not found then
    raise exception 'Buddy request is no longer available';
  end if;
end;
$$;
grant execute on function public.respond_buddy_request(uuid, text) to authenticated;
revoke all on function public.respond_buddy_request(uuid, text) from public, anon;

create or replace function public.end_buddy_conversation(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.buddy_requests
  set status = 'ended', updated_at = now()
  where id = p_request_id and status = 'accepted'
    and ((select auth.uid()) = requester_id or (select auth.uid()) = recipient_id);
  if not found then
    raise exception 'Buddy conversation is no longer active';
  end if;
end;
$$;
grant execute on function public.end_buddy_conversation(uuid) to authenticated;
revoke all on function public.end_buddy_conversation(uuid) from public, anon;

create or replace function public.block_buddy(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  other_user_id uuid;
begin
  select case when requester_id = current_user_id then recipient_id else requester_id end
  into other_user_id
  from public.buddy_requests
  where id = p_request_id
    and (requester_id = current_user_id or recipient_id = current_user_id)
    and status in ('pending', 'accepted', 'ended')
  for update;
  if other_user_id is null then
    raise exception 'Buddy connection unavailable';
  end if;
  insert into public.blocked_users (blocker_id, blocked_id)
  values (current_user_id, other_user_id)
  on conflict do nothing;
  update public.buddy_requests set status = 'ended', updated_at = now()
  where status in ('pending', 'accepted')
    and (
      (requester_id = current_user_id and recipient_id = other_user_id)
      or (recipient_id = current_user_id and requester_id = other_user_id)
    );
end;
$$;
grant execute on function public.block_buddy(uuid) to authenticated;
revoke all on function public.block_buddy(uuid) from public, anon;

create or replace function public.report_buddy_message(
  p_message_id uuid,
  p_reason text,
  p_details text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  message_row public.buddy_messages%rowtype;
  other_user_id uuid;
  new_report_id uuid;
begin
  if current_user_id is null
    or p_reason not in ('Harassment or bullying', 'Threats or violence', 'Personal information', 'Inappropriate content', 'Spam', 'Other')
    or (p_details is not null and char_length(p_details) > 500) then
    raise exception 'Invalid buddy report';
  end if;
  select m.* into message_row
  from public.buddy_messages m
  join public.buddy_requests r on r.id = m.request_id
  where m.id = p_message_id
    and m.sender_id <> current_user_id
    and (r.requester_id = current_user_id or r.recipient_id = current_user_id)
    and r.status in ('accepted', 'ended');
  if not found then
    raise exception 'Message is not available to report';
  end if;
  if not public.consume_buddy_action('report') then
    raise exception 'Buddy report rate limit reached';
  end if;
  other_user_id := message_row.sender_id;
  insert into public.buddy_reports (request_id, message_id, reporter_id, reported_user_id, reason, details)
  values (message_row.request_id, message_row.id, current_user_id, other_user_id, p_reason, nullif(trim(p_details), ''))
  returning id into new_report_id;
  return new_report_id;
end;
$$;
grant execute on function public.report_buddy_message(uuid, text, text) to authenticated;
revoke all on function public.report_buddy_message(uuid, text, text) from public, anon;

create or replace function public.review_buddy_report(p_report_id uuid, p_decision text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  report_row public.buddy_reports%rowtype;
begin
  if current_user_id is null or not public.is_heartspace_admin()
    or p_decision not in ('dismiss', 'restrict') then
    raise exception 'Not authorized';
  end if;
  select * into report_row
  from public.buddy_reports
  where id = p_report_id and status = 'open'
  for update;
  if not found then
    raise exception 'Buddy report is no longer open';
  end if;
  if p_decision = 'restrict' then
    update public.buddy_profiles set is_available = false, is_restricted = true, updated_at = now()
    where user_id = report_row.reported_user_id;
    update public.buddy_requests set status = 'ended', updated_at = now()
    where status in ('pending', 'accepted')
      and (requester_id = report_row.reported_user_id or recipient_id = report_row.reported_user_id);
  end if;
  update public.buddy_reports
  set status = case when p_decision = 'dismiss' then 'dismissed' else 'actioned' end,
      reviewed_by = current_user_id,
      reviewed_at = now()
  where id = report_row.id;
  insert into public.moderation_logs (moderator_id, target_type, target_id, action)
  values (current_user_id, 'report', report_row.id, 'buddy_' || p_decision);
end;
$$;
grant execute on function public.review_buddy_report(uuid, text) to authenticated;
revoke all on function public.review_buddy_report(uuid, text) from public, anon;

create or replace function public.limit_buddy_message_rate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.consume_buddy_action('message') then
    raise exception 'Buddy message rate limit reached';
  end if;
  return new;
end;
$$;
create trigger buddy_message_rate_limit
  before insert on public.buddy_messages
  for each row execute function public.limit_buddy_message_rate();

grant usage on schema public to authenticated;
grant select (user_id, alias, interests, is_available, is_restricted, created_at) on public.buddy_profiles to authenticated;
grant insert (user_id, interests, is_available, adult_confirmed_at) on public.buddy_profiles to authenticated;
grant update (interests, is_available, updated_at) on public.buddy_profiles to authenticated;
grant select (id, requester_id, recipient_id, shared_interest, status, created_at, updated_at)
  on public.buddy_requests to authenticated;
grant select (id, request_id, sender_id, body, created_at) on public.buddy_messages to authenticated;
grant insert (request_id, sender_id, body) on public.buddy_messages to authenticated;
grant select (id, request_id, message_id, reporter_id, reported_user_id, reason, details, status, created_at)
  on public.buddy_reports to authenticated;
revoke all on public.buddy_action_limits from anon, authenticated;

create or replace function public.export_my_private_data()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    raise exception 'Not authorized';
  end if;
  return jsonb_build_object(
    'exported_at', now(),
    'journal_entries', coalesce((
      select jsonb_agg(to_jsonb(j) - 'user_id')
      from public.journal_entries j where j.user_id = current_user_id
    ), '[]'::jsonb),
    'mood_check_ins', coalesce((
      select jsonb_agg(to_jsonb(m) - 'user_id')
      from public.mood_check_ins m where m.user_id = current_user_id
    ), '[]'::jsonb),
    'community_posts', coalesce((
      select jsonb_agg(to_jsonb(p) - 'author_id')
      from public.community_posts p where p.author_id = current_user_id
    ), '[]'::jsonb),
    'community_comments', coalesce((
      select jsonb_agg(to_jsonb(c) - 'author_id')
      from public.community_comments c where c.author_id = current_user_id
    ), '[]'::jsonb),
    'bookmarks', coalesce((
      select jsonb_agg(jsonb_build_object('post_id', b.post_id, 'created_at', b.created_at))
      from public.bookmarks b where b.user_id = current_user_id
    ), '[]'::jsonb),
    'reports', coalesce((
      select jsonb_agg(to_jsonb(r) - array['reported_by', 'reviewed_by'])
      from public.reports r where r.reported_by = current_user_id
    ), '[]'::jsonb),
    'anonymous_identity', (
      select jsonb_build_object('display_name', a.display_name, 'created_at', a.created_at)
      from public.anonymous_identities a where a.user_id = current_user_id
    ),
    'ai_conversations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'title', c.title,
        'created_at', c.created_at,
        'updated_at', c.updated_at,
        'messages', coalesce((
          select jsonb_agg(jsonb_build_object('role', m.role, 'body', m.body, 'created_at', m.created_at))
          from public.ai_conversation_messages m where m.conversation_id = c.id
        ), '[]'::jsonb)
      ))
      from public.ai_conversations c where c.user_id = current_user_id
    ), '[]'::jsonb),
    'settings', (
      select to_jsonb(s) - 'user_id'
      from public.user_settings s where s.user_id = current_user_id
    ),
    'buddy_profile', (
      select jsonb_build_object(
        'alias', p.alias,
        'interests', p.interests,
        'is_available', p.is_available,
        'created_at', p.created_at,
        'updated_at', p.updated_at
      )
      from public.buddy_profiles p where p.user_id = current_user_id
    ),
    'buddy_requests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'direction', case when r.requester_id = current_user_id then 'outgoing' else 'incoming' end,
        'shared_interest', r.shared_interest,
        'status', r.status,
        'created_at', r.created_at,
        'updated_at', r.updated_at,
        'messages', coalesce((
          select jsonb_agg(jsonb_build_object(
            'sender', case when m.sender_id = current_user_id then 'you' else 'buddy' end,
            'body', m.body,
            'created_at', m.created_at
          ) order by m.created_at)
          from public.buddy_messages m where m.request_id = r.id
        ), '[]'::jsonb)
      ) order by r.created_at)
      from public.buddy_requests r
      where r.requester_id = current_user_id or r.recipient_id = current_user_id
    ), '[]'::jsonb),
    'buddy_reports', coalesce((
      select jsonb_agg(jsonb_build_object(
        'reason', br.reason,
        'details', br.details,
        'status', br.status,
        'created_at', br.created_at
      ) order by br.created_at)
      from public.buddy_reports br where br.reporter_id = current_user_id
    ), '[]'::jsonb)
  );
end;
$$;
grant execute on function public.export_my_private_data() to authenticated;
revoke all on function public.export_my_private_data() from public, anon;
