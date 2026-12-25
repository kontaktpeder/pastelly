export type Household = {
  id: string;
  name: string;
  kind: string;
  locale: string;
  show_in_other_calendars: boolean;
};

export type HouseholdMember = {
  id: string;
  household_id: string;
  user_id: string | null;
  role: string;
  display_name: string;
  color_token: string;
  is_active: boolean;
  avatar_url: string | null;
  show_in_other_calendars: boolean;
  category_color_map?: Record<string, string> | null;
  created_at?: string;
};

export type CalendarMembership = HouseholdMember & {
  household: Household;
};

export type CalendarEvent = {
  id: string;
  household_id: string;
  owner_member_id: string;
  title: string;
  event_date: string;
  end_date: string | null;
  day_part: string;
  day_part_start: string | null;
  day_part_end: string | null;
  start_time: string | null;
  end_time: string | null;
  visibility_type: string;
  location: string | null;
  notes: string | null;
  category: string;
  category_label_override: string | null;
  hide_from_other_calendars: boolean;
};

export type ListItem = {
  id: string;
  household_id: string;
  item_date: string;
  title: string;
  is_checked: boolean;
  sort_order: number;
  owner_member_id: string | null;
};

export type VisibilityType = 'all_members' | 'private' | 'selected_members';
