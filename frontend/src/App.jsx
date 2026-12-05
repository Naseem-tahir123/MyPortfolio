import { lazy, Suspense } from 'react';
import { createBrowserRouter, createRoutesFromElements, Route, RouterProvider } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout';
import Home from './pages/Home';
import ProjectsIndex from './pages/ProjectsIndex';
import ProjectDetail from './pages/ProjectDetail';
import NotFound from './pages/NotFound';

// Admin code stays out of the public bundle: every admin component comes from the
// same lazily imported module, so it is one chunk loaded only on /admin routes.
const loadAdmin = () => import('./admin');
const adminPart = (name) => lazy(() => loadAdmin().then((m) => ({ default: m[name] })));

const AdminRoot = adminPart('AdminRoot');
const LoginPage = adminPart('LoginPage');
const RequireAuth = adminPart('RequireAuth');
const AdminLayout = adminPart('AdminLayout');
const Dashboard = adminPart('Dashboard');
const ComingSoon = adminPart('ComingSoon');
const ProjectsList = adminPart('ProjectsList');
const ProjectEditor = adminPart('ProjectEditor');
const SkillsList = adminPart('SkillsList');
const ProfileEditor = adminPart('ProfileEditor');

// A data router (not <BrowserRouter>) so admin editors can block navigation with
// unsaved changes (useBlocker).
export const routes = createRoutesFromElements(
    <>
        <Route element={<PublicLayout />}>
            <Route index element={<Home />} />
            <Route path="projects" element={<ProjectsIndex />} />
            <Route path="projects/:slug" element={<ProjectDetail />} />
            <Route path="*" element={<NotFound />} />
        </Route>

        <Route
            path="admin"
            element={
                <Suspense fallback={null}>
                    <AdminRoot />
                </Suspense>
            }
        >
            {/* Public: the only admin route outside the guard. */}
            <Route path="login" element={<LoginPage />} />

            <Route
                element={
                    <RequireAuth>
                        <AdminLayout />
                    </RequireAuth>
                }
            >
                <Route index element={<Dashboard />} />
                <Route path="projects" element={<ProjectsList />} />
                <Route path="projects/new" element={<ProjectEditor />} />
                <Route path="projects/:id" element={<ProjectEditor />} />
                <Route path="skills" element={<SkillsList />} />
                <Route path="profile" element={<ProfileEditor />} />
                <Route path="*" element={<ComingSoon title="Page not found" message="This admin page does not exist." />} />
            </Route>
        </Route>
    </>
);

const router = createBrowserRouter(routes);

function App() {
    return <RouterProvider router={router} />;
}

export default App;
