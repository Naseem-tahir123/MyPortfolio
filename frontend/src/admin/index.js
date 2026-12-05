// Single entry for the admin area. App.jsx lazy-loads this module, so all admin code
// (and adminApi) lands in one chunk that the public site never downloads.
export { default as AdminRoot } from './AdminRoot';
export { default as LoginPage } from './LoginPage';
export { default as RequireAuth } from './RequireAuth';
export { default as AdminLayout } from './AdminLayout';
export { default as Dashboard } from './Dashboard';
export { default as ComingSoon } from './ComingSoon';
export { default as ProjectsList } from './projects/ProjectsList';
export { default as ProjectEditor } from './projects/ProjectEditor';
export { default as SkillsList } from './skills/SkillsList';
export { default as ProfileEditor } from './profile/ProfileEditor';
