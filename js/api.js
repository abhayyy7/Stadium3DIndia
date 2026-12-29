import { STADIUMS, STADIUM_BY_ID } from './stadiums/index.js';
import { getSupabase, isSupabaseConfigured } from './supabase-client.js';

/**
 * Fallback sample matches when Supabase keys are not yet configured locally.
 * Matches supabase/migrations/003_seed.sql so the UI can be previewed immediately.
 */
function getLocalFallbackMatches() {
  return [
    { id: 'wankhede-m1', stadium_id: 'wankhede', title: 'Mumbai vs Chennai — T20 Night Clash', team_home: 'Mumbai', team_away: 'Chennai', format: 'T20', match_date: '2027-04-18T14:00:00Z', status: 'upcoming' },
    { id: 'wankhede-m2', stadium_id: 'wankhede', title: 'Mumbai vs Bengaluru — Marine Drive Derby', team_home: 'Mumbai', team_away: 'Bengaluru', format: 'T20', match_date: '2027-04-29T14:00:00Z', status: 'upcoming' },
    { id: 'eden-m1', stadium_id: 'eden-gardens', title: 'Kolkata vs Bengaluru — Evening Thriller', team_home: 'Kolkata', team_away: 'Bengaluru', format: 'T20', match_date: '2027-04-26T14:00:00Z', status: 'upcoming' },
    { id: 'eden-m2', stadium_id: 'eden-gardens', title: 'Kolkata vs Mumbai — Eastern Classic', team_home: 'Kolkata', team_away: 'Mumbai', format: 'T20', match_date: '2027-05-05T14:00:00Z', status: 'upcoming' },
    { id: 'modi-m1', stadium_id: 'narendra-modi', title: 'Gujarat vs Hyderabad — Grand Finale Preview', team_home: 'Gujarat', team_away: 'Hyderabad', format: 'T20', match_date: '2027-05-03T14:00:00Z', status: 'upcoming' },
    { id: 'modi-m2', stadium_id: 'narendra-modi', title: 'India vs Australia — ODI Series Opener', team_home: 'India', team_away: 'Australia', format: 'ODI', match_date: '2027-05-16T08:00:00Z', status: 'upcoming' },
    { id: 'chinnaswamy-m1', stadium_id: 'chinnaswamy', title: 'Bengaluru vs Mumbai — Garden City Clash', team_home: 'Bengaluru', team_away: 'Mumbai', format: 'T20', match_date: '2027-04-23T14:00:00Z', status: 'upcoming' },
    { id: 'chinnaswamy-m2', stadium_id: 'chinnaswamy', title: 'Bengaluru vs Chennai — Southern Showdown', team_home: 'Bengaluru', team_away: 'Chennai', format: 'T20', match_date: '2027-05-09T14:00:00Z', status: 'upcoming' }
  ].map((m) => {
    const st = STADIUM_BY_ID[m.stadium_id];
    return {
      ...m,
      stadium: {
        id: st.id,
        name: st.name,
        short_name: st.shortName,
        city: st.city,
        capacity: st.capacity
      },
      min_price: Math.min(...st.stands.map((s) => s.price)),
      booked_count: 0
    };
  });
}

/**
 * Fetch upcoming/live matches with stadium info, min stand price, and booked count.
 */
