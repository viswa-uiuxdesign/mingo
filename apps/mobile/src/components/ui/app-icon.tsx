import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Ban,
  Bell,
  BellOff,
  Bookmark,
  BookOpen,
  Calendar,
  Camera,
  Car,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Coffee,
  Compass,
  Dumbbell,
  FileText,
  Flag,
  Gamepad2,
  Hand,
  Heart,
  HelpCircle,
  History,
  Hourglass,
  Image as ImageIcon,
  Info,
  Leaf,
  Lock,
  LogOut,
  Luggage,
  Mail,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Minus,
  MoreHorizontal,
  Mountain,
  Music,
  Palette,
  Pencil,
  Phone,
  Plus,
  Search,
  Send,
  Settings,
  Share,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  User,
  UserCheck,
  UserCircle,
  Users,
  UserX,
  Utensils,
  WifiOff,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';

/**
 * Cross-platform icon wrapper using crisp thin-stroke Lucide icons (1.65px)
 * matching Airbnb's refined outline iconography consistently across
 * iOS, Android, and Web.
 */
const ICON_MAP = {
  plus: Plus,
  minus: Minus,
  check: Check,
  'check.double': CheckCheck,
  clock: Clock,
  history: History,
  bookmark: Bookmark,
  'bookmark.fill': Bookmark,
  send: Send,
  photo: ImageIcon,
  'bell.slash': BellOff,
  'user.check': UserCheck,
  'user.x': UserX,
  xmark: X,
  'chevron.right': ChevronRight,
  'chevron.left': ChevronLeft,
  'chevron.down': ChevronDown,
  'arrow.up': ArrowUp,
  'arrow.down': ArrowDown,
  'xmark.circle.fill': XCircle,
  'exclamationmark.circle.fill': AlertCircle,
  'exclamationmark.triangle.fill': AlertTriangle,
  'checkmark.circle.fill': CheckCircle2,
  'checkmark.shield.fill': ShieldCheck,
  'wifi.slash': WifiOff,
  hourglass: Hourglass,
  sparkles: Sparkles,
  circle: Circle,
  'compass.drawing': Compass,
  magnifyingglass: Search,
  'slider.horizontal.3': SlidersHorizontal,
  safari: Compass,
  'safari.fill': Compass,
  heart: Heart,
  'heart.fill': Heart,
  'person.2': Users,
  'person.2.fill': Users,
  person: User,
  'person.fill': User,
  'person.crop.circle': UserCircle,
  calendar: Calendar,
  'cup.and.saucer.fill': Coffee,
  'cup.and.saucer': Coffee,
  'suitcase.fill': Luggage,
  suitcase: Luggage,
  'bubble.left.and.bubble.right.fill': MessageSquare,
  'bubble.left.and.bubble.right': MessageSquare,
  'camera.fill': Camera,
  location: MapPin,
  'location.fill': MapPin,
  bell: Bell,
  'bell.fill': Bell,
  'hand.raised': Hand,
  shield: Shield,
  'questionmark.circle': HelpCircle,
  envelope: Mail,
  phone: Phone,
  'star.fill': Star,
  'figure.hiking': Mountain,
  'music.note': Music,
  'fork.knife': Utensils,
  'figure.run': Dumbbell,
  paintpalette: Palette,
  book: BookOpen,
  leaf: Leaf,
  car: Car,
  'mountain.2': Mountain,
  camera: Camera,
  gamecontroller: Gamepad2,
  'square.and.arrow.up': Share,
  trash: Trash2,
  map: MapIcon,
  gearshape: Settings,
  flag: Flag,
  ban: Ban,
  ellipsis: MoreHorizontal,
  pencil: Pencil,
  lock: Lock,
  info: Info,
  'doc.text': FileText,
  logout: LogOut,
} as const satisfies Record<string, LucideIcon>;

const FILLED_NAMES = new Set<string>(['heart.fill', 'star.fill', 'bookmark.fill']);

export type AppIconName = keyof typeof ICON_MAP;

export interface AppIconProps {
  name: AppIconName;
  size?: number;
  tintColor?: string;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  style?: StyleProp<ViewStyle>;
}

const STROKE_MAP = {
  regular: 1.6,
  medium: 1.85,
  semibold: 2.1,
  bold: 2.35,
} as const;

export function AppIcon({
  name,
  size = 20,
  tintColor = '#222222',
  weight = 'regular',
  style,
}: AppIconProps) {
  const Icon = ICON_MAP[name];
  const isFilled = FILLED_NAMES.has(name);

  if (style) {
    return (
      <View style={style}>
        <Icon
          size={size}
          color={tintColor}
          fill={isFilled ? tintColor : 'none'}
          strokeWidth={STROKE_MAP[weight]}
        />
      </View>
    );
  }

  return (
    <Icon
      size={size}
      color={tintColor}
      fill={isFilled ? tintColor : 'none'}
      strokeWidth={STROKE_MAP[weight]}
    />
  );
}
