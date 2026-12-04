create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  allow_ai_conversation_storage boolean not null default false,
  community_notifications boolean not null default true
);

create table public.anonymous_identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  anonymous_name text not null,
  category text not null check (category in ('Heartbreak', 'Relationships', 'Unspoken Feelings', 'Self-Doubt', 'Loneliness', 'Moving Forward', 'Life & Personal Struggles')),
  body text not null check (char_length(body) between 1 and 3000),
  content_warning text check (content_warning is null or char_length(content_warning) <= 80),
  status text not null default 'pending' check (status in ('pending', 'published', 'hidden', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index community_posts_public_recent on public.community_posts (created_at desc) where status = 'published';
create index community_posts_author on public.community_posts (author_id, created_at desc);
create index community_posts_review_queue on public.community_posts (created_at) where status = 'pending';

create table public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  anonymous_name text not null,
  parent_id uuid,
  body text not null check (char_length(body) between 1 and 1500),
  status text not null default 'pending' check (status in ('pending', 'published', 'hidden', 'removed')),
  created_at timestamptz not null default now(),
  unique (id, post_id),
  foreign key (parent_id, post_id)
    references public.community_comments(id, post_id) on delete cascade
);
create index community_comments_post on public.community_comments (post_id, created_at);
create index community_comments_review_queue on public.community_comments (created_at) where status = 'pending';

create table public.post_reactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('I understand', 'Sending warmth', 'You are not alone', 'I relate', 'Thank you for sharing')),
  created_at timestamptz not null default now(),
  unique (post_id, user_id, reaction)
);

create table public.bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reported_by uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 500),
  status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index reports_open_recent on public.reports (created_at) where status = 'open';

create table public.blocked_users (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_conversations_owner on public.ai_conversations (user_id, updated_at desc);

create table public.ai_conversation_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  body text not null check (char_length(body) between 1 and 10000),
  created_at timestamptz not null default now()
);
create index ai_messages_conversation on public.ai_conversation_messages (conversation_id, created_at);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text check (title is null or char_length(title) <= 120),
  body text not null check (char_length(body) between 1 and 20000),
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index journal_entries_owner_date on public.journal_entries (user_id, created_at desc);

create table public.mood_check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mood text not null check (mood in ('Happy', 'Calm', 'Sad', 'Lonely', 'Overwhelmed', 'Anxious', 'Frustrated', 'Confused', 'Hopeful', 'Exhausted')),
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now()
);
create index mood_check_ins_owner_date on public.mood_check_ins (user_id, created_at desc);

create table public.daily_prompts (
  id uuid primary key default gen_random_uuid(),
  prompt_date date not null unique,
  prompt text not null check (char_length(prompt) between 1 and 500),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  payload jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_owner_unread on public.notifications (user_id, created_at desc) where read_at is null;

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'moderator' check (role in ('moderator', 'admin')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.moderation_logs (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid references auth.users(id) on delete set null,
  target_type text not null check (target_type in ('post', 'comment', 'report')),
  target_id uuid not null,
  action text not null,
  note text,
  created_at timestamptz not null default now()
);
create index moderation_logs_recent on public.moderation_logs (created_at desc);

create table public.ai_request_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0
);

create table public.community_action_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('post', 'comment', 'report')),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0,
  primary key (user_id, action)
);

revoke all on table
  public.user_settings,
  public.anonymous_identities,
  public.community_posts,
  public.community_comments,
  public.post_reactions,
  public.bookmarks,
  public.reports,
  public.blocked_users,
  public.ai_conversations,
  public.ai_conversation_messages,
  public.journal_entries,
  public.mood_check_ins,
  public.daily_prompts,
  public.notifications,
  public.admin_users,
  public.moderation_logs,
  public.ai_request_limits,
  public.community_action_limits
from anon, authenticated;

create or replace function public.is_heartspace_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid()) and active
  );
$$;
grant execute on function public.is_heartspace_admin() to authenticated;
revoke all on function public.is_heartspace_admin() from public, anon;
grant execute on function public.is_heartspace_admin() to anon;

create or replace function public.is_blocked_author(p_author_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocked_users
    where blocker_id = (select auth.uid()) and blocked_id = p_author_id
  );
$$;
grant execute on function public.is_blocked_author(uuid) to authenticated;
revoke all on function public.is_blocked_author(uuid) from public, anon;
grant execute on function public.is_blocked_author(uuid) to anon;

