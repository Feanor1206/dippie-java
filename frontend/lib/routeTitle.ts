const EXACT_ROUTE_TITLES: Record<string, string> = {
  '/': 'Dieppie · Phim hoạt hình',
  '/series': 'Phim bộ · Dieppie',
  '/search': 'Kho phim · Dieppie',
  '/profile': 'Thư viện · Dieppie',
  '/gia-dinh': 'Gia đình · Dieppie',
  '/dieu-khoan': 'Điều khoản sử dụng · Dieppie',
  '/quyen-rieng-tu': 'Chính sách quyền riêng tư · Dieppie',
  '/dat-lai-mat-khau': 'Đặt lại mật khẩu · Dieppie',
  '/quen-mat-khau': 'Quên mật khẩu · Dieppie',
  '/lich-su': 'Lịch sử xem · Dieppie',
  '/admin/reports': 'Báo lỗi video · Dieppie',
  '/account': 'Cài đặt tài khoản · Dieppie',
  '/admin/import': 'Nhập dữ liệu · Dieppie',
  '/admin/users': 'Quản lý người dùng · Dieppie',
  '/admin/stats': 'Thống kê · Dieppie',
  '/admin/audit': 'Nhật ký hệ thống · Dieppie',
};

export function resolveRouteTitle(pathname: string): string {
  const normalized = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (Object.prototype.hasOwnProperty.call(EXACT_ROUTE_TITLES, normalized)) {
    return EXACT_ROUTE_TITLES[normalized];
  }
  if (normalized.startsWith('/series/')) {
    return 'Xem phim bộ · Dieppie';
  }
  if (normalized.startsWith('/movies/')) {
    return 'Chi tiết phim · Dieppie';
  }
  return 'Không tìm thấy trang · Dieppie';
}
