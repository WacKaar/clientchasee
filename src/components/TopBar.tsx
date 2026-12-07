import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { Client, NavSection, NotificationItem, OrganizationMember } from '../types/crm';
import { InitialsAvatar } from './StatusLabel';

interface TopBarProps {
  activeSection: NavSection;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  clients: Client[];
  notifications: NotificationItem[];
  organizationName: string;
  currentMember: OrganizationMember;
  canCreateClients: boolean;
  onNavigate: (section: NavSection) => void;
  onSelectClient: (clientId: string) => void;
  onAddClientClick: () => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: () => void;
  onSignOut: () => void;
  onOpenMobileNav: () => void;
}

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  clients: 'Clients',
  followups: 'Follow-ups',
  documents: 'Documents',
  applications: 'Applications Pipeline',
  templates: 'Message Templates',
  reports: 'Reports',
  team: 'Team Management',
  settings: 'Organization Settings',
};

export function TopBar({
  activeSection,
  searchQuery,
  onSearchChange,
  clients,
  notifications,
  organizationName,
  currentMember,
  canCreateClients,
  onNavigate,
  onSelectClient,
  onAddClientClick,
  onMarkNotificationRead,
  onMarkAllRead,
  onSignOut,
  onOpenMobileNav,
}: TopBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const quickMatches =
    searchQuery.trim().length > 0
      ? clients
          .filter((c) => {
            const q = searchQuery.trim().toLowerCase();
            return (
              c.fullName.toLowerCase().includes(q) ||
              c.email.toLowerCase().includes(q) ||
              c.serviceType.toLowerCase().includes(q)
            );
          })
          .slice(0, 5)
      : [];

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-10">
      {/* Left: Mobile drawer button + section breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-400 truncate max-w-[180px]">
            {organizationName}
          </span>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="font-display font-semibold text-slate-900 truncate">
            {SECTION_LABELS[activeSection]}
          </span>
        </div>
      </div>

      {/* Center / Right: Search, Notifications, Profile, Add Client */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        {/* Global search */}
        <div ref={searchRef} className="relative hidden md:block w-64 lg:w-72">
          <label htmlFor="global-client-search" className="sr-only">
            Search clients
          </label>
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="global-client-search"
            type="text"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setSearchFocused(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchQuery.trim().length > 0) {
                setSearchFocused(false);
                onNavigate('clients');
              }
            }}
            placeholder="Search clients or visas..."
            className="w-full h-9 pl-9 pr-8 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear global search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-30">
              {quickMatches.length === 0 ? (
                <div className="px-3 py-2.5 text-xs text-slate-500">
                  No clients match &ldquo;{searchQuery}&rdquo;
                </div>
              ) : (
                <>
                  {quickMatches.map((client) => (
                    <button
                      key={client.id}
                      type="button"
                      onClick={() => {
                        setSearchFocused(false);
                        onSelectClient(client.id);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {client.fullName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {client.serviceType} · {client.assignedConsultant}
                        </p>
                      </div>
                      <span className="text-[11px] font-medium text-blue-600 shrink-0">
                        {client.status}
                      </span>
                    </button>
                  ))}
                  <div className="border-t border-slate-100 mt-1 pt-1 px-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSearchFocused(false);
                        onNavigate('clients');
                      }}
                      className="w-full text-left px-2 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-md"
                    >
                      View all results in Clients
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Notification bell */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setProfileOpen(false);
            }}
            aria-label={`Notifications (${unreadCount} unread)`}
            aria-expanded={notifOpen}
            className="relative w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-md bg-blue-600 text-white text-[10px] font-semibold tabular-nums flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg z-30 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">Notifications</span>
                <div className="flex items-center gap-3">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="text-xs font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      onNavigate('settings');
                    }}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900"
                  >
                    Preferences
                  </button>
                </div>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500 text-center">
                    You are all caught up.
                  </div>
                ) : (
                  notifications.map((item) => {
                    const categoryLabel =
                      item.category === 'followup_due_today'
                        ? 'Due Today'
                        : item.category === 'followup_overdue'
                          ? 'Overdue'
                          : item.category === 'assigned_client'
                            ? 'New Client'
                            : item.category === 'pending_document'
                              ? 'Pending Docs'
                              : 'Workspace';

                    const categoryTone =
                      item.category === 'followup_overdue'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : item.category === 'followup_due_today'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : item.category === 'pending_document'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onMarkNotificationRead(item.id);
                          setNotifOpen(false);
                          onNavigate(item.targetSection);
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                          item.read ? 'bg-white' : 'bg-blue-50/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-medium rounded border ${categoryTone}`}
                            >
                              {categoryLabel}
                            </span>
                            {item.emailStatus === 'sent' && (
                              <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Email sent
                              </span>
                            )}
                            {item.emailStatus === 'not_configured' && (
                              <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-amber-50 text-amber-800 border border-amber-200">
                                Email provider unconfigured
                              </span>
                            )}
                            {item.emailStatus === 'failed' && (
                              <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-rose-50 text-rose-700 border border-rose-200">
                                Email failed
                              </span>
                            )}
                          </div>
                          {!item.read && (
                            <span className="text-[10px] font-medium text-blue-600 shrink-0">
                              New
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-slate-900 mt-1.5">{item.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{item.description}</p>
                        <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                          {item.createdAt}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Authenticated User profile menu */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-label="Open user profile menu"
            aria-expanded={profileOpen}
            className="h-9 pl-1.5 pr-2.5 flex items-center gap-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <InitialsAvatar name={currentMember.name} size="sm" />
            <span className="hidden sm:inline text-xs font-medium text-slate-700 max-w-[115px] truncate">
              {currentMember.name}
            </span>
            <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-slate-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-lg z-30 py-1.5">
              <div className="px-3.5 py-2.5 border-b border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {currentMember.name}
                  </p>
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                    {currentMember.role}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {currentMember.email}
                </p>
                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                  {organizationName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('team');
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <Users className="w-3.5 h-3.5 text-slate-400" />
                Team Management
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('settings');
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <Settings className="w-3.5 h-3.5 text-slate-400" />
                Organization Settings
              </button>
              <div className="my-1 border-t border-slate-100" />
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onSignOut();
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium text-rose-700 hover:bg-rose-50 flex items-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5 text-rose-500" />
                Sign Out
              </button>
            </div>
          )}
        </div>

        {/* Primary CTA: Add Client */}
        {canCreateClients && (
          <button
            type="button"
            onClick={onAddClientClick}
            className="h-9 px-3 sm:px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">Add</span>
            <span className="hidden sm:inline">Add Client</span>
          </button>
        )}
      </div>
    </header>
  );
}
