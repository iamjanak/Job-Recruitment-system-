import { BarChart3, Bell, Briefcase, Building2, CalendarClock, FileSearch, FilePen, Flag, Home, Inbox, Bookmark, KanbanSquare, LayoutDashboard, MessageSquare, ScrollText, Search, ShieldCheck, Tags, User, Users } from 'lucide-react'

// Labels are translation keys (nav.*). Items marked desktopOnly are in the sidebar and the mobile "More" sheet.
export const NAV = {
  JOBSEEKER: [
    { to: '/home', key: 'home', icon: Home },
    { to: '/jobs', key: 'search', icon: Search },
    { to: '/applications', key: 'applications', icon: FileSearch },
    { to: '/messages', key: 'messages', icon: MessageSquare, badge: 'conversations' },
    { to: '/profile', key: 'profile', icon: User },
    { to: '/interviews', key: 'interviews', icon: CalendarClock, desktopOnly: true },
    { to: '/cv-builder', key: 'cvBuilder', icon: FilePen, desktopOnly: true },
    { to: '/saved', key: 'saved', icon: Bookmark, desktopOnly: true },
  ],
  RECRUITER: [
    { to: '/recruiter', key: 'dashboard', icon: LayoutDashboard, end: true },
    { to: '/recruiter/jobs', key: 'jobs', icon: Briefcase },
    { to: '/recruiter/pipeline', key: 'pipeline', icon: KanbanSquare },
    { to: '/messages', key: 'messages', icon: MessageSquare, badge: 'conversations' },
    { to: '/recruiter/company', key: 'account', icon: Building2 },
    { to: '/recruiter/candidates', key: 'candidates', icon: Users, desktopOnly: true },
    { to: '/interviews', key: 'interviews', icon: CalendarClock, desktopOnly: true },
    { to: '/recruiter/analytics', key: 'analytics', icon: BarChart3, desktopOnly: true },
  ],
  ADMIN: [
    { to: '/admin', key: 'overview', icon: LayoutDashboard, end: true },
    { to: '/admin/applications', key: 'applications', icon: Inbox },
    { to: '/admin/employers', key: 'employers', icon: ShieldCheck },
    { to: '/admin/reports', key: 'reports', icon: Flag },
    { to: '/admin/users', key: 'users', icon: Users },
    { to: '/admin/categories', key: 'categories', icon: Tags, desktopOnly: true },
    { to: '/admin/jobs', key: 'jobs', icon: Briefcase, desktopOnly: true },
    { to: '/admin/analytics', key: 'analytics', icon: BarChart3, desktopOnly: true },
    { to: '/admin/audit', key: 'audit', icon: ScrollText, desktopOnly: true },
  ],
}
export const NOTIFICATIONS_ITEM = { to: '/notifications', key: 'notifications', icon: Bell, badge: 'notifications' }
