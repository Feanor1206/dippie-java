import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BrandLoading, MascotIllustration } from '@/components/ui/Brand';
import { useAuth } from '@/lib/context/AuthContext';
import * as motion from '@/lib/motion';
import { MAX_CHILD_PROFILES } from '@/lib/services/profileService';
import { ChildAvatarBadge } from '@/features/profiles/components/ChildAvatarBadge';
import { ExitKidModeDialog } from '@/features/profiles/components/ExitKidModeDialog';
import { useDetectedStandaloneFilmCount } from '@/features/profiles/components/KidModeDashboard';
import { ChildProfilesSection } from './ChildProfilesSection';
import { FamilySetupWizard } from './FamilySetupWizard';

export function FamilySettingsPage({
  standaloneFilmCount,
}: {
  standaloneFilmCount?: number;
} = {}) {
  const {
    user,
    token,
    status,
    isAuthenticated,
    isLoading,
    isKidMode,
    activeProfile,
    parentModeEnabled,
    childProfiles,
    openAuthModal,
    retryVerify,
  } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const kidMode = Boolean(isKidMode);
  const setupRequested = searchParams.get('setup') === '1';

  const [wizardOpen, setWizardOpen] = useState<boolean>(() => setupRequested);
  const [wizardDismissedManually, setWizardDismissedManually] = useState(false);
  const [sessionPin, setSessionPin] = useState('');
  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const pageRef = useRef<HTMLElement | null>(null);
  const detectedStandalone = useDetectedStandaloneFilmCount(!isLoading && standaloneFilmCount === undefined);
  const effectiveStandaloneCount =
    typeof standaloneFilmCount === 'number' ? standaloneFilmCount : detectedStandalone;
  const zeroStandaloneFilms = effectiveStandaloneCount === 0;

  motion.useScrollReveal?.(pageRef, [isLoading, isAuthenticated, kidMode, wizardOpen]);

  useEffect(() => {
    if (setupRequested) {
      setWizardOpen(true);
      setWizardDismissedManually(false);
    }
  }, [setupRequested]);

  const shouldShowWizard =
    wizardOpen || (!wizardDismissedManually && (!parentModeEnabled || childProfiles.length === 0));

  const closeWizardToFullSettings = () => {
    setWizardOpen(false);
    setWizardDismissedManually(true);
    if (searchParams.has('setup')) {
      const next = new URLSearchParams(searchParams);
      next.delete('setup');
      setSearchParams(next, { replace: true });
    }
  };

  return (
    <main ref={pageRef} id="main-content" tabIndex={-1} className="page-shell min-h-[75vh] py-8 sm:py-12">
      {status === 'unavailable' && (
        <div
          role="alert"
          className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-900"
        >
          <div className="text-sm">
            <span className="font-bold">Chưa kết nối được máy chủ:</span> Bạn thử kết nối lại để mở cài đặt gia đình.
          </div>
          <button
            type="button"
            onClick={() => void retryVerify()}
            className="btn-secondary min-h-[44px] px-3.5 text-xs font-semibold"
          >
            Thử lại
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="loading-shelf mx-auto max-w-4xl space-y-6">
          <BrandLoading>Đang tải cài đặt gia đình…</BrandLoading>
          <div className="h-36 rounded-xl border border-surface-border bg-surface p-6 animate-pulse" />
          <div className="h-72 rounded-xl border border-surface-border bg-surface p-6 animate-pulse" />
        </div>
      ) : !isAuthenticated || !user || !token ? (
        <section
          data-testid="family-guest-overview"
          aria-labelledby="family-guest-heading"
          className="family-header mx-auto max-w-4xl"
        >
          <div className="family-intro">
            <div>
              <h1 id="family-guest-heading" className="page-title">Góc gia đình</h1>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Khi đăng nhập, ba mẹ có thể tạo hồ sơ riêng cho từng bé với thời lượng xem hợp lý và câu hỏi ôn bài nhẹ nhàng theo đúng độ tuổi.
              </p>
            </div>
            <MascotIllustration slot="family" className="state-illustration" />
          </div>
          <ul className="family-benefits mt-5 grid grid-cols-1 gap-3 text-sm text-ink sm:grid-cols-2">
            <li className="rounded-xl border border-surface-border bg-surface p-4">
              <strong className="block font-bold">Hồ sơ riêng &amp; Mã PIN phụ huynh</strong>
              <span className="mt-1 block text-muted">Lưu riêng lịch sử xem của từng bé, cần mã PIN khi đổi về tài khoản người lớn.</span>
            </li>
            <li className="rounded-xl border border-surface-border bg-surface p-4">
              <strong className="block font-bold">Hẹn giờ xem &amp; Nhắc nghỉ mắt</strong>
              <span className="mt-1 block text-muted">Bạn đồng hành Dieppie nhắc bé nghỉ mắt định kỳ, hết giờ có thể trả lời câu hỏi để cộng thêm phút.</span>
            </li>
            <li className="rounded-xl border border-surface-border bg-surface p-4">
              <strong className="block font-bold">Câu hỏi theo lớp &amp; Nhập tệp CSV</strong>
              <span className="mt-1 block text-muted">Có sẵn câu hỏi từ Mẫu giáo tới Lớp 5, hỗ trợ ba mẹ tự thêm hoặc tải lên từ bảng tính Excel.</span>
            </li>
            <li className="rounded-xl border border-surface-border bg-surface p-4">
              <strong className="block font-bold">
                {zeroStandaloneFilms ? 'Phim thử thách & Nhiệm vụ thưởng giờ' : 'Phim lẻ cuối tuần & Nhiệm vụ'}
              </strong>
              <span className="mt-1 block text-muted">
                {zeroStandaloneFilms
                  ? 'Giao việc tốt hằng ngày để bé nhận thêm phút xem và mở khóa tập phim thử thách cùng ba mẹ.'
                  : 'Khuyến khích bé giữ thói quen tốt trong tuần để mở rạp phim cuối tuần cùng cả nhà.'}
              </span>
            </li>
          </ul>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="family-guest-register-button"
              onClick={() => openAuthModal('register')}
              className="btn-primary min-h-[44px] text-sm font-bold"
            >
              Tạo tài khoản gia đình
            </button>
            <button
              type="button"
              data-testid="family-guest-login-button"
              onClick={() => openAuthModal('login')}
              className="btn-secondary min-h-[44px] text-sm font-semibold"
            >
              Đăng nhập
            </button>
          </div>
        </section>
      ) : kidMode ? (
        <section
          data-testid="family-kid-mode-blocked"
          aria-labelledby="family-kid-mode-heading"
          className="family-header mx-auto max-w-2xl"
        >
          <div className="flex items-center gap-4">
            <ChildAvatarBadge avatarKey={activeProfile?.avatarKey} size="md" />
            <div>
              <span className="text-xs font-bold text-brand-dark">Hồ sơ trẻ em</span>
              <h1 id="family-kid-mode-heading" className="page-title mt-1">
                Mục Gia đình dành riêng cho ba mẹ
              </h1>
            </div>
          </div>
          <p className="mt-4 text-base leading-relaxed text-muted">
            Ba mẹ nhập mã PIN phụ huynh để thoát hồ sơ trẻ em trước khi chỉnh giờ xem hoặc bộ câu hỏi của các bé nhé.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="family-exit-kid-mode-button"
              onClick={() => setExitDialogOpen(true)}
              className="btn-primary min-h-[44px] text-sm font-bold"
            >
              Thoát hồ sơ trẻ em
            </button>
            <Link to="/" className="btn-secondary min-h-[44px] text-sm">
              Về trang chủ
            </Link>
          </div>
          {exitDialogOpen && (
            <ExitKidModeDialog open={exitDialogOpen} onClose={() => setExitDialogOpen(false)} />
          )}
        </section>
      ) : (
        <div className="mx-auto max-w-4xl space-y-8">
          <header className="family-header">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="text-xs font-bold text-brand-dark">Không gian phụ huynh</span>
                <h1 className="page-title mt-1">
                  Gia đình &amp; Hồ sơ của bé
                </h1>
                <p className="mt-1 text-base leading-relaxed text-muted">
                  Quản lý hồ sơ các bé, thời gian xem mỗi ngày, bộ câu hỏi theo lớp và các hoạt động thưởng giờ.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {!shouldShowWizard && childProfiles.length < MAX_CHILD_PROFILES && (
                  <button
                    type="button"
                    data-testid="open-family-wizard-button"
                    onClick={() => {
                      setWizardDismissedManually(false);
                      setWizardOpen(true);
                    }}
                    className="btn-primary min-h-[44px] text-xs sm:text-sm font-bold"
                  >
                    Thiết lập từng bước
                  </button>
                )}
                <Link to="/account" className="btn-secondary min-h-[44px] text-xs sm:text-sm">
                  Tài khoản &amp; Mật khẩu
                </Link>
              </div>
            </div>
          </header>

          {shouldShowWizard ? (
            <FamilySetupWizard
              sessionPin={sessionPin}
              standaloneFilmCount={standaloneFilmCount}
              onPinVerified={setSessionPin}
              onCancel={closeWizardToFullSettings}
            />
          ) : (
            <ChildProfilesSection
              initialSessionPin={sessionPin}
              onSessionPinChange={setSessionPin}
              standaloneFilmCount={standaloneFilmCount}
            />
          )}
        </div>
      )}
    </main>
  );
}
