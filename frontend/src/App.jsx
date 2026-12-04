import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout';
import Home from './pages/Home';
import ProjectsIndex from './pages/ProjectsIndex';
import ProjectDetail from './pages/ProjectDetail';
import NotFound from './pages/NotFound';

// Admin code stays out of the public bundle.
const AdminLayout = lazy(() => import('./layouts/AdminLayout'));

const AdminHome = () => (
    <div className="p-8">
        <h1 className="text-h3">Admin</h1>
        <p className="mt-2 text-muted">The admin dashboard is not built yet.</p>
    </div>
);

function App() {
    return (
        <Router>
            <Routes>
                <Route element={<PublicLayout />}>
                    <Route index element={<Home />} />
                    <Route path="projects" element={<ProjectsIndex />} />
                    <Route path="projects/:slug" element={<ProjectDetail />} />
                    <Route path="*" element={<NotFound />} />
                </Route>

                <Route
                    path="admin/*"
                    element={
                        <Suspense fallback={null}>
                            <AdminLayout />
                        </Suspense>
                    }
                >
                    <Route path="*" element={<AdminHome />} />
                </Route>
            </Routes>
        </Router>
    );
}

export default App;
