// ── CHURCH CONFIG — update these ──
export const CHURCH = {
  name: "Everlasting Hills Church",
  address: "14, Obe street, beside BOVAS filling station, Kongi, Bodija Ibadan.",
  lat: 7.3775,
  lng: 3.9470,
  youtubeUrl: "https://youtube.com/@everlastinghillschurch?si=3ftJeVz2a6F7Hu3g",
  phone: "+234 706 872 7719",
  email: "info@everlastinghills.org",
  whatsappUrl: "https://wa.me/2347068727719",
};

export const SERVICES = {
  sunday: {
    day: 0,
    startH: 9,  startM: 0,
    endH: 12,   endM: 0,
    liveStartH: 8, liveStartM: 45,
  },
  wednesday: {
    day: 3,
    startH: 17, startM: 30,
    endH: 20,   endM: 0,
    liveStartH: 17, liveStartM: 15,
  },
};

// ── Types ──
export type TravelMode = "driving" | "walking" | "transit";


export interface RouteInfo {
  distance: string;
  duration: string;
  mode: TravelMode;
}


// Admin merged into Admin Head (same level, church-wide). ADMIN is legacy, kept so existing grants work; use ADMIN_HEAD.
const LEVELS = {
  VISITOR: 0,
  MEMBER: 1,
  UNIT_LEAD: 2,
  HEAD_USHER: 3,
  FINANCE_HEAD: 3,
  FIRST_TIMER_CONTACT: 3,
  MARRIAGE_MINISTRY: 3,
  HOD: 4,
  ADMIN_HEAD: 6,
  ADMIN: 6,
  PASTOR: 7,
  SUPER_ADMIN: 8,
} as const;

/** Every role, by level; the keys of LEVELS are the role names. */
export type UserRole = keyof typeof LEVELS;

const CHURCH_WIDE_ROLES = new Set<UserRole>(["ADMIN", "ADMIN_HEAD", "PASTOR", "SUPER_ADMIN"]);
const LATERAL_ROLES = new Set<UserRole>(["HOD", "HEAD_USHER", "FIRST_TIMER_CONTACT", "MARRIAGE_MINISTRY"]);

export function hasMinRole(userRole: UserRole, minRole: UserRole): boolean {
  // Finance visibility does NOT follow the normal "any church-wide role passes a lateral gate"
  // rule — only Pastor and Finance Head get through; even Admin, Admin Head and Super Admin are excluded.
  if (minRole === "FINANCE_HEAD") {
    return userRole === "FINANCE_HEAD" || userRole === "PASTOR";
  }
  if (LATERAL_ROLES.has(minRole)) {
    return userRole === minRole || CHURCH_WIDE_ROLES.has(userRole);
  }
  if (LATERAL_ROLES.has(userRole)) {
    return minRole === "MEMBER" || minRole === "VISITOR";
  }
  return (LEVELS[userRole] ?? 0) >= (LEVELS[minRole] ?? 0);
}

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Admin",
  PASTOR: "Pastor",
  ADMIN: "Admin Head",
  ADMIN_HEAD: "Admin Head",
  HOD: "Head of Department",
  HEAD_USHER: "Head Usher",
  FINANCE_HEAD: "Finance Head",
  FIRST_TIMER_CONTACT: "Guest Care Coordinator",
  MARRIAGE_MINISTRY: "Marriage Ministry",
  UNIT_LEAD: "Unit Lead",
  MEMBER: "Member",
  VISITOR: "Visitor",
};

