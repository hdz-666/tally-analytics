import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Button, ConfigProvider, Result, Spin } from "antd";
import enUS from "antd/locale/en_US";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { canAccess, homePath } from "@/lib/access";
import { antdTheme } from "@/lib/theme";
import AppLayout from "@/views/components/layout/AppLayout";

// Each page loads on first visit, so the app opens fast on a phone.
const Dashboard = lazy(() => import("@/views/pages/Dashboard"));
const Inventory = lazy(() => import("@/views/pages/Inventory"));
const Sales = lazy(() => import("@/views/pages/Sales"));
const AreaSales = lazy(() => import("@/views/pages/AreaSales"));
const Forecast = lazy(() => import("@/views/pages/Forecast"));
const Profile = lazy(() => import("@/views/pages/Profile"));
const Ledger = lazy(() => import("@/views/pages/Ledger"));
const Users = lazy(() => import("@/views/pages/Users"));
const OrderBook = lazy(() => import("@/views/pages/OrderBook"));
const SalesByLedger = lazy(() => import("@/views/pages/SalesByLedger"));
const Purchases = lazy(() => import("@/views/pages/Purchases"));
const GrossProfit = lazy(() => import("@/views/pages/GrossProfit"));
const FolderSalesAnalysis = lazy(() => import("@/views/pages/FolderSalesAnalysis"));
const Login = lazy(() => import("@/views/pages/Login"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 1000 * 60 * 5, retry: 1 },
  },
});

const pages: { path: string; element: React.ReactNode }[] = [
  { path: "/", element: <Dashboard /> },
  { path: "/inventory", element: <Inventory /> },
  { path: "/sales", element: <Sales /> },
  { path: "/sales/ledgers", element: <SalesByLedger /> },
  { path: "/folder-analysis", element: <FolderSalesAnalysis /> },
  { path: "/area-sales", element: <AreaSales /> },
  { path: "/order-book", element: <OrderBook /> },
  { path: "/purchases", element: <Purchases /> },
  { path: "/gross-profit", element: <GrossProfit /> },
  { path: "/forecast", element: <Forecast /> },
  { path: "/ledger", element: <Ledger /> },
  { path: "/users", element: <Users /> },
  { path: "/profile", element: <Profile /> },
];

function PageSpin() {
  return (
    <div style={{ padding: 48, textAlign: "center" }}>
      <Spin />
    </div>
  );
}

function FullPageSpin() {
  return (
    <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Spin size="large" />
    </div>
  );
}

function ProtectedRoutes() {
  const { session, role, accessError, loading, signOut } = useAuth();

  if (loading) return <FullPageSpin />;

  if (!session) return <Navigate to="/login" replace />;

  if (!role) {
    return (
      <Result
        status="403"
        title="No access"
        subTitle={accessError}
        extra={<Button onClick={signOut}>Sign Out</Button>}
      />
    );
  }

  return (
    <Routes>
      <Route element={<AppLayout />}>
        {pages
          .filter((p) => canAccess(role, p.path))
          .map((p) => (
            <Route
              key={p.path}
              path={p.path}
              element={<Suspense fallback={<PageSpin />}>{p.element}</Suspense>}
            />
          ))}
        {/* Pages this role can't open (and unknown URLs) land on their home page */}
        <Route path="*" element={<Navigate to={homePath(role)} replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ConfigProvider locale={enUS} theme={antdTheme}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<PublicRoute />} />
              <Route path="/*" element={<ProtectedRoutes />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ConfigProvider>
  );
}

function PublicRoute() {
  const { session, loading } = useAuth();
  if (loading) return null;
  if (session) return <Navigate to="/" replace />;
  return (
    <Suspense fallback={<FullPageSpin />}>
      <Login />
    </Suspense>
  );
}
