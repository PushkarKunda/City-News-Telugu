/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  APP ICON REGISTRY — single source of truth
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *  Every icon in the app renders through this file. Change an entry in
 *  `ICONS` below and every screen / component that uses that name updates
 *  automatically.
 *
 *      <Icon name="search" size={20} color={colors.text} />
 *
 *  • `ICONS`        name → Lucide glyph (the line-icon set used app-wide)
 *  • `BRAND_ICONS`  name → FontAwesome brand mark (logos only)
 *  • `SOLID_NAMES`  base names that render filled instead of outlined
 *
 *  Adding a new icon:
 *    1. import the glyph from 'lucide-react-native'
 *    2. add `my-icon: MyIcon` to ICONS
 *    3. use <Icon name="my-icon" /> anywhere
 */
import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import FontAwesomeGlyphs from '@expo/vector-icons/FontAwesome';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpLeft,
  Award,
  Ban,
  BarChart3,
  Bell,
  BellOff,
  Bookmark,
  BookOpen,
  Briefcase,
  Calendar,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  CircleDot,
  CircleEllipsis,
  CircleUserRound,
  Clock,
  CloudDownload,
  CloudOff,
  CloudUpload,
  Coins,
  Compass,
  Cpu,
  Download,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  Film,
  Flag,
  Flame,
  FlaskConical,
  Flower2,
  Gamepad2,
  Gauge,
  Globe,
  Heart,
  HeartPulse,
  HelpCircle,
  History,
  Hourglass,
  House,
  Image,
  Inbox,
  Info,
  Languages,
  LayoutGrid,
  Leaf,
  Library,
  Link2,
  List,
  Loader2,
  LocateFixed,
  Lock,
  LogOut,
  Mail,
  Map,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  MessageCircleMore,
  MessagesSquare,
  Monitor,
  Moon,
  MoreHorizontal,
  Music,
  Navigation,
  Navigation2,
  Newspaper,
  Paintbrush,
  Palette,
  Pause,
  Pencil,
  Phone,
  Play,
  PlayCircle,
  Plus,
  RefreshCw,
  Save,
  School,
  Search,
  Send,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  Sparkles,
  Square,
  SquarePen,
  Star,
  Tag,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Trees,
  TrendingUp,
  Trophy,
  Type,
  Upload,
  User,
  UserPlus,
  Users,
  Utensils,
  VideoOff,
  Volleyball,
  Volume2,
  VolumeX,
  X,
  XCircle,
  Zap,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';

