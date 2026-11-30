import { Link } from 'react-router';
import { MascotIllustration } from '@/components/ui/Brand';

export default function NotFound() {
  return (
    <main id="main-content" tabIndex={-1} className="page-shell grid min-h-[65vh] place-items-center py-12 text-center">
      <div className="state-panel not-found-panel">
        <MascotIllustration slot="notFound" className="state-illustration" />
        <span className="not-found-code">404</span>
        <h1 className="page-title mt-3">Không tìm thấy trang</h1>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link to="/" className="btn-primary text-xs">
            Về trang chủ
          </Link>
          <Link to="/series" className="btn-secondary text-xs">
            Xem phim bộ
          </Link>
        </div>
      </div>
    </main>
  );
}
