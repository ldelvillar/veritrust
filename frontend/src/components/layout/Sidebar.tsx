'use client';

import { useTranslations } from 'next-intl';
import { Show, SignInButton, UserButton, useUser } from '@clerk/nextjs';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { mutate } from 'swr';
import SidebarIcon from '@/assets/Sidebar';
import Logo from '@/assets/Logo';
import DashboardIcon from '@/assets/Dashboard';
import NewIcon from '@/assets/New';
import HistoryIcon from '@/assets/History';
import QuestionIcon from '@/assets/Question';
import Spinner from '@/assets/Spinner';
import UserIcon from '@/assets/User';
import ConfirmDialog from '@/components/ConfirmDialog';
import ShareDialog from '@/components/ShareDialog';
import MenuAnalyses, {
  type MenuAnalysisActions,
} from '@/components/layout/MenuAnalyses';
import PlanMeter from '@/components/layout/PlanMeter';
import { getAnalysisTitle } from '@/components/analysis-result/format';
import { clerkAppAppearance } from '@/config/clerk';
import Wordmark from '@/components/Wordmark';
import { useAnalysisDeletion } from '@/hooks/useAnalysisDeletion';
import { useAnalysisPin } from '@/hooks/useAnalysisPin';
import { useAnalysisShare } from '@/hooks/useAnalysisShare';
import { usePlan } from '@/hooks/usePlan';
import {
  usePinnedAnalyses,
  useRecentAnalyses,
} from '@/hooks/useRecentAnalyses';
import {
  PINNED_HISTORY_PAGE,
  PINNED_MENU_LIMIT,
  historyPagePath,
  type HistoryItem,
} from '@/lib/historyQuery';
import { usePendingAnalyses } from '@/hooks/usePendingAnalyses';

interface MenuLists {
  pinned: HistoryItem[];
  pinnedTotal: number;
  recent: HistoryItem[] | undefined;
  pendingCount: number;
  newestPendingId: string | null;
  canFilterHistory: boolean;
  actions: MenuAnalysisActions;
  pinError: string | null;
}

const navItems = [
  { href: '/app/analisis', label: 'new', Icon: NewIcon },
  { href: '/app/historial', label: 'history', Icon: HistoryIcon },
  { href: '/app/dashboard', label: 'dashboard', Icon: DashboardIcon },
] as const;

function Brand({
  onNavigate,
  onCollapse,
  onExpand,
  collapsed,
}: {
  onNavigate?: () => void;
  onCollapse?: () => void;
  onExpand?: () => void;
  collapsed?: boolean;
}) {
  const t = useTranslations('sidebar');
  if (collapsed) {
    return (
      <button
        onClick={onExpand}
        aria-label={t('expand')}
        title={t('expand')}
        className="group relative mx-auto mt-1 mb-5.5 flex size-10 items-center justify-center rounded-xl transition hover:bg-surface"
      >
        <Logo className="h-6 w-auto transition-opacity group-hover:opacity-0" />
        <div className="absolute inset-0 flex items-center justify-center text-xl text-body opacity-0 transition-opacity group-hover:opacity-100">
          <SidebarIcon />
        </div>
      </button>
    );
  }

  return (
    <div className="flex items-center justify-between px-2.5 pt-1 pb-5.5">
      <Link
        href="/app/analisis"
        onClick={onNavigate}
        className="flex items-center"
      >
        <Wordmark className="text-xl" />
      </Link>
      {onCollapse && (
        <button
          onClick={onCollapse}
          className="-mr-1.5 flex size-8 items-center justify-center rounded-lg text-faint transition hover:bg-surface hover:text-body"
          aria-label={t('collapse')}
          title={t('collapse')}
        >
          <SidebarIcon />
        </button>
      )}
    </div>
  );
}

