import {
  CalendarClock, CalendarDays, FileText, History, Image, Inbox, LayoutDashboard, Link2, Megaphone, Settings, Sparkles, User, Users, Route as RouteIcon,
} from 'lucide-react'

export const NAV = [
  { group: null, items: [{ to: '/', label: 'Overview', icon: LayoutDashboard, end: true }] },
  {
    group: 'Content',
    items: [
      { to: '/profile', label: 'Profile', icon: User },
      { to: '/about', label: 'About & Journey', icon: RouteIcon },
      { to: '/public-service', label: 'Public Service', icon: Sparkles },
      { to: '/events', label: 'Events', icon: CalendarDays },
      { to: '/updates', label: 'Updates', icon: FileText },
      { to: '/gallery', label: 'Gallery', icon: Image },
    ],
  },
  {
    group: 'Engagement',
    items: [
      { to: '/enquiries', label: 'Enquiries', icon: Inbox, badge: 'enquiriesNew' },
      { to: '/appointments', label: 'Appointments', icon: CalendarClock, badge: 'appointmentsRequested', perm: 'manageAppointments' },
      { to: '/social/publish', label: 'Publish', icon: Megaphone, badge: 'approvals', badgeTone: 'gold' },
      { to: '/social/history', label: 'Publishing History', icon: History, badge: 'failed', badgeTone: 'err' },
      { to: '/social/accounts', label: 'Social Accounts', icon: Link2 },
    ],
  },
  {
    group: 'System',
    items: [
      { to: '/settings', label: 'Settings', icon: Settings, perm: 'manageSettings' },
      { to: '/admins', label: 'Admin Users', icon: Users, perm: 'manageAdmins' },
    ],
  },
]

export const BOTTOM_TABS = [
  { to: '/', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/enquiries', label: 'Enquiries', icon: Inbox, badge: 'enquiriesNew' },
  { to: '/social/publish', label: 'Publish', icon: Megaphone, primary: true },
  { to: '/events', label: 'Events', icon: CalendarDays },
  { to: '/updates', label: 'Updates', icon: FileText },
]
