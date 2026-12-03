import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { isPlandayFeedUrl, parsePlandayIcal, shiftsInRange } from './parseIcal.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_BYTES = 1_500_000;
const MAX_RANGE_DAYS = 400;

type Body = {
  op?: string;
  household_id?: string;
  from?: string;
  to?: string;
  feed_url?: string;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnon = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !supabaseAnon || !serviceKey) {
      return json({ error: 'Planday is not configured' }, 500);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Unauthorized' }, 401);

    const asUser = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await asUser.auth.getUser();
    if (userError || !userData.user) return json({ error: 'Unauthorized' }, 401);
    const userId = userData.user.id;

    const body = await req.json().catch(() => null) as Body | null;
    const op = body?.op ?? 'list';
    const admin = createClient(supabaseUrl, serviceKey);

    if (op === 'status') {
      const { data, error } = await admin
        .from('member_shift_feeds')
        .select('user_id')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) return json({ error: error.message }, 500);
      return json({ connected: !!data });
    }

    if (op === 'remove') {
      const { error } = await admin.from('member_shift_feeds').delete().eq('user_id', userId);
      if (error) return json({ error: error.message }, 500);
      return json({ connected: false });
    }

    if (op === 'save') {
      const feedUrl = (body?.feed_url ?? '').trim();
      if (!isPlandayFeedUrl(feedUrl)) return json({ error: 'invalid_url' }, 400);
      const fetched = await fetchFeed(feedUrl);
      if (!fetched.ok) return json({ error: 'feed_unavailable' }, 400);
      const shifts = parsePlandayIcal(fetched.text);
      if (shifts.length === 0) return json({ error: 'feed_empty' }, 400);
      const { error } = await admin.from('member_shift_feeds').upsert({
        user_id: userId,
        feed_url: feedUrl,
        updated_at: new Date().toISOString(),
      });
      if (error) return json({ error: error.message }, 500);
      return json({ connected: true, count: shifts.length });
    }

    const householdId = body?.household_id ?? '';
    const from = body?.from ?? '';
    const to = body?.to ?? '';
    if (!householdId || !DATE.test(from) || !DATE.test(to) || from > to) {
      return json({ error: 'household_id, from and to are required' }, 400);
    }
    const span = (Date.parse(to) - Date.parse(from)) / 86400000;
    if (span > MAX_RANGE_DAYS) return json({ error: 'range' }, 400);

    const { data: membership, error: memberError } = await asUser
      .from('household_members')
      .select('id')
      .eq('household_id', householdId)
      .eq('user_id', userId)
      .eq('is_active', true)
      .maybeSingle();
    if (memberError) return json({ error: memberError.message }, 500);
    if (!membership) return json({ error: 'Forbidden' }, 403);

    const { data: people, error: peopleError } = await admin
      .from('household_members')
      .select('user_id, display_name')
      .eq('household_id', householdId)
      .eq('is_active', true);
    if (peopleError) return json({ error: peopleError.message }, 500);

    const members = (people ?? []).filter((person) => person.user_id);
    const userIds = members.map((person) => person.user_id as string);
    if (userIds.length === 0) return json({ blocks: [] });

    const { data: feeds, error: feedError } = await admin
      .from('member_shift_feeds')
      .select('user_id, feed_url')
      .in('user_id', userIds);
    if (feedError) return json({ error: feedError.message }, 500);

    const nameByUser = new Map(members.map((person) => [person.user_id as string, person.display_name as string]));
    const blocks = [];
    for (const feed of feeds ?? []) {
      if (!isPlandayFeedUrl(feed.feed_url)) continue;
      const fetched = await fetchFeed(feed.feed_url);
      if (!fetched.ok) continue;
      const name = nameByUser.get(feed.user_id) || '';
      for (const shift of shiftsInRange(parsePlandayIcal(fetched.text), from, to)) {
        blocks.push({
          id: shift.id,
          member_name: name,
          title: shift.title,
          event_date: shift.eventDate,
          end_date: shift.endDate,
          start_time: shift.startTime,
          end_time: shift.endTime,
          location: shift.location,
          category: shift.category,
        });
      }
    }
    blocks.sort((a, b) => (a.event_date + (a.start_time || '')).localeCompare(b.event_date + (b.start_time || '')));
    return json({ blocks });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Planday failed';
    return json({ error: message }, 500);
  }
});

async function fetchFeed(url: string): Promise<{ ok: true; text: string } | { ok: false }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      redirect: 'manual',
      signal: controller.signal,
      headers: { Accept: 'text/calendar' },
    });
    if (!response.ok) return { ok: false };
    const length = Number(response.headers.get('content-length') || '0');
    if (length > MAX_BYTES) return { ok: false };
    const text = await response.text();
    if (text.length > MAX_BYTES || !text.includes('BEGIN:VCALENDAR')) return { ok: false };
    return { ok: true, text };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