// The collapsed rail has no lists, so a spinner tells it an analysis is still running.
function PendingRailLink({
  count,
  newestId,
  canFilter,
}: {
  count: number;
  newestId: string | null;
  canFilter: boolean;
}) {
  const t = useTranslations('sidebar');
  const label = t('pendingCount', { count });
  // Several open the History filtered by status, a Pro tool, so Free opens the newest one.
  const href =
    newestId && (count === 1 || !canFilter)
      ? `/app/analisis/${newestId}`
      : historyPagePath({ status: 'pending' });
  return (
    <Link
      href={href}
      title={label}
      aria-label={label}
      className="mt-2 flex size-11 items-center justify-center self-center rounded-xl bg-primary-soft text-accent transition hover:bg-primary-soft-strong"
    >
      <Spinner className="size-4.75 animate-spin text-primary motion-reduce:animate-none" />
    </Link>
  );
}

function SidebarContent({
  lists,
  onNavigate,
  onCollapse,
  onExpand,
  collapsed,
}: {
  lists: MenuLists;
  onNavigate?: () => void;
  onCollapse?: () => void;
  onExpand?: () => void;
  collapsed?: boolean;
}) {
  const pathname = usePathname();
  const t = useTranslations('sidebar');
  const tNav = useTranslations('nav');
  const { user } = useUser();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex h-full w-full flex-col">
      <Brand
        onNavigate={onNavigate}
        onCollapse={onCollapse}
        onExpand={onExpand}
        collapsed={collapsed}
      />

      {!collapsed && (
        <div className="px-3 pt-4.5 pb-2 text-xs font-bold tracking-[0.13em] text-faint uppercase">
          {t('menu')}
        </div>
      )}
      <div className={collapsed ? 'flex flex-col items-center gap-2' : ''}>
        {navItems.map(({ href, label, Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              title={collapsed ? t(label) : undefined}
              className={`mb-0.5 flex items-center rounded-xl py-2.5 text-sm font-semibold transition ${
                collapsed ? 'h-11 w-11 justify-center' : 'gap-3.5 px-3.5'
              } ${
                active
                  ? 'bg-primary-soft text-accent'
                  : 'text-muted hover:bg-surface hover:text-body'
              }`}
            >
              <Icon
                className={`size-4.75 shrink-0 ${active ? 'text-primary' : ''}`}
              />
              {!collapsed && <span className="leading-none">{t(label)}</span>}
            </Link>
          );
        })}
      </div>

      {collapsed && lists.pendingCount > 0 && (
        <PendingRailLink
          count={lists.pendingCount}
          newestId={lists.newestPendingId}
          canFilter={lists.canFilterHistory}
        />
      )}

      {!collapsed && (
        <>
          {lists.pinError && (
            <p
              role="alert"
              className="px-3.5 pt-3 text-xs font-semibold text-danger-ink"
            >
              {lists.pinError}
            </p>
          )}
          {lists.pinned.length > 0 && (
            <MenuAnalyses
              label={t('pinned')}
              items={lists.pinned}
              actions={lists.actions}
              onNavigate={onNavigate}
              headerAction={
                lists.pinnedTotal > PINNED_MENU_LIMIT && (
                  <Link
                    href={PINNED_HISTORY_PAGE}
                    onClick={onNavigate}
                    className="text-xs font-semibold tracking-normal whitespace-nowrap text-accent normal-case transition hover:text-primary-strong"
                  >
                    {t('seeAllPinned')}
                  </Link>
                )
              }
            />
          )}
          {lists.recent && (
            <MenuAnalyses
              label={t('recent')}
              items={lists.recent}
              actions={lists.actions}
              onNavigate={onNavigate}
              emptyText={t('noRecent')}
              compact
              headerAction={
                <Link
                  href="/app/historial"
                  onClick={onNavigate}
                  className="text-xs font-semibold tracking-normal whitespace-nowrap text-accent normal-case transition hover:text-primary-strong"
                >
                  {t('seeAll')}
                </Link>
              }
            />
          )}
        </>
      )}

      <div className="mt-auto pt-4">
        {!collapsed && <PlanMeter onNavigate={onNavigate} />}

        <Show when="signed-in">
          <div
            className={`relative flex items-center ${collapsed ? 'mt-2 justify-center border-t border-line pt-4 pb-1.5' : 'gap-3 rounded-xl p-1.5 transition hover:bg-surface has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-accent'}`}
          >
            {/* API keys are issued by hand to each Institución client, not self-served. */}
            <UserButton
              userProfileProps={{
                apiKeysProps: { hide: true },
                appearance: clerkAppAppearance,
              }}
              appearance={{
                ...clerkAppAppearance,
                elements: {
                  avatarBox: 'size-9',
                  rootBox: collapsed ? undefined : 'static!',
                  // The trigger's overlay makes the whole row open the menu, as in the design.
                  userButtonTrigger: collapsed
                    ? undefined
                    : "static! focus:shadow-none! after:absolute after:inset-0 after:rounded-xl after:content-['']",
                },
              }}
            >
              <UserButton.MenuItems>
                <UserButton.Link
                  label={t('account')}
                  labelIcon={<UserIcon className="size-4" />}
                  href="/app/cuenta"
                />
                <UserButton.Link
                  label={t('help')}
                  labelIcon={<QuestionIcon className="size-4" />}
                  href="/app/ayuda"
                />
              </UserButton.MenuItems>
            </UserButton>
            {!collapsed && (
              <div className="pointer-events-none min-w-0 flex-1">
                <div className="truncate text-sm leading-tight font-bold text-body">
                  {user?.fullName ?? t('myAccount')}
                </div>
                <div className="overflow-hidden mask-r-from-[calc(100%-1.75rem)] text-xs whitespace-nowrap text-faint">
                  {user?.primaryEmailAddress?.emailAddress ?? ''}
                </div>
              </div>
            )}
          </div>
        </Show>
        <Show when="signed-out">
          <SignInButton>
            {collapsed ? (
              <button
                aria-label={tNav('signIn')}
                className="mx-auto flex size-11 cursor-pointer items-center justify-center rounded-xl border border-line-strong text-body transition hover:border-primary hover:text-primary"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-5"
                >
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <polyline points="10 17 15 12 10 7" />
                  <line x1="15" y1="12" x2="3" y2="12" />
                </svg>
              </button>
            ) : (
              <button className="w-full cursor-pointer rounded-lg border border-line-strong px-3 py-2.5 text-sm font-semibold text-body transition hover:border-primary hover:text-primary">
                {tNav('signIn')}
              </button>
            )}
          </SignInButton>
        </Show>
      </div>
    </div>
  );
}

