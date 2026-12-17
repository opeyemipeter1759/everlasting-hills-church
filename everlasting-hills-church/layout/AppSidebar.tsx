'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Megaphone, Users2, X } from 'lucide-react';
import { useSidebar } from '@/context/SidebarContext';
import { useTheme } from '@/context/ThemeContext';
import { NAV_GROUPS, ROLE_LABELS, hasMinRole } from '@/config/config';
import { normalizeRole } from '@/lib/auth/frontend-session';
import Image from 'next/image';
import { useCurrentUser, useNavDropdown } from '@/hooks';
import { useMe, useMyUnits, useMyMemberships, useMyDepartmentUnits } from '@/lib/api';
import { useApprovalsAccess } from '@/lib/api/approvals';
import { useMarriageAccess } from '@/lib/api/premarital';
import { usePledgeEligible } from '@/lib/api/leader-pledges';
import { useCheckUpEligible } from '@/lib/api/check-ups';
import { canRoleAccessItem, toNavPermissionsMap, useMyNavGrantedHrefs, useNavPermissions } from '@/lib/nav-permissions';
import { getInitials, truncateText } from '@/utils/stringUtils';
import { SidebarSkeleton } from '@/components/ui/skeleton/SidebarSkeleton';
import { isAudioProductionUnitName } from '@/lib/audio-production';
import { isMembershipAssimilationDepartment, MEMBERSHIP_ASSIMILATION_BASE } from '@/lib/membership-assimilation';
import { GROWTH_OUTREACH_BASE, isEvangelismUnit, isGrowthOutreachDepartment } from '@/lib/growth-outreach';

type NavItem = {
  name: string;
  icon?: React.ReactNode;
  path: string;
  children?: NavItem[];
};

// Paths that are parents of other nav items must match exactly so child
// routes don't also highlight the parent as active.
const EXACT_MATCH_PATHS = new Set(['/dashboard', '/dashboard/admin']);

/**
 * Nav items can share a path prefix (e.g. "/dashboard/pastor/sermons" and
 * "/dashboard/pastor/sermons/analytics"). Rather than matching each item's href
 * independently — which lights up every ancestor of the current path — find the
 * single longest href among all rendered items that matches, and treat only that
 * one as active.
 */
function buildActiveMatcher(pathname: string | null, allPaths: string[]) {
  const rawMatch = (path: string): boolean => {
    if (!pathname) return false;
    if (EXACT_MATCH_PATHS.has(path)) return pathname === path;
    return pathname === path || pathname.startsWith(path + '/');
  };
  const bestMatch = allPaths.filter(rawMatch).sort((a, b) => b.length - a.length)[0];
  return (path: string): boolean => path === bestMatch;
}

