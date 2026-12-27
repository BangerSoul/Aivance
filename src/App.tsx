import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider, useStore } from './lib/store';
import Layout from './components/Layout';
import CaptureListener from './components/CaptureListener';
import FollowUpReminders from './components/FollowUpReminders';
import Welcome from './pages/Welcome';
import Home from './pages/Home';
import Jobs from './pages/Jobs';
import JobDetail from './pages/JobDetail';
import Resume from './pages/Resume';
import Roadmap from './pages/Roadmap';
import InterviewCoach from './pages/InterviewCoach';
import CoverLetter from './pages/CoverLetter';
import Assistant from './pages/Assistant';
import Pipeline from './pages/Pipeline';
import Company from './pages/Company';
import Profile from './pages/Profile';
import Settings from './pages/Settings';

function AppRoutes() {
  const { state } = useStore();
  const location = useLocation();

  if (!state.settings.onboarded && location.pathname !== '/welcome') {
    return <Navigate to="/welcome" replace />;
  }

  return (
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
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <CaptureListener />
        <FollowUpReminders />
        <AppRoutes />
      </HashRouter>
    </StoreProvider>
  );
}