export const ROLE_BADGE_CLASS: Record<UserRole, string> = {
  SUPER_ADMIN: "bg-purple-500/20 text-purple-300 border border-purple-500/30",
  PASTOR: "bg-amber-500/20 text-amber-300 border border-amber-500/30",
  ADMIN: "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30",
  ADMIN_HEAD: "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30",
  HOD: "bg-teal-500/20 text-teal-300 border border-teal-500/30",
  HEAD_USHER: "bg-rose-500/20 text-rose-300 border border-rose-500/30",
  FINANCE_HEAD: "bg-green-500/20 text-green-300 border border-green-500/30",
  FIRST_TIMER_CONTACT: "bg-sky-500/20 text-sky-300 border border-sky-500/30",
  MARRIAGE_MINISTRY: "bg-pink-500/20 text-pink-300 border border-pink-500/30",
  UNIT_LEAD: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
  MEMBER: "bg-white/10 text-white/70 border border-white/10",
  VISITOR: "bg-white/10 text-white/70 border border-white/10",
};

import {
  PanelsTopLeft, LayoutDashboard,
  User, CheckCircle,
  Heart, MessageSquare,
  Users,
  UserPlus,
  Calendar,
  ClipboardList,
  CalendarDays,
  CalendarRange,
  Megaphone,
  Package,
  Network,
  BookOpen,
  DollarSign,
  BarChart3,
  Shield,
  Lock,
  Mail,
  TrendingUp,
  FileText,
  Activity,
  Tally5,
  Building2,
  School,
  Compass,
  Users2,
  Wifi, CalendarClock, Repeat,
  BookMarked, Newspaper,
  UserCog,
  Library,
  HandCoins, Landmark, HandHeart,
  UsersRound,
  CalendarHeart, Clock, Filter, Gift, UserCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { COUPLE_NAV_ITEM, MARRIAGE_NAV } from "./nav-marriage";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  minRole: UserRole;
  maxRole?: UserRole;
  /** firstTimerApprovals: only people who decide first-timer approvals (admins, pastors, the team leads of units that take first-timers). leader: anyone holding a role beyond member. */
  requiresAccess?: "unitLead" | "unitMember" | "audioProduction" | "firstTimerApprovals" | "marriage" | "marriageStaff" | "couple" | "pledgeLeader" | "leader";
  dynamicUnits?: "lead" | "member";
};