create or replace function public.my_authored_post_ids()
returns table (post_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.community_posts where author_id = (select auth.uid());
$$;
grant execute on function public.my_authored_post_ids() to authenticated;
revoke all on function public.my_authored_post_ids() from public, anon;

create or replace function public.create_heartspace_user_data()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  names text[] := array[
    'Quiet Moon', 'Unsent Words', 'Little Wanderer', 'Midnight Writer',
    'Silent Bloom', 'Soft Horizon', 'Open Window', 'Gentle Tide',
    'Evening Light', 'Small Constellation', 'Still Becoming', 'Kindred Sky'
  ];
begin
  insert into public.user_settings (user_id) values (new.id) on conflict do nothing;
  insert into public.anonymous_identities (user_id, display_name)
  values (new.id, names[1 + floor(random() * array_length(names, 1))::int])
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created_heartspace
  after insert on auth.users
  for each row execute function public.create_heartspace_user_data();

insert into public.user_settings (user_id)
select id from auth.users
on conflict (user_id) do nothing;

insert into public.anonymous_identities (user_id, display_name)
select
  u.id,
  names[1 + floor(random() * array_length(names, 1))::int]
from auth.users u
cross join lateral (select array[
  'Quiet Moon', 'Unsent Words', 'Little Wanderer', 'Midnight Writer',
  'Silent Bloom', 'Soft Horizon', 'Open Window', 'Gentle Tide',
  'Evening Light', 'Small Constellation', 'Still Becoming', 'Kindred Sky'
] as names) generated_names
where not exists (
  select 1 from public.anonymous_identities identity_row where identity_row.user_id = u.id
)
on conflict (user_id) do nothing;

create or replace function public.set_community_author_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select display_name into new.anonymous_name
  from public.anonymous_identities
  where user_id = new.author_id;
  if new.anonymous_name is null then
    raise exception 'Anonymous identity unavailable';
  end if;
  return new;
end;
$$;

create trigger community_post_pseudonym
  before insert on public.community_posts
  for each row execute function public.set_community_author_name();
create trigger community_comment_pseudonym
  before insert on public.community_comments
  for each row execute function public.set_community_author_name();

create or replace function public.consume_companion_request()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  current_window timestamptz := now();
  allowed boolean := false;
begin
  if current_user_id is null then
    return false;
  end if;
  insert into public.ai_request_limits (user_id, window_started_at, request_count)
  values (current_user_id, current_window, 1)
  on conflict (user_id) do update
  set window_started_at = case
        when public.ai_request_limits.window_started_at < current_window - interval '1 minute'
        then current_window else public.ai_request_limits.window_started_at end,
      request_count = case
        when public.ai_request_limits.window_started_at < current_window - interval '1 minute'
        then 1 else least(public.ai_request_limits.request_count + 1, 9) end
  returning request_count <= 8 into allowed;
  return allowed;
end;
$$;
grant execute on function public.consume_companion_request() to authenticated;
revoke all on function public.consume_companion_request() from public, anon;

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
    )
  );
end;
$$;
grant execute on function public.export_my_private_data() to authenticated;
revoke all on function public.export_my_private_data() from public, anon;

create or replace function public.consume_community_action(p_action text)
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
  if p_action = 'post' then
    window_length := interval '10 minutes';
    action_limit := 3;
  elsif p_action = 'comment' then
    window_length := interval '1 minute';
    action_limit := 12;
  elsif p_action = 'report' then
    window_length := interval '1 hour';
    action_limit := 5;
  else
    raise exception 'Invalid community action';
  end if;
  insert into public.community_action_limits (user_id, action, window_started_at, request_count)
  values (current_user_id, p_action, current_window, 1)
  on conflict (user_id, action) do update
  set window_started_at = case
        when public.community_action_limits.window_started_at < current_window - window_length
        then current_window else public.community_action_limits.window_started_at end,
      request_count = case
        when public.community_action_limits.window_started_at < current_window - window_length
        then 1 else least(public.community_action_limits.request_count + 1, action_limit + 1) end
  returning request_count <= action_limit into allowed;
  return allowed;
end;
$$;
grant execute on function public.consume_community_action(text) to authenticated;
revoke all on function public.consume_community_action(text) from public, anon;