export async function fetchMatches({ includeAll = false } = {}) {
  const sb = getSupabase();
  if (!sb) {
    return { matches: getLocalFallbackMatches(), fromDatabase: false };
  }

  let query = sb
    .from('matches')
    .select('id, stadium_id, title, team_home, team_away, format, match_date, status, stadiums(id, name, short_name, city, capacity)')
    .order('match_date', { ascending: true });

  if (!includeAll) {
    query = query.in('status', ['upcoming', 'live']);
  }

  const [{ data: matchRows, error: matchErr }, { data: standRows }, { data: bookedRows }] = await Promise.all([
    query,
    sb.from('stands').select('stadium_id, price'),
    sb.from('booked_seats').select('match_id, seat_id')
  ]);

  if (matchErr || !matchRows) {
    throw matchErr || new Error('Failed to load matches from database.');
  }

  const minPriceByStadium = {};
  for (const row of standRows || []) {
    if (!(row.stadium_id in minPriceByStadium) || row.price < minPriceByStadium[row.stadium_id]) {
      minPriceByStadium[row.stadium_id] = row.price;
    }
  }

  const bookedCountByMatch = {};
  for (const row of bookedRows || []) {
    bookedCountByMatch[row.match_id] = (bookedCountByMatch[row.match_id] || 0) + 1;
  }

  const matches = matchRows.map((m) => ({
    ...m,
    stadium: m.stadiums || {
      id: m.stadium_id,
      name: STADIUM_BY_ID[m.stadium_id]?.name || m.stadium_id,
      short_name: STADIUM_BY_ID[m.stadium_id]?.shortName || m.stadium_id,
      city: STADIUM_BY_ID[m.stadium_id]?.city || '',
      capacity: STADIUM_BY_ID[m.stadium_id]?.capacity || 0
    },
    min_price: minPriceByStadium[m.stadium_id] ?? 0,
    booked_count: bookedCountByMatch[m.id] || 0
  }));

  return { matches, fromDatabase: true };
}

/**
 * Fetch a single match, its authoritative stand prices, and live booked seat IDs.
 */
export async function fetchMatchDetail(matchId) {
  const sb = getSupabase();
  if (!sb) {
    const fallback = getLocalFallbackMatches().find((m) => m.id === matchId) || getLocalFallbackMatches()[0];
    const st = STADIUM_BY_ID[fallback.stadium_id];
    return {
      match: fallback,
      stands: st.stands.map((s) => ({
        id: s.id,
        stadium_id: st.id,
        name: s.name,
        tier: s.tier,
        price: s.price,
        color: s.color,
        rows: s.rows,
        seats_per_row: s.seatsPerRow,
        has_roof: s.hasRoof
      })),
      bookedSeatIds: new Set(),
      fromDatabase: false
    };
  }

  const { data: match, error: matchErr } = await sb
    .from('matches')
    .select('id, stadium_id, title, team_home, team_away, format, match_date, status, stadiums(id, name, short_name, city, capacity, established, description)')
    .eq('id', matchId)
    .maybeSingle();

  if (matchErr || !match) {
    throw matchErr || new Error('Match not found.');
  }

  const [{ data: stands, error: standsErr }, { data: booked, error: bookedErr }] = await Promise.all([
    sb
      .from('stands')
      .select('id, stadium_id, name, tier, price, color, rows, seats_per_row, has_roof, sort_order')
      .eq('stadium_id', match.stadium_id)
      .order('sort_order', { ascending: true }),
    sb
      .from('booked_seats')
      .select('seat_id')
      .eq('match_id', match.id)
  ]);

  if (standsErr) throw standsErr;
  if (bookedErr) throw bookedErr;

  return {
    match: {
      ...match,
      stadium: match.stadiums
    },
    stands: stands || [],
    bookedSeatIds: new Set((booked || []).map((b) => b.seat_id)),
    fromDatabase: true
  };
}

/**
 * Subscribe to live booked_seats changes for a match via Supabase Realtime.
 * Returns an unsubscribe function.
 */
export function subscribeToBookedSeats(matchId, onChange) {
  const sb = getSupabase();
  if (!sb || !matchId) return () => {};

  const channel = sb
    .channel(`booked-seats-${matchId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'booked_seats',
        filter: `match_id=eq.${matchId}`
      },
      (payload) => onChange(payload)
    )
    .subscribe();

  return () => {
    sb.removeChannel(channel);
  };
}

export function getStadiumList() {
  return STADIUMS;
}

export function formatMatchDate(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return d.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata'
  }) + ' IST';
}

export { isSupabaseConfigured };