function NavIcon({ active, icon }: { active: boolean; icon: React.ReactNode }) {
  return (
    <span
      className={`shrink-0 flex h-7 w-7 items-center justify-center rounded-lg transition-colors duration-150 ${
        active
          ? 'bg-burgundy/[0.12] text-red-600 dark:bg-burgundy/20 dark:text-red-300'
          : 'text-gray-500 group-hover:bg-gray-100 group-hover:text-gray-700 dark:text-gray-500 dark:group-hover:bg-gray-700/60 dark:group-hover:text-gray-200'
      }`}
    >
      {icon}
    </span>
  );
}

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered, toggleSidebar, toggleMobileSidebar } = useSidebar();
  const { theme } = useTheme();
  const logoSrc = theme === 'dark' ? '/logo.png' : '/logoblack.png';

  const handleToggle = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      toggleMobileSidebar();
    } else {
      toggleSidebar();
    }
  };

  // On a phone the sidebar covers the page, so going anywhere from it closes it.
  const closeOnMobile = () => {
    if (isMobileOpen) toggleMobileSidebar();
  };

  const pathname = usePathname();
  const currentUser = useCurrentUser();
  // The cookie's picture is a snapshot from last login — if the member's photo
  // changes afterward (e.g. an admin updates it, or it's edited from the profile
  // page directly) it goes stale until the next login. /auth/me reflects the DB
  // photoUrl fresh on every request, so prefer it once loaded; fall back to the
  // cookie so the avatar doesn't flash empty first. Mirrors the same pattern
  // already used for `role` in SessionActionMenu.tsx.
  const { data: me } = useMe({ enabled: !!currentUser?.loggedIn });
  const currentPicture = me?.member?.photoUrl ?? currentUser?.picture ?? null;
  // NOTE: single source for /auth/me — both the avatar and the role gate read it.

  const showLabels = isExpanded || isMobileOpen || isHovered;
  const userRole = normalizeRole(currentUser?.role);
  const effectiveRoles = (me?.effectiveRoles ?? [])
    .map((role) => normalizeRole(role))
    .filter((role): role is NonNullable<typeof role> => Boolean(role));
  const activeRoles = effectiveRoles.length > 0
    ? effectiveRoles
    : userRole
      ? [userRole]
      : [];
  const canAccessRole = (minimum: Parameters<typeof hasMinRole>[1]) =>
    activeRoles.some((role) => hasMinRole(role, minimum));

  // Data-driven checks beyond the role gate (NavItem.requiresAccess); undefined while loading = no access yet, so no link flashes.
  const { data: myUnits } = useMyUnits();
  const { data: myMemberships } = useMyMemberships();
  const { data: myDepartmentUnits = [] } = useMyDepartmentUnits();
  const { data: approvalsAccess } = useApprovalsAccess(canAccessRole('UNIT_LEAD'));
  const { data: marriage } = useMarriageAccess();
  const { data: pledgeLeader } = usePledgeEligible(canAccessRole('MEMBER'));
  const roleLeader = activeRoles.some((r) => r !== 'MEMBER');
  const { data: checkUpLeader } = useCheckUpEligible(canAccessRole('MEMBER') && !roleLeader);
  // Per-item role overrides (Roles > Permissions page); while loading, items fall back to their static minRole.
  const { data: navPermissionEntries } = useNavPermissions();
  const navPermissionsMap = useMemo(() => toNavPermissionsMap(navPermissionEntries ?? []), [navPermissionEntries]);
  // Named exceptions (Permissions page > Individual & Unit Exceptions): a person or a unit let in on
  // top of the role table above; additive only, never used to hide what a role would show.
  const { data: grantedHrefsData } = useMyNavGrantedHrefs();
  const grantedHrefs = useMemo(() => new Set(grantedHrefsData ?? []), [grantedHrefsData]);

  // myUnits (leads/assists) and myMemberships (members) are disjoint; check both or the unit's own lead is locked out.
  const inAudioProduction =
    !!myUnits?.some((u) => isAudioProductionUnitName(u.name)) ||
    !!myMemberships?.some((u) => isAudioProductionUnitName(u.name));

  const visibleGroups = activeRoles.length > 0
    ? NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items
          .filter((item) => {
            // Audio Production membership grants its items outright, like a
            // named grant: a role list saved for the page on the Permissions
            // screen (typically PASTOR-only, from before members could use it)
            // must not hide it from the team it exists for.
            if (item.requiresAccess === 'audioProduction' && inAudioProduction) return true;
            if (
              !activeRoles.some((role) => canRoleAccessItem(role, item, navPermissionsMap)) &&
              !grantedHrefs.has(item.href)
            ) return false;
            if (item.maxRole && canAccessRole(item.maxRole)) return false;
            if (item.requiresAccess === 'unitLead' && !myUnits?.length) return false;
            if (item.requiresAccess === 'unitMember' && !myMemberships?.length) return false;
            if (item.requiresAccess === 'firstTimerApprovals' && !approvalsAccess?.canDecide && !grantedHrefs.has(item.href)) return false;
            if (item.requiresAccess === 'marriage' && !marriage?.tier && !marriage?.counsellor) return false;
            if (item.requiresAccess === 'marriageStaff' && !marriage?.tier) return false;
            if (item.requiresAccess === 'couple' && !marriage?.couple) return false;
            if (item.requiresAccess === 'leader' && !roleLeader && !checkUpLeader) return false;
            if (item.requiresAccess === 'pledgeLeader' && !pledgeLeader) return false;
            // Audio Production members were admitted above; everyone else needs
            // PASTOR+ or a named grant for the page (the item's minRole is
            // lowered to MEMBER only so the team can pass the role check).
            return item.requiresAccess !== 'audioProduction' || canAccessRole('PASTOR') || grantedHrefs.has(item.href);
          })
          // A person can lead/belong to more than one unit — expand into one
          // link per unit instead of a single generic link (see NavItem.dynamicUnits).
          .flatMap((item) => {
            if (!item.dynamicUnits) return [item];
            const units = item.dynamicUnits === 'lead' ? myUnits : myMemberships;
            return (units ?? []).map((unit) => ({
              ...item,
              label: unit.name,
              href: `${item.href}/${unit.id}`,
            }));
          }),
      })).filter((group) => group.items.length > 0)
    : [];

  // Membership and Assimilation, and Growth & Outreach, are led by their units
  // rather than by fixed pages: one item per unit, named after the unit. The
  // API decides who sees what — a member gets only their own units, the
  // department's Admin Head gets all of them — so there is nothing to gate here
  // beyond having any at all.
  const unitLedGroups = [
    { match: isMembershipAssimilationDepartment, base: MEMBERSHIP_ASSIMILATION_BASE },
    { match: isGrowthOutreachDepartment, base: GROWTH_OUTREACH_BASE },
  ].flatMap(({ match, base }) => {
    const department = myDepartmentUnits.find((d) => match(d.department.name));
    if (!department || department.units.length === 0) return [];
    return [
      {
        section: department.department.name,
        items: department.units.map((unit) => ({
          label: unit.name,
          href: `${base}/${unit.id}`,
          icon: isEvangelismUnit(unit.name) ? Megaphone : Users2,
          minRole: 'MEMBER' as const,
        })),
      },
    ];
  });

  // Sits directly above the Member section, which is last — so it reads as the
  // work you do for the church, before your own member pages.
  const navGroups = (() => {
    if (unitLedGroups.length === 0) return visibleGroups;
    const memberIndex = visibleGroups.findIndex((group) => group.section === 'Member');
    if (memberIndex === -1) return [...visibleGroups, ...unitLedGroups];
    return [
      ...visibleGroups.slice(0, memberIndex),
      ...unitLedGroups,
      ...visibleGroups.slice(memberIndex),
    ];
  })();

  const allPaths = navGroups.flatMap((group) =>
    group.items.flatMap((item) => [
      item.href,
      ...((item as { children?: { href: string }[] }).children ?? []).map((c) => c.href),
    ])
  );
  const isActive = buildActiveMatcher(pathname, allPaths);

  const { openDropdown, setOpenDropdown } = useNavDropdown(pathname, navGroups, isActive);
  // Every section starts collapsed; the effect below opens whichever one holds
  // the active route. Manual toggles after that are left alone — navigating
  // elsewhere doesn't re-collapse a section the user opened.
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(
    () => new Set(NAV_GROUPS.map((g) => g.section).filter(Boolean) as string[]),
  );

  useEffect(() => {
    const activeSection = navGroups.find(
      (group) =>
        group.section &&
        group.items.some((item) => {
          if (isActive(item.href)) return true;
          return (item as { children?: { href: string }[] }).children?.some((c) => isActive(c.href)) ?? false;
        }),
    )?.section;
    if (!activeSection) return;
    setCollapsedSections((prev) => {
      if (!prev.has(activeSection)) return prev;
      const next = new Set(prev);
      next.delete(activeSection);
      return next;
    });
    // Re-run when the route changes, or when access-gated groups (My Unit,
    // Unit, Follow Up) resolve and change which section the active item lives in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, myUnits, myMemberships]);

  const toggleSection = (section: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      next.has(section) ? next.delete(section) : next.add(section);
      return next;
    });
  };

  const renderItems = (items: NavItem[]) => (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => {
        const active = isActive(item.path);
        const dropOpen = openDropdown === item.name;

        if (item.children && item.children.length > 0) {
          const childActive = item.children.some((c) => isActive(c.path));
          return (
            <li key={item.name}>
              <button
                type="button"
                onClick={() => setOpenDropdown(dropOpen ? null : item.name)}
                aria-expanded={dropOpen}
                title={!showLabels ? item.name : undefined}
                className={`group w-full flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors duration-150 ${
                  childActive
                    ? 'text-red-600 dark:text-red-300 font-medium'
                    : 'text-gray-700 hover:bg-gray-100/70 dark:text-gray-300 dark:hover:bg-gray-800/60'
                }`}
              >
                <NavIcon active={childActive} icon={item.icon} />
                {showLabels && (
                  <>
                    <span className="flex-1 text-left text-[12.5px] font-medium leading-tight truncate">
                      {item.name}
                    </span>
                    <ChevronRight
                      size={14}
                      strokeWidth={2.4}
                      className={`shrink-0 text-gray-400 transition-transform duration-200 ${dropOpen ? 'rotate-90' : ''}`}
                    />
                  </>
                )}
              </button>

              {dropOpen && showLabels && (
                <ul className="mt-0.5 mb-1 ml-[34px] flex flex-col gap-0.5 border-l border-gray-200 pl-3 dark:border-gray-700">
                  {item.children.map((child) => {
                    const cActive = isActive(child.path);
                    return (
                      <li key={child.name}>
                        <Link
                          href={child.path}
                          onClick={closeOnMobile}
                          aria-current={cActive ? 'page' : undefined}
                          className={`flex items-center gap-2.5 px-2.5 py-1.5 text-[11.5px] font-medium transition-colors duration-150 rounded-lg ${
                            cActive
                              ? 'text-red-600 dark:text-red-300'
                              : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100/70 dark:text-gray-400 dark:hover:text-gray-100 dark:hover:bg-gray-800/50'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors ${
                              cActive ? 'bg-burgundy dark:bg-red-400' : 'bg-gray-300 dark:bg-gray-600'
                            }`}
                          />
                          {child.name}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        }

        return (
          <li key={item.name}>
            <Link
              href={item.path}
              onClick={closeOnMobile}
              aria-current={active ? 'page' : undefined}
              title={!showLabels ? item.name : undefined}
              className={`group flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors duration-150 ${
                active
                  ? 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300 font-medium'
                  : 'text-gray-700 hover:bg-gray-100/70 dark:text-gray-300 dark:hover:bg-gray-800/60'
              }`}
            >
              <NavIcon active={active} icon={item.icon} />
              {showLabels && (
                <span className="flex-1 truncate text-[12.5px] font-medium leading-tight">
                  {item.name}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  const sidebarW = showLabels ? 'lg:w-[240px]' : 'lg:w-[65px]';

  return (
    <aside
      className={`fixed top-0 bottom-0 left-0 z-[60] lg:z-50 flex flex-col no-scrollbar
        border-r border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900
        font-sans text-[13px] transition-all duration-300 ease-in-out
        w-[240px] ${sidebarW}
        ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      role="navigation"
      aria-label="Main navigation"
    >
      {currentUser === null ? (
        <SidebarSkeleton showLabels={showLabels} />
      ) : (
      <>
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-3 py-[16px] dark:border-gray-800">
        <Link href="/" onClick={closeOnMobile} aria-label="Everlasting Hills home" className="flex items-center gap-2.5 min-w-0">
            <Image src={logoSrc} alt="Everlasting Hills" width={42} height={22} className="object-cover py-1.5" />
          {showLabels && (
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-gray-900 dark:text-white leading-tight">
                Everlasting Hills
              </p>
              <p className="truncate text-[9.5px] font-semibold uppercase tracking-[0.08em] xs:tracking-[0.16em] text-gray-400 dark:text-gray-500">
                Church Portal
              </p>
            </div>
          )}
        </Link>

        {showLabels && (
          <button
            type="button"
            onClick={handleToggle}
            aria-label={isMobileOpen ? 'Close sidebar' : 'Collapse sidebar'}
            className="shrink-0 inline-flex h-9 w-7 items-center justify-center rounded-lg
              text-gray-400 hover:bg-gray-100 hover:text-gray-700
              dark:text-gray-500 dark:hover:bg-gray-800 dark:hover:text-gray-200
              transition-colors duration-150"
          >
            {isMobileOpen && <X size={18} strokeWidth={2} />}
          </button>
        )}
      </div>

      {/* Nav */}
      <div className="flex-1 no-scrollbar overflow-y-auto overflow-x-hidden px-2 py-3">
        <nav className="space-y-5">
          {navGroups.map((group) => {
            const sectionKey = group.section ?? 'root';
            const isCollapsed = group.section ? collapsedSections.has(group.section) : false;
            return (
            <div key={sectionKey}>
              {group.section && showLabels && (
                <button
                  type="button"
                  onClick={() => toggleSection(group.section!)}
                  className="mb-1.5 flex w-full items-center justify-between px-2.5 group"
                >
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-gray-400 dark:text-gray-500 group-hover:text-gray-600 dark:group-hover:text-gray-300 transition-colors">
                    {group.section}
                  </span>
                  <ChevronRight
                    size={11}
                    strokeWidth={2.5}
                    className={`text-gray-300 dark:text-gray-600 group-hover:text-gray-500 dark:group-hover:text-gray-400 transition-transform duration-200 ${isCollapsed ? '' : 'rotate-90'}`}
                  />
                </button>
              )}
              {group.section && !showLabels && (
                <div className="mx-2 my-2 h-px bg-gray-100 dark:bg-gray-800" />
              )}
              {!isCollapsed && renderItems(
                group.items.map((it) => ({
                  name: it.label,
                  path: it.href,
                  icon: it.icon
                    ? React.createElement(it.icon, { size: 17, strokeWidth: 1.9, className: 'text-current' })
                    : null,
                  children: (it as { children?: { label: string; href: string }[] }).children?.map((c) => ({
                    name: c.label,
                    path: c.href,
                  })),
                }))
              )}
            </div>
          );
          })}
        </nav>
      </div>

      {/* User profile */}
      <div className="shrink-0 border-t border-gray-100 p-2 dark:border-gray-800">
        <Link
          href="/dashboard/profile"
          onClick={closeOnMobile}
          className={`flex items-center rounded-xl py-2 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800/60 ${
            showLabels ? 'gap-3 px-2' : 'justify-center px-1'
          }`}
        >
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-burgundy/10 dark:bg-burgundy/20">
            {currentPicture ? (
              <Image
                src={currentPicture}
                alt={currentUser?.fullName ?? currentUser?.email ?? 'User avatar'}
                width={32}
                height={32}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-[11px] font-bold text-burgundy dark:text-red-300">
                {getInitials(currentUser?.fullName, currentUser?.email)}
              </span>
            )}
            <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full border-2 border-white bg-emerald-500 dark:border-gray-900" />
          </span>
          {showLabels && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-bold leading-tight text-gray-800 dark:text-gray-100">
                {currentUser?.fullName ?? '-'}
              </p>
              <p className="truncate text-[10px] font-medium text-gray-400 dark:text-gray-500">
                {truncateText(currentUser?.email) || '-'}
              </p>
              {userRole && (
                <p className="mt-0.5 truncate text-[9px] font-bold uppercase tracking-[0.12em] text-gray-500 dark:text-gray-400">
                  {ROLE_LABELS[userRole]}
                </p>
              )}
            </div>
          )}
        </Link>
      </div>
      </>
      )}
    </aside>
  );
};

export default AppSidebar;