export default function Sidebar() {
  const t = useTranslations('sidebar');
  const tReport = useTranslations('report');
  const tDeletion = useTranslations('deletion');
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  // A single poll instance shared by desktop, drawer and mobile launcher.
  const { pendingCount, newestPendingId } = usePendingAnalyses();
  const recent = useRecentAnalyses();
  const pinned = usePinnedAnalyses();
  const pathname = usePathname();
  const router = useRouter();
  const { limits } = usePlan();
  const close = () => setOpen(false);

  const [sharing, setSharing] = useState<HistoryItem | null>(null);
  const [deleting, setDeleting] = useState<HistoryItem | null>(null);
  const {
    setPinned,
    error: pinError,
    setError: setPinError,
  } = useAnalysisPin();

  // A pin error belongs to the page it happened on, so navigating clears it.
  const [pinErrorPath, setPinErrorPath] = useState(pathname);
  if (pinErrorPath !== pathname) {
    setPinErrorPath(pathname);
    setPinError(null);
  }
  const {
    createShare,
    removeShare,
    isSharing,
    error: shareError,
    setError: setShareError,
  } = useAnalysisShare();
  const {
    remove,
    isDeleting,
    error: deleteError,
    setError: setDeleteError,
  } = useAnalysisDeletion();

  const actions: MenuAnalysisActions = {
    onPin: item => void setPinned(item.analysis_id, !item.pinned),
    onShare: item => {
      setShareError(null);
      setSharing(item);
    },
    onDelete: item => {
      setDeleteError(null);
      setDeleting(item);
    },
  };
  const lists: MenuLists = {
    pinned: pinned?.items ?? [],
    pinnedTotal: pinned?.count ?? 0,
    recent,
    pendingCount,
    newestPendingId,
    canFilterHistory: limits?.history_tools !== false,
    actions,
    pinError,
  };

  // The hook refreshes the lists, and the open report is refetched here.
  const applyShare = async (analysisId: string, token: string | null) => {
    setSharing(current => current && { ...current, share_token: token });
    await mutate(`/analysis/${analysisId}`);
  };

  const handleShareCreate = async () => {
    if (!sharing) return;
    const token = await createShare(sharing.analysis_id);
    if (token) await applyShare(sharing.analysis_id, token);
  };

  const handleShareRemove = async () => {
    if (!sharing) return;
    if (await removeShare(sharing.analysis_id))
      await applyShare(sharing.analysis_id, null);
  };

  const handleShareClose = () => {
    if (isSharing) return;
    setShareError(null);
    setSharing(null);
  };

  const handleDeleteConfirm = async () => {
    if (!deleting) return;
    const reportPath = `/app/analisis/${deleting.analysis_id}`;
    if (!(await remove(deleting.analysis_id))) return;
    setDeleting(null);
    // The open report of a deleted Analysis would only show its absence.
    if (pathname === reportPath) {
      close();
      router.push('/app/historial');
    }
  };

  const handleDeleteCancel = () => {
    if (isDeleting) return;
    setDeleteError(null);
    setDeleting(null);
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = sharing?.share_token
    ? `${origin}/r/${sharing.share_token}`
    : null;

  return (
    <>
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r border-line bg-card pt-2 pb-2 transition-all duration-300 md:flex print:hidden ${collapsed ? 'w-16 items-center px-0' : 'w-66.5 px-1.5'}`}
      >
        <SidebarContent
          lists={lists}
          onCollapse={() => setCollapsed(true)}
          onExpand={() => setCollapsed(false)}
          collapsed={collapsed}
        />
      </aside>

      <div className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-line bg-card/90 px-4 backdrop-blur-sm md:hidden print:hidden">
        <button
          type="button"
          aria-label={t('open')}
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="relative inline-flex size-9 items-center justify-center rounded-lg border border-line text-body transition hover:bg-surface"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            className="size-5"
          >
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          {/* Dot signalling a pending Analysis, whose details live in the drawer. */}
          {pendingCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute -top-1 -right-1 size-2.5 animate-pulse rounded-full bg-primary"
            />
          )}
        </button>
        <Link href="/app/analisis" className="flex items-center">
          <Wordmark className="text-base" />
        </Link>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={close}
            aria-hidden="true"
          />
          <aside className="absolute top-0 left-0 flex h-full w-70 max-w-[85%] flex-col overflow-y-auto border-r border-line bg-card px-4.5 pt-6.5 pb-5.5">
            <SidebarContent lists={lists} onNavigate={close} />
          </aside>
        </div>
      )}

      <ShareDialog
        open={sharing !== null}
        reportTitle={
          sharing ? getAnalysisTitle(sharing, tReport('untitled')) : ''
        }
        shareUrl={shareUrl}
        isSharing={isSharing}
        error={shareError}
        onCreate={handleShareCreate}
        onRemove={handleShareRemove}
        onClose={handleShareClose}
        locked={limits?.share === false}
      />

      <ConfirmDialog
        open={deleting !== null}
        title={tDeletion('title')}
        description={
          deleting
            ? tDeletion('text', {
                title: getAnalysisTitle(deleting, tReport('untitled')),
              })
            : ''
        }
        isConfirming={isDeleting}
        errorMessage={deleteError}
        onConfirm={handleDeleteConfirm}
        onCancel={handleDeleteCancel}
      />
    </>
  );
}
