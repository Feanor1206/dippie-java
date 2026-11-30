import React, { useMemo } from 'react';
import { Link } from 'react-router';
import { BrandWordmark } from '@/components/ui/Brand';
import { type CatalogGenreOption } from '@/lib/services/catalogService';
import { useCatalogGenres } from '@/lib/hooks/useCatalogData';
import * as motion from '@/lib/motion';

const FALLBACK_FOOTER_GENRES: CatalogGenreOption[] = [
  { id: 'family', label: 'Phim gia đình', count: 1 },
  { id: 'comedy', label: 'Hài hước', count: 1 },
];

function formatFooterGenreLabel(option: CatalogGenreOption): string {
  if (option.id.toLowerCase() === 'family' || option.label.trim() === 'Gia đình') {
    return 'Phim gia đình';
  }
  return option.label;
}

export function Footer() {
  const fetchedGenres = useCatalogGenres();
  const motionPref = typeof motion.useReducedMotion === 'function' ? motion.useReducedMotion() : { reduced: false, toggle: () => {} };
  const largeTextPref = typeof motion.useLargeText === 'function' ? motion.useLargeText() : { largeText: false, toggle: () => {} };
  const genreLinks = useMemo(() => {
    if (!fetchedGenres || fetchedGenres.length === 0) return FALLBACK_FOOTER_GENRES;
    const nonDefault = fetchedGenres.filter((g) => g.count > 0 && g.id.toLowerCase() !== 'animation');
    const chosen = (nonDefault.length > 0 ? nonDefault : fetchedGenres.filter((g) => g.count > 0)).slice(0, 2);
    return chosen.length > 0 ? chosen : FALLBACK_FOOTER_GENRES;
  }, [fetchedGenres]);

  return (
    <footer className="comic-footer">
      <div className="page-shell grid gap-4 py-8 lg:grid-cols-[auto_1fr] lg:gap-x-12">
        <Link
          to="/"
          aria-label="Dieppie, trang chủ"
          className="inline-flex min-h-[44px] w-fit items-center rounded-md"
        >
          <BrandWordmark variant="lockup" />
        </Link>
        <nav aria-label="Liên kết cuối trang" className="flex flex-wrap gap-x-5 text-sm font-medium">
          <Link to="/series" className="footer-link">
            Phim bộ
          </Link>
          <Link to="/search" className="footer-link">
            Kho phim
          </Link>
          {genreLinks.map((g) => (
            <Link key={g.id} to={`/search?genre=${encodeURIComponent(g.id)}`} className="footer-link">
              {formatFooterGenreLabel(g)}
            </Link>
          ))}
          <Link to="/profile" className="footer-link">
            Thư viện
          </Link>
          <Link to="/gia-dinh" className="footer-link">
            Góc gia đình
          </Link>
          <Link to="/dieu-khoan" className="footer-link">Điều khoản sử dụng</Link>
          <Link to="/quyen-rieng-tu" className="footer-link">Chính sách quyền riêng tư</Link>
        </nav>
        <div className="footer-utilities lg:col-span-2">
          <span>© Dieppie 2026</span>
          <div className="flex flex-wrap gap-x-4">
            <button
              type="button"
              data-testid="motion-reduce-toggle"
              aria-pressed={motionPref.reduced}
              onClick={motionPref.toggle}
              className="footer-link cursor-pointer"
            >
              {motionPref.reduced ? 'Đã giảm chuyển động' : 'Giảm chuyển động'}
            </button>
            <button
              type="button"
              data-testid="footer-large-text-toggle"
              aria-pressed={largeTextPref.largeText}
              onClick={largeTextPref.toggle}
              className="footer-link cursor-pointer"
            >
              {largeTextPref.largeText ? 'Đã bật cỡ chữ lớn' : 'Cỡ chữ lớn'}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