export type NavGroup = {
  section: string | null;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    section: null,
    items: [
      { label: "Home",            href: "/dashboard/admin",            icon: LayoutDashboard, minRole: "ADMIN" },
      { label: "Welfare Requests", href: "/dashboard/welfare",         icon: HandHeart,       minRole: "ADMIN" },
      { label: "Testimonials",    href: "/dashboard/testimonies",     icon: MessageSquare,   minRole: "ADMIN" },
      { label: "Questions",       href: "/dashboard/questions",       icon: MessageSquare,   minRole: "ADMIN" },
    ],
  },
  {
    section: "My Unit",
    items: [
      { label: "My Unit", href: "/dashboard/unit-lead", icon: Users, minRole: "UNIT_LEAD", requiresAccess: "unitLead", dynamicUnits: "lead" },
      { label: "Service Plan", href: "/dashboard/service-readiness", icon: ClipboardList, minRole: "UNIT_LEAD", requiresAccess: "unitLead" },
    ],
  },
  {
    section: "My Department",
    items: [
      { label: "My Department", href: "/dashboard/my-department", icon: Building2, minRole: "HOD" },
      { label: "Reports", href: "/dashboard/my-department/reports", icon: FileText, minRole: "ADMIN_HEAD" },
    ],
  },
  {
    section: "First Timers",
    items: [
      { label: "Welcome queue", href: "/dashboard/first-timers", icon: HandHeart, minRole: "FIRST_TIMER_CONTACT" },
      { label: "First-timer overview", href: "/dashboard/follow-up/overview", icon: CalendarRange, minRole: "FIRST_TIMER_CONTACT" },
      { label: "Approvals", href: "/dashboard/follow-up/approvals", icon: CheckCircle, minRole: "UNIT_LEAD", requiresAccess: "firstTimerApprovals" },
      { label: "Newcomer funnel", href: "/dashboard/admin/first-timers/funnel", icon: Filter, minRole: "ADMIN" },
      { label: "Leader feedback", href: "/dashboard/first-timers/leader-feedback", icon: MessageSquare, minRole: "SUPER_ADMIN" },
    ],
  },
  {
    section: "Administration",
    items: [
      { label: "People",        href: "/dashboard/admin/members",       icon: Users,         minRole: "ADMIN" },
      { label: "First Timers",  href: "/dashboard/admin/first-timers",  icon: UserPlus,      minRole: "ADMIN" },
      { label: "Follow-up routing", href: "/dashboard/admin/follow-up-routing", icon: Network, minRole: "ADMIN" },
      { label: "Check-ups",     href: "/dashboard/admin/check-ups",     icon: UserCheck,     minRole: "ADMIN" },
      { label: "Service Teams", href: "/dashboard/admin/service-teams", icon: UserCog,       minRole: "ADMIN" },
      { label: "Service Readiness", href: "/dashboard/admin/service-readiness", icon: CheckCircle, minRole: "ADMIN_HEAD" },
      { label: "Bible Reading", href: "/dashboard/admin/reading",       icon: BookMarked,    minRole: "ADMIN" },
      { label: "Pledges",       href: "/dashboard/admin/pledges",       icon: HandCoins,     minRole: "ADMIN" },
      { label: "Leaders' pledges", href: "/dashboard/giving/pledges", icon: Landmark, minRole: "ADMIN" },
      { label: "Prayer Watch",  href: "/dashboard/admin/prayer-watch",  icon: Clock,      minRole: "ADMIN" },
      { label: "Finance",       href: "/dashboard/admin/finance",       icon: DollarSign,    minRole: "FINANCE_HEAD" },
      { label: "Online Audience", href: "/dashboard/admin/online-audience", icon: Wifi, minRole: "ADMIN" },
      { label: "Services",      href: "/dashboard/admin/services",      icon: Calendar,      minRole: "ADMIN" },
      { label: "Attendance",    href: "/dashboard/admin/attendance",    icon: ClipboardList, minRole: "ADMIN" },
      { label: "Events",        href: "/dashboard/admin/events",        icon: CalendarDays,  minRole: "ADMIN" },
      { label: "Picnic & Gift Exchange", href: "/dashboard/admin/gift-exchange", icon: Gift, minRole: "ADMIN" },
      { label: "Programs",      href: "/dashboard/admin/programs",      icon: Repeat,        minRole: "ADMIN" },
      { label: "Calendar",      href: "/dashboard/admin/calendar",      icon: CalendarRange, minRole: "ADMIN" },
      { label: "Usher",         href: "/dashboard/admin/usher",         icon: Tally5,        minRole: "HEAD_USHER" },
      { label: "Announcements", href: "/dashboard/admin/announcements", icon: Megaphone,     minRole: "ADMIN" },
      { label: "Books",         href: "/dashboard/admin/books",         icon: Library,       minRole: "ADMIN" },
      { label: "Emails",        href: "/dashboard/admin/emails",        icon: Mail,          minRole: "ADMIN" },
      { label: "Inventory",     href: "/dashboard/admin/inventory",     icon: Package,       minRole: "ADMIN" },
      { label: "Departments",   href: "/dashboard/admin/departments",   icon: Building2,     minRole: "ADMIN" },
      { label: "Roles",         href: "/dashboard/admin/roles",         icon: Shield,        minRole: "ADMIN" },
      { label: "Permissions",   href: "/dashboard/admin/permissions",   icon: Lock,          minRole: "SUPER_ADMIN" },
      { label: "Classes",       href: "/dashboard/admin/classes",       icon: School,        minRole: "ADMIN" },
      { label: "Home Cell",     href: "/dashboard/admin/home-cell",     icon: Compass,       minRole: "ADMIN" },
      { label: "Public Site (CMS)", href: "/dashboard/cms",          icon: PanelsTopLeft, minRole: "PASTOR" },
    ],
  },
  {
    section: "Analytics",
    items: [
      { label: "Attendance",    href: "/dashboard/analytics/attendance",    icon: ClipboardList, minRole: "ADMIN" },
      { label: "Growth",        href: "/dashboard/analytics/growth",        icon: TrendingUp,    minRole: "ADMIN" },
      { label: "First Timers",  href: "/dashboard/analytics/first-timers",  icon: UserPlus,      minRole: "ADMIN" },
     //{ label: "Departments",   href: "/dashboard/analytics/departments",   icon: Network,       minRole: "UNIT_LEAD" },
     // { label: "Engagement",    href: "/dashboard/analytics/engagement",    icon: Activity,      minRole: "PASTOR" },
     // { label: "Giving",        href: "/dashboard/analytics/giving",        icon: DollarSign,    minRole: "PASTOR" },
    ],
  },
  {
    section: "Pastoral",
    items: [
      { label: "Prayer Requests",   href: "/dashboard/prayer-requests",           icon: Heart,          minRole: "ADMIN" },
      { label: "Sermons",           href: "/dashboard/pastor/sermons",            icon: BookOpen,       minRole: "MEMBER", requiresAccess: "audioProduction" },
      { label: "Sermon Analytics",  href: "/dashboard/pastor/sermons/analytics",  icon: BarChart3,      minRole: "PASTOR", requiresAccess: "audioProduction" },
      { label: "Reports",           href: "/dashboard/pastor/reports",            icon: FileText,       minRole: "PASTOR" },
      { label: "One-on-One",        href: "/dashboard/one-on-one/manage",         icon: CalendarHeart,  minRole: "PASTOR" },
    ],
  },
  {
    ...MARRIAGE_NAV,
  },
  {
    section: "System",
    items: [
      { label: "Audit Log", href: "/dashboard/audit-log", icon: Shield, minRole: "SUPER_ADMIN" },
    ],
  },{
    section: "Member",
    items: [
      { label: "Home",           href: "/dashboard",            icon: BookOpen,       minRole: "MEMBER" },
      { label: "Attendance",     href: "/dashboard/attendance", icon: CheckCircle,    minRole: "MEMBER" },
      { label: "My Check-ups",   href: "/dashboard/check-ups",  icon: UserCheck,      minRole: "MEMBER", requiresAccess: "leader" },
      { label: "Sermons",      href: "/dashboard/sermon",          icon: BookOpen,            minRole: "MEMBER" },
      { label: "Family",      href: "/dashboard/family",          icon: UsersRound,          minRole: "MEMBER" },
      { label: "Bible Plan",          href: "/dashboard/reading",            icon: BookMarked,          minRole: "MEMBER" },
      { label: "Prayer Watch",        href: "/dashboard/prayer-watch",       icon: Clock,            minRole: "MEMBER" },
      { label: "My Pledge",           href: "/dashboard/my-pledge",          icon: Landmark,            minRole: "MEMBER", requiresAccess: "pledgeLeader" },
      { label: "One-on-One",          href: "/dashboard/one-on-one",         icon: CalendarHeart,       minRole: "MEMBER" }, COUPLE_NAV_ITEM,
      { label: "Articles",            href: "/dashboard/articles",           icon: Newspaper,           minRole: "MEMBER" },
      { label: "Books",                href: "/dashboard/books",             icon: Library,             minRole: "MEMBER" },
      { label: "My Classes",          href: "/dashboard/classes",            icon: School,              minRole: "MEMBER" },
      { label: "Unit", href: "/dashboard/unit", icon: Users2, minRole: "MEMBER", requiresAccess: "unitMember", dynamicUnits: "member" },
      { label: "Calendar",     href: "/dashboard/calendar",   icon: CalendarClock, minRole: "MEMBER" },
      { label: "My Profile",      href: "/dashboard/profile",          icon: User,            minRole: "MEMBER" },
    ],
  },
];

export const NAV_ITEMS_FLAT: { href: string; minRole: UserRole }[] = NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ href: item.href, minRole: item.minRole })),
);