// ─── Glyph registry ──────────────────────────────────────────────────────────
// Edit a value here to change that icon across the whole app.
export const ICONS = {
  account: CircleUserRound,
  add: Plus,
  albums: Library,
  'alert-circle': AlertCircle,
  'alert-circle-outline': AlertCircle,
  'alert-circle-sharp': AlertCircle,
  apps: LayoutGrid,
  'apps-outline': LayoutGrid,
  'arrow-back': ArrowLeft,
  'arrow-back-outline': ArrowLeft,
  'arrow-down': ArrowDown,
  'arrow-downward': ArrowDown,
  'arrow-forward': ArrowRight,
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  'arrow-up': ArrowUp,
  'arrow-up-left': ArrowUpLeft,
  article: Newspaper,
  award: Award,
  ban: Ban,
  'ban-outline': Ban,
  'bar-chart': BarChart3,
  'bar-chart-2': BarChart3,
  'basketball-outline': Volleyball,
  bell: Bell,
  'bell-outline': Bell,
  'book-outline': BookOpen,
  bookmark: Bookmark,
  'bookmark-border': Bookmark,
  'bookmark-outline': Bookmark,
  'bookmark-sharp': Bookmark,
  briefcase: Briefcase,
  'briefcase-outline': Briefcase,
  'brush-outline': Paintbrush,
  business: Briefcase,
  calendar: Calendar,
  'calendar-outline': Calendar,
  'call-outline': Phone,
  camera: Camera,
  'camera-outline': Camera,
  campaign: Megaphone,
  cancel: XCircle,
  car: Car,
  'chat-bubble-outline': MessageCircle,
  chatbubble: MessageCircle,
  'chatbubble-ellipses-outline': MessageCircleMore,
  'chatbubble-outline': MessageCircle,
  chatbubbles: MessagesSquare,
  'chatbubbles-outline': MessagesSquare,
  check: Check,
  'check-circle': CheckCircle2,
  checkmark: Check,
  'checkmark-circle': CheckCircle2,
  'checkmark-circle-outline': CheckCircle2,
  'checkmark-sharp': Check,
  'chevron-back': ChevronLeft,
  'chevron-down': ChevronDown,
  'chevron-forward': ChevronRight,
  'chevron-right': ChevronRight,
  'chevron-up': ChevronUp,
  clock: Clock,
  close: X,
  'close-circle': XCircle,
  'close-circle-outline': XCircle,
  'cloud-done': CloudDownload,
  'cloud-download-outline': CloudDownload,
  'cloud-off': CloudOff,
  'cloud-offline': CloudOff,
  'cloud-offline-outline': CloudOff,
  'cloud-upload': CloudUpload,
  'cloud-upload-outline': CloudUpload,
  coins: Coins,
  'color-palette-outline': Palette,
  compass: Compass,
  'create-outline': SquarePen,
  document: FileText,
  'document-text': FileText,
  'document-text-outline': FileText,
  'dots-horizontal': MoreHorizontal,
  download: Download,
  'download-outline': Download,
  'dynamic-feed': MessagesSquare,
  edit: Pencil,
  'ellipsis-horizontal': MoreHorizontal,
  'ellipsis-horizontal-circle-outline': CircleEllipsis,
  'exit-outline': LogOut,
  explore: Compass,
  'external-link': ExternalLink,
  eye: Eye,
  'eye-off': EyeOff,
  'eye-off-outline': EyeOff,
  'eye-outline': Eye,
  'file-text': FileText,
  film: Film,
  'film-outline': Film,
  flag: Flag,
  'flag-outline': Flag,
  'flame-outline': Flame,
  'flask-outline': FlaskConical,
  flower: Flower2,
  football: Volleyball,
  'game-controller-outline': Gamepad2,
  globe: Globe,
  'grid-outline': LayoutGrid,
  'grid-view': LayoutGrid,
  'hardware-chip': Cpu,
  heart: Heart,
  'heart-outline': Heart,
  'heart-sharp': Heart,
  'help-circle': HelpCircle,
  'help-circle-outline': HelpCircle,
  history: History,
  home: House,
  'home-outline': House,
  'hourglass-empty': Hourglass,
  'hourglass-top': Hourglass,
  image: Image,
  'image-outline': Image,
  inbox: Inbox,
  info: Info,
  information: Info,
  'information-circle': Info,
  'information-circle-outline': Info,
  'keyboard-arrow-down': ChevronDown,
  language: Languages,
  'language-outline': Languages,
  leaf: Leaf,
  link: Link2,
  'link-outline': Link2,
  list: List,
  loading: Loader2,
  'locate-outline': LocateFixed,
  location: MapPin,
  'location-on': MapPin,
  'location-outline': MapPin,
  'location-sharp': MapPin,
  lock: Lock,
  'lock-closed-outline': Lock,
  'log-out': LogOut,
  'log-out-outline': LogOut,
  logout: LogOut,
  mail: Mail,
  'mail-outline': Mail,
  'map-outline': Map,
  'map-pin': MapPin,
  medkit: HeartPulse,
  'megaphone-outline': Megaphone,
  menu: Menu,
  'message-text': MessageCircle,
  'message-text-outline': MessageCircle,
  monitor: Monitor,
  moon: Moon,
  'moon-outline': Moon,
  'more-horiz': MoreHorizontal,
  'more-horizontal': MoreHorizontal,
  music: Music,
  'navigate-circle-outline': Navigation2,
  'near-me': Navigation,
  news: Newspaper,
  newspaper: Newspaper,
  'newspaper-outline': Newspaper,
  notifications: Bell,
  'notifications-none': Bell,
  'notifications-off-outline': BellOff,
  'notifications-outline': Bell,
  'open-outline': ExternalLink,
  park: Trees,
  pause: Pause,
  pencil: Pencil,
  'people-outline': Users,
  person: User,
  'person-add': UserPlus,
  'person-add-outline': UserPlus,
  'person-circle-outline': CircleUserRound,
  phone: Phone,
  place: MapPin,
  play: Play,
  'play-circle-outline': PlayCircle,
  plus: Plus,
  pricetag: Tag,
  'radio-button-off': Circle,
  'radio-button-on': CircleDot,
  refresh: RefreshCw,
  'refresh-outline': RefreshCw,
  'restaurant-outline': Utensils,
  save: Save,
  schedule: Clock,
  school: School,
  'school-outline': School,
  search: Search,
  'search-outline': Search,
  send: Send,
  settings: Settings,
  'settings-outline': Settings,
  share: Share2,
  'share-2': Share2,
  'share-social-outline': Share2,
  'share-variant': Share2,
  shield: Shield,
  'shield-checkmark': ShieldCheck,
  'shield-checkmark-outline': ShieldCheck,
  'shield-outline': Shield,
  sparkles: Sparkles,
  'speedometer-outline': Gauge,
  star: Star,
  'star-outline': Star,
  stop: Square,
  tennisball: CircleDot,
  'text-outline': Type,
  'thumb-up': ThumbsUp,
  'thumb-up-off-alt': ThumbsDown,
  'thumb-up-outline': ThumbsUp,
  'time-outline': Clock,
  'trash-2': Trash2,
  'trash-outline': Trash2,
  'trending-up': TrendingUp,
  'trending-up-outline': TrendingUp,
  'trophy-outline': Trophy,
  upload: Upload,
  user: User,
  users: Users,
  'videocam-off-outline': VideoOff,
  visibility: Eye,
  'visibility-off': EyeOff,
  'volume-2': Volume2,
  'volume-high': Volume2,
  'volume-mute': VolumeX,
  'volume-x': VolumeX,
  warning: AlertTriangle,
  'warning-outline': AlertTriangle,
  x: X,
  'x-circle': XCircle,
  zap: Zap,
} as const;

