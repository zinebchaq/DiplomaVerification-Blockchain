import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { WalletProvider } from "./hooks/WalletContext";
import "./styles/app.css";

const HomePage = lazy(() =>
  import("./pages/HomePage").then((module) => ({ default: module.HomePage })),
);
const AdminPage = lazy(() =>
  import("./pages/AdminPage").then((module) => ({ default: module.AdminPage })),
);
const InstitutionPage = lazy(() =>
  import("./pages/InstitutionPage").then((module) => ({ default: module.InstitutionPage })),
);
const StudentPage = lazy(() =>
  import("./pages/StudentPage").then((module) => ({ default: module.StudentPage })),
);
const VerifyPage = lazy(() =>
  import("./pages/VerifyPage").then((module) => ({ default: module.VerifyPage })),
);
const NotFoundPage = lazy(() =>
  import("./pages/NotFoundPage").then((module) => ({ default: module.NotFoundPage })),
);

function LoadingPage() {
  return <div className="page-loading">Chargement…</div>;
}

export default function App() {
  return (
    <WalletProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route
              index
              element={
                <Suspense fallback={<LoadingPage />}>
                  <HomePage />
                </Suspense>
              }
            />
            <Route
              path="admin"
              element={
                <Suspense fallback={<LoadingPage />}>
                  <AdminPage />
                </Suspense>
              }
            />
            <Route
              path="institution"
              element={
                <Suspense fallback={<LoadingPage />}>
                  <InstitutionPage />
                </Suspense>
              }
            />
            <Route
              path="student"
              element={
                <Suspense fallback={<LoadingPage />}>
                  <StudentPage />
                </Suspense>
              }
            />
            <Route
              path="verify"
              element={
                <Suspense fallback={<LoadingPage />}>
                  <VerifyPage />
                </Suspense>
              }
            />
            <Route
              path="*"
              element={
                <Suspense fallback={<LoadingPage />}>
                  <NotFoundPage />
                </Suspense>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </WalletProvider>
  );
}
