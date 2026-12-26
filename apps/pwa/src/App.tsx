import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { ComingSoon } from '@/features/ComingSoon';
import { InstallPrompt } from '@/components/InstallPrompt';

// Heavier screens are split into their own chunks (map, charts, assistant).
const CropAnalysisPage = lazy(() => import('@/features/scan/CropAnalysisPage').then((m) => ({ default: m.CropAnalysisPage })));
const PestPage = lazy(() => import('@/features/pests/PestPage').then((m) => ({ default: m.PestPage })));
const TreatmentPage = lazy(() => import('@/features/treatment/TreatmentPage').then((m) => ({ default: m.TreatmentPage })));
const MyFarmPage = lazy(() => import('@/features/farm/MyFarmPage').then((m) => ({ default: m.MyFarmPage })));
const RegisterPage = lazy(() => import('@/features/register/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const LoginPage = lazy(() => import('@/features/register/LoginPage').then((m) => ({ default: m.LoginPage })));
const AssistantPage = lazy(() => import('@/features/assistant/AssistantPage').then((m) => ({ default: m.AssistantPage })));

const Loading = () => (
  <div className="grid h-[60vh] place-items-center">
    <div className="h-10 w-10 animate-spin rounded-full border-4 border-forest-200 border-t-forest-600" />
  </div>
);

const wrap = (el: React.ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>;

const router = createBrowserRouter([
  { path: '/login', element: wrap(<LoginPage />) },
  { path: '/signup', element: wrap(<RegisterPage mode="signup" />) },
  { path: '/profile', element: wrap(<RegisterPage mode="profile" />) },
  { path: '/register', element: <Navigate to="/signup" replace /> },
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/scan', element: wrap(<CropAnalysisPage />) },
      { path: '/pests', element: wrap(<PestPage />) },
      { path: '/treatment', element: wrap(<TreatmentPage />) },
      { path: '/farm', element: wrap(<MyFarmPage />) },
      { path: '/assistant', element: wrap(<AssistantPage />) },
      { path: '*', element: <ComingSoon /> },
    ],
  },
]);

export default function App() {
  return (
    <>
      <RouterProvider router={router} />
      <InstallPrompt />
    </>
  );
}
