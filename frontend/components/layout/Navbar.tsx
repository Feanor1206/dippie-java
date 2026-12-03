import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { ChevronDown, LogIn, Menu, MessageCircle, Moon, Search, Sun, X } from 'lucide-react';
import { BrandWordmark } from '@/components/ui/Brand';
import { scrollToHashTarget } from '@/lib/hashScroll';
import { getUserInitials } from '@/lib/labels';
import * as motion from '@/lib/motion';
import { useWatchlist } from '@/lib/context/WatchlistContext';
import { useAuth } from '@/lib/context/AuthContext';
import { useOptionalScreenTime } from '@/lib/context/ScreenTimeContext';
import { ChildAvatarBadge } from '@/features/profiles/components/ChildAvatarBadge';
import { ExitKidModeDialog } from '@/features/profiles/components/ExitKidModeDialog';
import { useDetectedStandaloneFilmCount } from '@/features/profiles/components/KidModeDashboard';
import { ScreenTimeChip } from '@/features/profiles/components/ScreenTimeChip';

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const [preferSiblingSwitch, setPreferSiblingSwitch] = useState(false);
  const [fallbackReducedMotion, setFallbackReducedMotion] = useState(false);
  const [fallbackLargeText, setFallbackLargeText] = useState(false);
  const [darkMode, setDarkMode] = useState(() =>
    typeof document !== 'undefined' && document.documentElement?.classList?.contains('dark') === true,
  );

  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const openAtEnd = useRef(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { pathname, hash } = useLocation();
  const { watchlist, openChat } = useWatchlist();
  const {
    user,
    isAuthenticated,
    openAuthModal,
    logout,
    isKidMode,
    activeProfile,
    childProfiles = [],
    parentModeEnabled,
    openProfilePicker,
  } = useAuth();
  const motionPref = typeof motion.useReducedMotion === 'function' ? motion.useReducedMotion() : null;
  const isReducedMotion = motionPref ? motionPref.reduced : fallbackReducedMotion;
  const handleToggleMotion = () => {
    if (motionPref) {
      motionPref.toggle();
    } else {
      setFallbackReducedMotion((prev) => !prev);
    }
  };
  const largeTextPref = typeof motion.useLargeText === 'function' ? motion.useLargeText() : null;
  const isLargeText = largeTextPref ? largeTextPref.largeText : fallbackLargeText;
  const handleToggleLargeText = () => {
    if (largeTextPref) {
      largeTextPref.toggle();
    } else {
      setFallbackLargeText((prev) => !prev);
    }
  };

  const kidMode = Boolean(isKidMode);
  const detectedStandaloneCount =
    typeof useDetectedStandaloneFilmCount === 'function' ? useDetectedStandaloneFilmCount(kidMode) : null;
  const zeroStandaloneFilms = detectedStandaloneCount === 0;
  const canPickChild = Boolean(isAuthenticated && !kidMode && parentModeEnabled && childProfiles.length > 0);
  const screenTime = typeof useOptionalScreenTime === 'function' ? useOptionalScreenTime() : null;
  const showAdmin = user?.role === 'ROLE_ADMIN' && !kidMode;
  const siblingCount = Array.isArray(childProfiles)
    ? childProfiles.filter((item) => item.id !== activeProfile?.id).length
    : 0;

  const primaryNavLinks = [
    { name: 'Trang chủ', href: '/' },
    { name: 'Phim bộ', href: '/series' },
    { name: 'Kho phim', href: '/search' },
    { name: 'Thư viện', href: '/profile', count: watchlist.length },
    ...(!kidMode ? [{ name: 'Gia đình', href: '/gia-dinh' }] : []),
  ];
  const adminLinks = showAdmin
    ? [
        { name: 'Báo lỗi video', href: '/admin/reports' },
        { name: 'Nhập dữ liệu', href: '/admin/import' },
        { name: 'Người dùng', href: '/admin/users' },
        { name: 'Thống kê', href: '/admin/stats' },
        { name: 'Nhật ký', href: '/admin/audit' },
      ]
    : [];
  const desktopNavLinks = showAdmin
    ? [...primaryNavLinks, { name: 'Quản trị', href: '/admin/reports' }]
    : primaryNavLinks;

  const handleToggleDarkMode = () => {
    const next = !darkMode;
    document.documentElement.classList.toggle('dark', next);
    setDarkMode(next);
    try {
      window.localStorage.setItem('dippie:theme', next ? 'dark' : 'light');
    } catch {}
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const menuItems = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

  useEffect(() => {
    if (!userDropdownOpen) return;
    const items = menuItems();
    (openAtEnd.current ? items.at(-1) : items[0])?.focus();
  }, [userDropdownOpen]);

  const onUserMenuKey = (event: React.KeyboardEvent) => {
    const items = menuItems();
    if (event.key === 'Escape') {
      event.preventDefault();
      setUserDropdownOpen(false);
      menuTriggerRef.current?.focus();
      return;
    }
    if (items.length === 0 || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLElement);
    const next = event.key === 'Home' ? 0
      : event.key === 'End' ? items.length - 1
      : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  };

  const isActiveLink = (href: string) => pathname === href
    || (href === '/series' && pathname.startsWith('/series/'))
    || (href === '/search' && pathname.startsWith('/movies/'))
    || (href === '/admin/reports' && pathname.startsWith('/admin'));

  const userDisplayName = kidMode && activeProfile ? activeProfile.name : (user?.fullName || user?.username);
  const userInitials = getUserInitials(userDisplayName, 'U');

  const openExitDialog = (siblingFirst = false) => {
    setPreferSiblingSwitch(siblingFirst);
    setExitDialogOpen(true);
  };

  return (
    <>
      <header className="comic-navbar sticky top-0 z-40">
        <nav aria-label="Điều hướng chính" className="page-shell flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-4 xl:gap-8">
            <Link
              to="/"
              aria-label="Dieppie, trang chủ"
              className="flex min-h-[44px] min-w-0 items-center rounded-md"
            >
              <BrandWordmark />
            </Link>

            <div className="hidden shrink-0 items-center gap-0.5 lg:flex xl:gap-1">
              {desktopNavLinks.map((link) => {
                const isActive = isActiveLink(link.href);
                return (
                  <Link
                    key={link.name}
                    to={link.href}
                    data-testid={link.href === '/gia-dinh' ? 'nav-family-link' : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    className="nav-link"
                  >
                    {link.name}
                    {link.count !== undefined && link.count > 0 && (
                      <span className="ml-1 rounded-full bg-surface-elevated px-1.5 py-0.5 text-[0.6875rem] font-semibold text-brand-dark">
                        {link.count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="hidden lg:flex shrink-0 items-center gap-2.5">
            {canPickChild && (
              <button
                type="button"
                data-testid="header-pick-child-button"
                onClick={() => openProfilePicker?.()}
                className="btn-secondary whitespace-nowrap px-2.5"
              >
                Chọn bé
              </button>
            )}

            <button
              type="button"
              aria-label="Hỏi CineBot"
              title="Nhờ CineBot tìm phim theo tên, nhân vật hoặc cảnh phim bạn nhớ"
              onClick={openChat}
              className="nav-cinebot btn-secondary whitespace-nowrap px-3"
            >
              <MessageCircle size={17} aria-hidden="true" />
              CineBot
            </button>

            <button
              type="button"
              aria-label="Chế độ tối"
              aria-pressed={darkMode}
              title={darkMode ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
              onClick={handleToggleDarkMode}
              className="icon-button aria-pressed:bg-mint"
            >
              {darkMode ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
            </button>

          {isAuthenticated && user ? (
            <div className="relative" ref={dropdownRef} onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setUserDropdownOpen(false);
            }}>
              <button
                type="button"
                ref={menuTriggerRef}
                data-testid="nav-user-dropdown-button"
                aria-haspopup="menu"
                aria-controls={userDropdownOpen ? 'account-menu' : undefined}
                aria-expanded={userDropdownOpen}
                onClick={() => {
                  openAtEnd.current = false;
                  setUserDropdownOpen((prev) => !prev);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    openAtEnd.current = event.key === 'ArrowUp';
                    if (userDropdownOpen) {
                      const items = menuItems();
                      (openAtEnd.current ? items.at(-1) : items[0])?.focus();
                    } else setUserDropdownOpen(true);
                  } else if (event.key === 'Escape') setUserDropdownOpen(false);
                }}
                className="flex min-h-[44px] items-center gap-2 rounded-lg border border-surface-border bg-surface px-2.5 py-1 text-xs text-ink hover:border-ink transition-colors cursor-pointer"
              >
                {kidMode && activeProfile ? (
                  <ChildAvatarBadge avatarKey={activeProfile.avatarKey} size="sm" />
                ) : (
                  <div className="grid h-6 w-6 place-items-center rounded bg-brand text-[0.6875rem] font-bold text-ink border border-ink/30">
                    {userInitials}
                  </div>
                )}
                <span className="hidden max-w-[110px] truncate font-medium xl:inline">{userDisplayName}</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>

              {userDropdownOpen && (
                <div
                  id="account-menu"
                  ref={menuRef}
                  role="menu"
                  onKeyDown={onUserMenuKey}
                  aria-label="Danh mục tài khoản"
                  className="motion-menu-enter absolute right-0 mt-2 w-60 rounded-xl border-2 border-ink bg-paper-white p-2 shadow-brand z-50"
                >
                  <div className="px-2.5 py-2 border-b border-surface-border/40">
                    <p className="text-xs font-bold text-ink truncate">{userDisplayName}</p>
                    <p className="text-[0.6875rem] text-muted truncate">
                      {kidMode ? 'Hồ sơ trẻ em' : user.email}
                    </p>
                  </div>

                  <div className="mt-1.5 space-y-0.5">
                    <Link
                      to="/profile"
                      role="menuitem"
                      tabIndex={-1}
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex min-h-[44px] items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-mint/60 transition-colors"
                    >
                      Thư viện
                    </Link>
                    {!kidMode && (
                      <Link
                        to="/gia-dinh"
                        role="menuitem"
                        tabIndex={-1}
                        data-testid="nav-family-menu-item"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex min-h-[44px] items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-mint/60 transition-colors"
                      >
                        Gia đình &amp; Hồ sơ bé
                      </Link>
                    )}
                    {!kidMode && (
                      <Link
                        to="/account"
                        role="menuitem"
                        tabIndex={-1}
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex min-h-[44px] items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-mint/60 transition-colors"
                      >
                        Cài đặt tài khoản
                      </Link>
                    )}
                    <Link
                      to="/lich-su"
                      role="menuitem"
                      tabIndex={-1}
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex min-h-[44px] items-center rounded-md px-2.5 text-xs font-medium text-ink hover:bg-mint/60 transition-colors"
                    >
                      Lịch sử xem
                    </Link>
                    {canPickChild && (
                      <button
                        type="button"
                        role="menuitem"
                        tabIndex={-1}
                        data-testid="nav-switch-profile-button"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          openProfilePicker?.();
                        }}
                        className="flex min-h-[44px] w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-mint/60 transition-colors cursor-pointer"
                      >
                        Chọn bé
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      data-testid="nav-motion-reduce-toggle"
                      onClick={() => handleToggleMotion()}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-mint/60 transition-colors cursor-pointer"
                    >
                      <span>Giảm chuyển động</span>
                      <span className="rounded border border-ink/30 bg-surface-muted px-1.5 py-0.5 text-[0.625rem] font-bold">
                        {isReducedMotion ? 'Đang bật' : 'Đang tắt'}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      data-testid="nav-large-text-toggle"
                      onClick={() => handleToggleLargeText()}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-mint/60 transition-colors cursor-pointer"
                    >
                      <span>Cỡ chữ lớn</span>
                      <span className="rounded border border-ink/30 bg-surface-muted px-1.5 py-0.5 text-[0.625rem] font-bold">
                        {isLargeText ? 'Đang bật' : 'Đang tắt'}
                      </span>
                    </button>
                  </div>

                  <div className="mt-1.5 pt-1.5 border-t border-surface-border/40">
                    {kidMode ? (
                      <button
                        type="button"
                        role="menuitem"
                        tabIndex={-1}
                        data-testid="nav-exit-kid-mode-menu-item"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          openExitDialog(false);
                        }}
                        className="flex min-h-[44px] w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold text-brand-dark hover:bg-mint/60 transition-colors cursor-pointer"
                      >
                        Thoát hồ sơ trẻ em
                      </button>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        tabIndex={-1}
                        onClick={() => {
                          setUserDropdownOpen(false);
                          logout();
                        }}
                        className="flex min-h-[44px] w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-500/10 transition-colors cursor-pointer"
                      >
                        Đăng xuất
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              data-testid="nav-login-button"
              onClick={() => openAuthModal('login')}
              className="nav-login whitespace-nowrap px-4"
            >
              Đăng nhập
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 lg:hidden">
          {canPickChild && (
            <button
              type="button"
              data-testid="tablet-pick-child-button"
              onClick={() => openProfilePicker?.()}
              className="btn-secondary hidden px-2.5 md:inline-flex"
            >
              Chọn bé
            </button>
          )}

          <Link
            to="/search"
            data-testid="mobile-search-link"
            aria-label="Tìm phim"
            onClick={() => setOpen(false)}
            className="icon-button"
          >
            <Search size={18} aria-hidden="true" />
            <span className="hidden sm:max-lg:inline">Tìm</span>
          </Link>

          <button
            type="button"
            data-testid="mobile-cinebot-launcher"
            aria-label="Mở trợ lý tìm phim CineBot"
            onClick={openChat}
            className="icon-button nav-cinebot min-h-[44px]"
          >
            <MessageCircle size={18} aria-hidden="true" />
            <span className="hidden sm:inline">CineBot</span>
          </button>

          {isAuthenticated ? (
            <button
              type="button"
              data-testid="mobile-avatar-button"
              aria-label={open ? 'Đóng tài khoản và danh mục' : `Mở tài khoản ${userDisplayName || ''}`.trim()}
              aria-expanded={open}
              aria-controls={open ? 'mobile-navigation' : undefined}
              onClick={() => setOpen((prev) => !prev)}
              className="icon-button bg-mint font-bold"
            >
              {kidMode && activeProfile ? (
                <ChildAvatarBadge avatarKey={activeProfile.avatarKey} size="sm" />
              ) : (
                userInitials
              )}
            </button>
          ) : (
            <button
              type="button"
              aria-label="Đăng nhập"
              onClick={() => openAuthModal('login')}
              className="nav-login px-2.5 sm:px-3"
            >
              <LogIn size={18} className="min-[375px]:hidden" aria-hidden="true" />
              <span className="hidden min-[375px]:inline">Đăng nhập</span>
            </button>
          )}

          <button
            ref={mobileTriggerRef}
            type="button"
            aria-label={open ? 'Đóng danh mục' : 'Mở danh mục'}
            aria-expanded={open}
            aria-controls={open ? 'mobile-navigation' : undefined}
            onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}
            onClick={() => setOpen((prev) => !prev)}
            className="icon-button"
          >
            {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </nav>

      {open && (
        <div id="mobile-navigation" onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            setOpen(false);
            mobileTriggerRef.current?.focus();
          }
        }} className="mobile-navigation motion-accordion-open lg:hidden">
          <div className="flex flex-col gap-2">
            {isAuthenticated && user && (
              <div className="mb-2 flex items-center justify-between gap-3 rounded-xl border border-surface-border bg-surface p-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  {kidMode && activeProfile ? (
                    <ChildAvatarBadge avatarKey={activeProfile.avatarKey} size="sm" />
                  ) : (
                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-ink/30 bg-brand text-xs font-bold text-ink">
                      {userInitials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{userDisplayName}</p>
                    <p className="truncate text-xs text-muted">
                      {kidMode ? 'Đang mở hồ sơ trẻ em' : user.email}
                    </p>
                  </div>
                </div>
                {canPickChild && (
                  <button
                    type="button"
                    data-testid="mobile-switch-profile"
                    onClick={() => {
                      setOpen(false);
                      openProfilePicker?.();
                    }}
                    className="btn-primary min-h-[44px] shrink-0 px-3 text-xs font-bold"
                  >
                    Chọn bé
                  </button>
                )}
              </div>
            )}

            {primaryNavLinks.map((link) => {
              const isActive = isActiveLink(link.href);
              return (
                <Link
                  key={link.name}
                  to={link.href}
                  data-testid={link.href === '/gia-dinh' ? 'mobile-family-link' : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                  className={`flex min-h-[44px] items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-mint/60 text-ink font-bold border border-ink/40'
                      : 'text-muted hover:bg-surface-hover hover:text-ink'
                  }`}
                >
                  <span>{link.name}</span>
                  {link.count !== undefined && link.count > 0 && (
                    <span className="text-xs text-brand-dark font-semibold">({link.count})</span>
                  )}
                </Link>
              );
            })}

            {adminLinks.length > 0 && (
              <div className="mt-2 border-t border-surface-border/40 pt-3">
                <p className="px-3.5 pb-1 text-xs font-bold text-muted">Quản trị</p>
                <div className="flex flex-col gap-1">
                  {adminLinks.map((link) => {
                    const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
                    return (
                      <Link
                        key={link.href}
                        to={link.href}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => setOpen(false)}
                        className={`flex min-h-[44px] items-center rounded-lg px-3.5 py-2 text-sm font-medium ${
                          isActive
                            ? 'bg-mint/60 text-ink font-bold border border-ink/40'
                            : 'text-muted hover:bg-surface-hover hover:text-ink'
                        }`}
                      >
                        {link.name}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-3 mt-2 border-t border-surface-border/40 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  openChat();
                }}
                className="btn-primary min-h-[44px] w-full justify-center text-sm"
              >
                Hỏi CineBot
              </button>

              <button
                type="button"
                aria-label="Chế độ tối"
                aria-pressed={darkMode}
                onClick={handleToggleDarkMode}
                className="btn-secondary w-full justify-between px-4 text-xs"
              >
                <span>Chế độ tối</span>
                <span className="font-bold">{darkMode ? 'Đang bật' : 'Đang tắt'}</span>
              </button>

              <button
                type="button"
                data-testid="mobile-motion-reduce-toggle"
                onClick={() => handleToggleMotion()}
                className="btn-secondary min-h-[44px] w-full justify-between px-4 text-xs"
              >
                <span>Giảm chuyển động</span>
                <span className="font-bold">{isReducedMotion ? 'Đang bật' : 'Đang tắt'}</span>
              </button>

              <button
                type="button"
                data-testid="mobile-large-text-toggle"
                onClick={() => handleToggleLargeText()}
                className="btn-secondary min-h-[44px] w-full justify-between px-4 text-xs"
              >
                <span>Cỡ chữ lớn</span>
                <span className="font-bold">{isLargeText ? 'Đang bật' : 'Đang tắt'}</span>
              </button>

              {isAuthenticated && (
                <>
                  {!kidMode && (
                    <Link
                      to="/account"
                      data-testid="mobile-account-link"
                      onClick={() => setOpen(false)}
                      className="btn-secondary min-h-[44px] w-full justify-center text-xs"
                    >
                      Cài đặt tài khoản
                    </Link>
                  )}
                  <Link
                    to="/lich-su"
                    onClick={() => setOpen(false)}
                    className="btn-secondary min-h-[44px] w-full justify-center text-xs"
                  >
                    Lịch sử xem
                  </Link>
                  {kidMode ? (
                    <button
                      type="button"
                      data-testid="mobile-exit-kid-mode"
                      onClick={() => {
                        setOpen(false);
                        openExitDialog(false);
                      }}
                      className="btn-secondary min-h-[44px] w-full justify-center text-xs font-bold text-brand-dark"
                    >
                      Thoát hồ sơ trẻ em
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="mobile-logout"
                      onClick={() => {
                        setOpen(false);
                        logout();
                      }}
                      className="btn-secondary min-h-[44px] w-full justify-center text-xs text-red-800 hover:text-red-800"
                    >
                      Đăng xuất
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

        {exitDialogOpen && (
          <ExitKidModeDialog
            open={exitDialogOpen}
            preferSiblingSwitch={preferSiblingSwitch}
            onClose={() => {
              setExitDialogOpen(false);
              setPreferSiblingSwitch(false);
            }}
          />
        )}
      </header>

      {isAuthenticated && kidMode && (
        <div
          data-testid="kid-mode-banner"
          className="border-b border-ink/20 bg-honey/50 sm:sticky sm:top-[var(--header-height)] sm:z-[35]"
        >
          <div className="page-shell flex flex-wrap items-center justify-between gap-2 py-1.5 sm:py-2">
            <div className="flex min-w-0 items-center gap-2">
              <ChildAvatarBadge avatarKey={activeProfile?.avatarKey} size="sm" />
              <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="inline-flex items-center rounded-full border border-ink/30 bg-paper-white px-2 py-0.5 text-[0.625rem] font-bold text-brand-dark">
                  Hồ sơ trẻ em
                </span>
                <span className="truncate text-xs sm:text-sm font-bold text-ink">
                  {activeProfile?.name || 'Chế độ trẻ em'}
                </span>
                {screenTime?.isLimited && (
                  <ScreenTimeChip
                    data-testid="profile-bar-screen-time-chip"
                    remainingSeconds={screenTime.remainingSeconds}
                    locked={screenTime.isLocked}
                    variant="bar"
                  />
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <Link
                to="/#goc-cua-be"
                onClick={(event) => {
                  if (pathname === '/' && hash === '#goc-cua-be') {
                    event.preventDefault();
                    scrollToHashTarget('goc-cua-be');
                  }
                }}
                data-testid="kid-mode-dashboard-link"
                className="btn-secondary min-h-[44px] px-2.5 sm:px-3 py-1.5 text-xs font-bold"
              >
                {zeroStandaloneFilms ? 'Nhiệm vụ của bé' : 'Nhiệm vụ & Vé phim'}
              </Link>
              {siblingCount > 0 && (
                <button
                  type="button"
                  data-testid="kid-switch-sibling-button"
                  onClick={() => openExitDialog(true)}
                  className="btn-secondary min-h-[44px] px-2.5 sm:px-3 py-1.5 text-xs font-bold"
                >
                  Đổi bé
                </button>
              )}
              <button
                type="button"
                data-testid="exit-kid-mode-button"
                onClick={() => openExitDialog(false)}
                className="btn-secondary min-h-[44px] px-2.5 sm:px-3 py-1.5 text-xs font-bold"
              >
                Thoát hồ sơ trẻ em
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
