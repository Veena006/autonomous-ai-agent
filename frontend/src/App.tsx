import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LabProvider } from './context/LabContext';
import { LabLayout } from './components/layout/LabLayout';

const AgentHub = lazy(() => import('./pages/AgentHub').then((m) => ({ default: m.AgentHub })));
const AgentWorkspace = lazy(() =>
  import('./pages/AgentWorkspace').then((m) => ({ default: m.AgentWorkspace })),
);
const MissionControl = lazy(() =>
  import('./pages/MissionControl').then((m) => ({ default: m.MissionControl })),
);
const ProjectsPage = lazy(() =>
  import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })),
);
const ProjectUpload = lazy(() =>
  import('./pages/ProjectUpload').then((m) => ({ default: m.ProjectUpload })),
);
const ResultsPage = lazy(() =>
  import('./pages/ResultsPage').then((m) => ({ default: m.ResultsPage })),
);
const ProjectAnalyzer = lazy(() =>
  import('./pages/ProjectAnalyzer').then((m) => ({ default: m.ProjectAnalyzer })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() =>
  import('./pages/SignupPage').then((m) => ({ default: m.SignupPage })),
);

const PageLoader: React.FC = () => (
  <div className="flex items-center justify-center min-h-[50vh]">
    <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-slate-800 bg-[#0b101d] text-xs font-mono text-emerald-300">
      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
      <span>Loading laboratory module...</span>
    </div>
  </div>
);

export const App: React.FC = () => {
  return (
    <LabProvider>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route
              path="/*"
              element={
                <LabLayout>
                  <Suspense fallback={<PageLoader />}>
                    <Routes>
                      <Route path="/" element={<AgentHub />} />
                      <Route path="/workspace" element={<AgentWorkspace />} />
                      <Route path="/missions" element={<MissionControl />} />
                      <Route path="/projects" element={<ProjectsPage />} />
                      <Route path="/upload" element={<ProjectUpload />} />
                      <Route path="/analyzer" element={<ProjectAnalyzer />} />
                      <Route path="/analyzer/:projectId" element={<ProjectAnalyzer />} />
                      <Route path="/results" element={<ResultsPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </Suspense>
                </LabLayout>
              }
            />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </LabProvider>
  );
};

export default App;
