// Single entry for the admin area. App.jsx lazy-loads this module, so all admin code
// (and adminApi) lands in one chunk that the public site never downloads.
export { default as AdminRoot } from './AdminRoot';
export { default as LoginPage } from './LoginPage';
export { default as RequireAuth } from './RequireAuth';
export { default as AdminLayout } from './AdminLayout';
export { default as Dashboard } from './Dashboard';
export { default as ComingSoon } from './ComingSoon';