export type IconName = keyof typeof ICONS;

// ─── Brand marks ─────────────────────────────────────────────────────────────
// Lucide intentionally ships no logos, so these few use FontAwesome.
export const BRAND_ICONS = {
  'logo-google': 'google',
  'logo-facebook': 'facebook',
  'logo-instagram': 'instagram',
  'logo-linkedin': 'linkedin',
  'logo-telegram': 'telegram',
  'logo-twitter': 'twitter',
  'logo-whatsapp': 'whatsapp',
  'logo-youtube': 'youtube',
  google: 'google',
  facebook: 'facebook',
  instagram: 'instagram',
  linkedin: 'linkedin',
  telegram: 'telegram',
  twitter: 'twitter',
  whatsapp: 'whatsapp',
  youtube: 'youtube',
} as const;

export type BrandIconName = keyof typeof BRAND_ICONS;

/** Autocompletes known names while still accepting dynamic strings from data. */
export type IconNameInput = IconName | BrandIconName | (string & {});

/** Base names that look better as a solid shape (liked heart, saved bookmark). */
const SOLID_NAMES = new Set<string>(['heart', 'bookmark', 'star', 'play']);

const FALLBACK: LucideIcon = Circle;

export interface IconProps {
  name: IconNameInput;
  size?: number | string;
  color?: string;
  style?: StyleProp<ViewStyle>;
  strokeWidth?: number;
  /** Force a fill colour (`'none'` forces outline). Solid names auto-fill. */
  fill?: string;
}

/** Resolve the Lucide glyph for a registry name. */
export function getIconGlyph(name: string): LucideIcon {
  return (ICONS as Record<string, LucideIcon>)[name] ?? FALLBACK;
}

export function Icon({
  name,
  size = 24,
  color = '#000000',
  style,
  strokeWidth = 2,
  fill,
}: IconProps) {
  const brandName = (BRAND_ICONS as Record<string, string>)[name];
  if (brandName) {
    return (
      <FontAwesomeGlyphs
        name={brandName as React.ComponentProps<typeof FontAwesomeGlyphs>['name']}
        size={typeof size === 'number' ? size : parseFloat(String(size))}
        color={color}
        style={style as never}
      />
    );
  }

  const Glyph = getIconGlyph(name);
  const shouldFill = fill !== undefined
    ? fill !== 'none'
    : !name.endsWith('-outline') && SOLID_NAMES.has(name);

  return (
    <Glyph
      size={size}
      color={color}
      style={style}
      strokeWidth={strokeWidth}
      fill={shouldFill ? color : 'none'}
    />
  );
}

export default Icon;
