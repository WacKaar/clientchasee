import {
  BarChart3,
  CalendarClock,
  FileCheck2,
  Kanban,
  LayoutDashboard,
  MessageSquareText,
  Settings,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { NavSection, OrgRole } from '../types/crm';
import { sanitizeSafeImageUrl } from '../utils/crmLogic';

interface SidebarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  dueFollowUpsCount: number;
  pendingDocumentsCount: number;
  agencyName: string;
  logoUrl?: string;
  userRole: OrgRole;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'followups', label: 'Follow-ups', icon: CalendarClock },
  { id: 'documents', label: 'Documents', icon: FileCheck2 },
  { id: 'applications', label: 'Applications', icon: Kanban },
  { id: 'templates', label: 'Message Templates', icon: MessageSquareText },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'team', label: 'Team', icon: UserCog },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeSection,
  onNavigate,
  dueFollowUpsCount,
  pendingDocumentsCount,
  agencyName,
  logoUrl,
  userRole,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (section: NavSection) => {
    onNavigate(section);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[252px]">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="28" height="28" rx="7" fill="#0F172A" />
            <path
              d="M17.8 9.2A5.5 5.5 0 1 0 17.8 18.8"
              stroke="#FFFFFF"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <path
              d="M14.5 14H20.5M20.5 14L18.1 11.6M20.5 14L18.1 16.4"
              stroke="#3B82F6"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 whitespace-nowrap">
            ClientChase
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation list */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const count =
            item.id === 'followups'
              ? dueFollowUpsCount
              : item.id === 'documents'
                ? pendingDocumentsCount
                : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[14px] font-medium transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-blue-600' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {count !== null && count > 0 && (
                <span
                  className={`ml-2 text-xs tabular-nums font-medium ${
                    isActive ? 'text-blue-700' : 'text-slate-500'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Organization workspace footer */}
      <div className="px-4 py-3.5 border-t border-slate-200 bg-slate-50/70 flex items-center gap-2.5">
        {sanitizeSafeImageUrl(logoUrl) ? (
          <img
            src={sanitizeSafeImageUrl(logoUrl)}
            alt={`${agencyName} logo`}
            className="w-8 h-8 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
          />
        ) : (
          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white text-xs font-display font-bold flex items-center justify-center shrink-0">
            {agencyName.slice(0, 2).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-900 truncate">{agencyName}</p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">{userRole} Access</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0 z-20">{navContent}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
