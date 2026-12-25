import {
  AlertTriangle,
  BedDouble,
  Bike,
  BookOpen,
  BriefcaseBusiness,
  ClipboardList,
  Coffee,
  Flag,
  Handshake,
  Heart,
  MoreHorizontal,
  Mountain,
  PartyPopper,
  Plane,
  Salad,
  ShoppingBag,
  Sun,
  Target,
  Ticket,
  Umbrella,
  User,
  Users,
  UsersRound,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';

const ICONS: Record<string, LucideIcon> = {
  couple: Heart,
  work: BriefcaseBusiness,
  social: Users,
  celebration: PartyPopper,
  important: AlertTriangle,
  travel: Plane,
  school: BookOpen,
  meeting: Handshake,
  production: BriefcaseBusiness,
  development: Target,
  admin: ClipboardList,
  personal: User,
  client: UsersRound,
  deadline: Flag,
  focus: Target,
  beach: Umbrella,
  breakfast: Coffee,
  lunch: Salad,
  dinner: UtensilsCrossed,
  hotel: BedDouble,
  outing: Mountain,
  activity: Bike,
  relaxation: Sun,
  shopping: ShoppingBag,
  practical: Ticket,
  other: MoreHorizontal,
};

export function CategoryGlyph({ category, color, size = 12 }: { category: string | null | undefined; color: string; size?: number }) {
  const Icon = ICONS[category ?? 'other'] ?? MoreHorizontal;
  return <Icon size={size} color={color} strokeWidth={2.2} />;
}

export function BriefcaseGlyph({ color, size = 12 }: { color: string; size?: number }) {
  return <BriefcaseBusiness size={size} color={color} strokeWidth={2.2} />;
}