create or replace function public.toggle_post_reaction(p_post_id uuid, p_reaction text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null or p_reaction not in (
    'I understand', 'Sending warmth', 'You are not alone', 'I relate', 'Thank you for sharing'
  ) then
    raise exception 'Invalid reaction';
  end if;
  if exists (
    select 1 from public.post_reactions
    where post_id = p_post_id and user_id = current_user_id and reaction = p_reaction
  ) then
    delete from public.post_reactions
    where post_id = p_post_id and user_id = current_user_id and reaction = p_reaction;
  else
    insert into public.post_reactions (post_id, user_id, reaction)
    select p_post_id, current_user_id, p_reaction
    where exists (
      select 1 from public.community_posts
      where id = p_post_id and status = 'published'
        and not public.is_blocked_author(author_id)
    );
  end if;
end;
$$;
grant execute on function public.toggle_post_reaction(uuid, text) to authenticated;
revoke all on function public.toggle_post_reaction(uuid, text) from public, anon;

create or replace function public.toggle_post_bookmark(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    raise exception 'Not authorized';
  end if;
  if exists (
    select 1 from public.bookmarks where user_id = current_user_id and post_id = p_post_id
  ) then
    delete from public.bookmarks where user_id = current_user_id and post_id = p_post_id;
  else
    insert into public.bookmarks (user_id, post_id)
    select current_user_id, p_post_id
    where exists (select 1 from public.community_posts where id = p_post_id and status = 'published');
  end if;
end;
$$;
grant execute on function public.toggle_post_bookmark(uuid) to authenticated;
revoke all on function public.toggle_post_bookmark(uuid) from public, anon;

create or replace function public.block_post_author(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  post_author_id uuid;
begin
  if current_user_id is null then
    raise exception 'Not authorized';
  end if;
  select author_id into post_author_id from public.community_posts where id = p_post_id and status = 'published';
  if post_author_id is null or post_author_id = current_user_id then
    raise exception 'Cannot block this author';
  end if;
  insert into public.blocked_users (blocker_id, blocked_id)
  values (current_user_id, post_author_id)
  on conflict do nothing;
end;
$$;
grant execute on function public.block_post_author(uuid) to authenticated;
revoke all on function public.block_post_author(uuid) from public, anon;

create or replace function public.moderate_content(
  p_content_type text,
  p_content_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_heartspace_admin() then
    raise exception 'Not authorized';
  end if;
  if p_status not in ('hidden', 'removed', 'published') then
    raise exception 'Invalid status';
  end if;
  if p_content_type = 'post' then
    update public.community_posts set status = p_status where id = p_content_id and status = 'pending';
  elsif p_content_type = 'comment' then
    update public.community_comments set status = p_status where id = p_content_id and status = 'pending';
  else
    raise exception 'Invalid content type';
  end if;
  if not found then
    raise exception 'Content is no longer awaiting review';
  end if;
  insert into public.moderation_logs (moderator_id, target_type, target_id, action)
  values ((select auth.uid()), p_content_type, p_content_id, p_status);
end;
$$;
grant execute on function public.moderate_content(text, uuid, text) to authenticated;
revoke all on function public.moderate_content(text, uuid, text) from public, anon;

create or replace function public.review_community_report(
  p_report_id uuid,
  p_decision text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  report_row public.reports%rowtype;
begin
  if current_user_id is null or not public.is_heartspace_admin() then
    raise exception 'Not authorized';
  end if;
  if p_decision is null or p_decision not in ('dismiss', 'remove') then
    raise exception 'Invalid decision';
  end if;
  select * into report_row
  from public.reports
  where id = p_report_id and status = 'open'
  for update;
  if not found then
    raise exception 'Report is no longer open';
  end if;
  if p_decision = 'remove' then
    if report_row.target_type = 'post' then
      update public.community_posts set status = 'removed' where id = report_row.target_id;
    else
      update public.community_comments set status = 'removed' where id = report_row.target_id;
    end if;
  end if;
  update public.reports
  set status = case when p_decision = 'dismiss' then 'dismissed' else 'actioned' end,
      reviewed_by = current_user_id,
      reviewed_at = now()
  where id = report_row.id;
  insert into public.moderation_logs (moderator_id, target_type, target_id, action)
  values (
    current_user_id,
    'report',
    report_row.id,
    case when p_decision = 'dismiss' then 'dismissed' else 'removed_reported_content' end
  );
end;
$$;
grant execute on function public.review_community_report(uuid, text) to authenticated;
revoke all on function public.review_community_report(uuid, text) from public, anon;

alter table public.user_settings enable row level security;
alter table public.anonymous_identities enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.post_reactions enable row level security;
alter table public.bookmarks enable row level security;
alter table public.reports enable row level security;
alter table public.blocked_users enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_conversation_messages enable row level security;
alter table public.journal_entries enable row level security;
alter table public.mood_check_ins enable row level security;
alter table public.daily_prompts enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_users enable row level security;
alter table public.moderation_logs enable row level security;
alter table public.ai_request_limits enable row level security;
alter table public.community_action_limits enable row level security;

create policy "Users manage their settings" on public.user_settings
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users read their anonymous identity" on public.anonymous_identities
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Published posts are visible" on public.community_posts
  for select to anon, authenticated using (
    (status = 'published' and not public.is_blocked_author(author_id))
    or public.is_heartspace_admin()
  );
create policy "Users publish as themselves" on public.community_posts
  for insert to authenticated with check (author_id = (select auth.uid()));
create policy "Authors delete their posts" on public.community_posts
  for delete to authenticated using (author_id = (select auth.uid()) or public.is_heartspace_admin());
create policy "Authors edit their posts" on public.community_posts
  for update to authenticated using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));
create policy "Visible comments follow their post" on public.community_comments
  for select to anon, authenticated using (
    (status = 'published' and exists (
      select 1 from public.community_posts p where p.id = post_id and p.status = 'published'
    ) and not public.is_blocked_author(author_id)) or public.is_heartspace_admin()
  );
create policy "Users comment as themselves" on public.community_comments
  for insert to authenticated with check (
    author_id = (select auth.uid()) and exists (
      select 1 from public.community_posts p where p.id = post_id and p.status = 'published'
    )
  );
create policy "Authors delete their comments" on public.community_comments
  for delete to authenticated using (author_id = (select auth.uid()) or public.is_heartspace_admin());
create policy "Authors edit their comments" on public.community_comments
  for update to authenticated using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));
create policy "Users manage their reactions" on public.post_reactions
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Reaction counts visible" on public.post_reactions
  for select to anon, authenticated using (true);
create policy "Users manage their bookmarks" on public.bookmarks
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users create reports" on public.reports
  for insert to authenticated with check (
    reported_by = (select auth.uid()) and (
      (target_type = 'post' and exists (
        select 1 from public.community_posts p where p.id = target_id and p.status = 'published'
      )) or (target_type = 'comment' and exists (
        select 1 from public.community_comments c where c.id = target_id and c.status = 'published'
      ))
    )
  );
create policy "Admins review reports" on public.reports
  for select to authenticated using (public.is_heartspace_admin());
create policy "Admins update reports" on public.reports
  for update to authenticated using (public.is_heartspace_admin())
  with check (public.is_heartspace_admin());
create policy "Users manage their blocks" on public.blocked_users
  for all to authenticated using (blocker_id = (select auth.uid()))
  with check (blocker_id = (select auth.uid()));
create policy "Users manage their conversations" on public.ai_conversations
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Conversation ownership controls messages" on public.ai_conversation_messages
  for all to authenticated using (exists (
    select 1 from public.ai_conversations c
    where c.id = conversation_id and c.user_id = (select auth.uid())
  )) with check (exists (
    select 1 from public.ai_conversations c
    where c.id = conversation_id and c.user_id = (select auth.uid())
  ));
create policy "Users manage their journal" on public.journal_entries
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users manage their check-ins" on public.mood_check_ins
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Prompts are public" on public.daily_prompts
  for select to anon, authenticated using (true);
create policy "Users read their notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users update their notifications" on public.notifications
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users read their admin role" on public.admin_users
  for select to authenticated using (user_id = (select auth.uid()) or public.is_heartspace_admin());
create policy "Admins read moderation logs" on public.moderation_logs
  for select to authenticated using (public.is_heartspace_admin());

grant usage on schema public to anon, authenticated;
grant select (id, anonymous_name, category, body, content_warning, status, created_at) on public.community_posts to anon, authenticated;
grant insert (author_id, category, body, content_warning) on public.community_posts to authenticated;
grant update (category, body, content_warning) on public.community_posts to authenticated;
grant delete on public.community_posts to authenticated;
grant select (id, post_id, anonymous_name, parent_id, body, status, created_at) on public.community_comments to anon, authenticated;
grant insert (post_id, author_id, parent_id, body) on public.community_comments to authenticated;
grant update (body) on public.community_comments to authenticated;
grant delete on public.community_comments to authenticated;

grant select (id, post_id, reaction, created_at) on public.post_reactions to anon, authenticated;
grant delete on public.post_reactions to authenticated;
grant select (user_id, post_id, created_at) on public.bookmarks to authenticated;
grant delete on public.bookmarks to authenticated;
grant insert (reported_by, target_type, target_id, reason) on public.reports to authenticated;
grant select (id, target_type, target_id, reason, status, created_at) on public.reports to authenticated;
grant update (status, reviewed_by, reviewed_at) on public.reports to authenticated;

grant select, insert, update, delete on public.user_settings to authenticated;
grant select on public.anonymous_identities to authenticated;
grant select, insert, update, delete on public.journal_entries to authenticated;
grant select, insert, update, delete on public.mood_check_ins to authenticated;
grant select, insert, update, delete on public.ai_conversations to authenticated;
grant select, insert, update, delete on public.ai_conversation_messages to authenticated;
grant select, insert, delete on public.blocked_users to authenticated;
grant select, update on public.notifications to authenticated;
grant select (user_id, role, active) on public.admin_users to authenticated;
grant select on public.moderation_logs to authenticated;
grant select on public.daily_prompts to anon, authenticated;

revoke all on public.ai_request_limits from anon, authenticated;
