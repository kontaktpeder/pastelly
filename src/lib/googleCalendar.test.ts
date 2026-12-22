import { describe, expect, it } from 'vitest';
import { activeMemberQuery } from '../../supabase/functions/google-calendar/googleCalendar';

describe('google calendar membership checks', () => {
  it('requires active household membership for service-role sync queries', () => {
    const calls: Array<[string, unknown]> = [];
    const query = {
      eq(column: string, value: unknown) {
        calls.push([column, value]);
        return this;
      },
    };
    const admin = {
      from(table: string) {
        calls.push(['table', table]);
        return {
          select(columns: string) {
            calls.push(['select', columns]);
            return query;
          },
        };
      },
    };

    expect(activeMemberQuery(admin, 'user-1', 'household-1', 'id, timezone')).toBe(query);
    expect(calls).toEqual([
      ['table', 'household_members'],
      ['select', 'id, timezone'],
      ['user_id', 'user-1'],
      ['household_id', 'household-1'],
      ['is_active', true],
    ]);
  });
});
