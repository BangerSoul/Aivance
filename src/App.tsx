import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { StoreProvider, useStore } from './lib/store';
import Layout from './components/Layout';
import CaptureListener from './components/CaptureListener';
import FollowUpReminders from './components/FollowUpReminders';
import SavedSearchAlerts from './components/SavedSearchAlerts';
import { registerDeepLinkHandler } from './lib/auth';

const Welcome = lazy(() => import('./pages/Welcome'));
const Home = lazy(() => import('./pages/Home'));
const Jobs = lazy(() => import('./pages/Jobs'));
const JobDetail = lazy(() => import('./pages/JobDetail'));
const Resume = lazy(() => import('./pages/Resume'));
const Roadmap = lazy(() => import('./pages/Roadmap'));
const InterviewCoach = lazy(() => import('./pages/InterviewCoach'));
const CoverLetter = lazy(() => import('./pages/CoverLetter'));
const Assistant = lazy(() => import('./pages/Assistant'));
const Pipeline = lazy(() => import('./pages/Pipeline'));
const Company = lazy(() => import('./pages/Company'));
const Profile = lazy(() => import('./pages/Profile'));
const Settings = lazy(() => import('./pages/Settings'));
const AuthCallback = lazy(() => import('./pages/AuthCallback'));

function PageFallback() {
  return (
    <div className="card empty" style={{ margin: '24px auto', maxWidth: 420 }}>
      <span className="ms">hourglass_top</span>
      <span className="small muted">Loading…</span>
    </div>
  );
}

function AppRoutes() {
  const { state, ready } = useStore();
  const location = useLocation();

  if (!ready) return <PageFallback />;
  if (!state.settings.onboarded && location.pathname !== '/welcome' && location.pathname !== '/auth/callback') {
    return <Navigate to="/welcome" replace />;
  }

  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/welcome" element={<Welcome />} />
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/jobs/:id" element={<JobDetail />} />
          <Route path="/resume" element={<Resume />} />
          <Route path="/roadmap" element={<Roadmap />} />
          <Route path="/interview" element={<InterviewCoach />} />
          <Route path="/cover-letter" element={<CoverLetter />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="/company/:id" element={<Company />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

function DeepLinkHandler() {
  const navigate = useNavigate();
  useEffect(() => registerDeepLinkHandler(() => {
    navigate('/auth/callback', { replace: true });
  }), [navigate]);
  return null;
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <DeepLinkHandler />
        <CaptureListener />
        <FollowUpReminders />
        <SavedSearchAlerts />
        <AppRoutes />
      </HashRouter>
    </StoreProvider>
  );
}
