import { lazy } from "react";
import { Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

const LandingPage = lazy(() => import("@/pages/LandingPage"));
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const SignupPage = lazy(() => import("@/pages/SignupPage"));
const AgentHub = lazy(() => import("@/pages/AgentHub"));
const ProjectUpload = lazy(() => import("@/pages/ProjectUpload"));
const MissionControl = lazy(() => import("@/pages/MissionControl"));
const AgentWorkspace = lazy(() => import("@/pages/AgentWorkspace"));
const ResultsPage = lazy(() => import("@/pages/ResultsPage"));
const HistoryPage = lazy(() => import("@/pages/HistoryPage"));
const StyleGuide = lazy(() => import("@/pages/StyleGuide"));
const NotFound = lazy(() => import("@/pages/NotFound"));
const AnalysisPage = lazy(() => import("@/pages/AnalysisPage"));
const BugsPage = lazy(() => import("@/pages/BugsPage"));

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<LandingPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignupPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="hub" element={<AgentHub />} />
          <Route path="upload" element={<ProjectUpload />} />

          <Route path="mission" element={<MissionControl />} />
          <Route path="analysis" element={<AnalysisPage />} />
          <Route path="bugs" element={<BugsPage />} />
          <Route path="repair" element={<MissionControl />} />
          <Route path="features" element={<MissionControl />} />

          <Route path="workspace" element={<AgentWorkspace />} />
          <Route path="review" element={<ResultsPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="design" element={<StyleGuide />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}