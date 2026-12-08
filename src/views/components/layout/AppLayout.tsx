import { ProLayout } from "@ant-design/pro-components";
import { Outlet, useNavigate, useLocation } from "react-router";
import { useState } from "react";
import { Alert, Avatar, Grid, Tooltip } from "antd";
import {
  LogoutOutlined,
  UserOutlined,
  DashboardOutlined,
  StockOutlined,
  LineChartOutlined,
  ShoppingCartOutlined,
  RiseOutlined,
  BankOutlined,
  EnvironmentOutlined,
  TeamOutlined,
  BookOutlined,
  FundOutlined,
  TableOutlined,
} from "@ant-design/icons";
import { useAuth } from "@/context/AuthContext";
import { canAccess } from "@/lib/access";
import { BRAND, BRAND_TINT } from "@/lib/theme";
import { useOnline } from "@/lib/pwa";

const menuItems = [
  { path: "/", name: "Dashboard", icon: <DashboardOutlined /> },
  { path: "/inventory", name: "Inventory", icon: <StockOutlined /> },
  { path: "/sales", name: "Sales", icon: <LineChartOutlined /> },
  { path: "/folder-analysis", name: "Folder Sales Analysis", icon: <TableOutlined /> },
  { path: "/area-sales", name: "Area Sales", icon: <EnvironmentOutlined /> },
  { path: "/order-book", name: "Folder Order Book", icon: <BookOutlined /> },
  { path: "/purchases", name: "Purchases", icon: <ShoppingCartOutlined /> },
  { path: "/gross-profit", name: "Gross Profit", icon: <FundOutlined /> },
  { path: "/forecast", name: "Forecast", icon: <RiseOutlined /> },
  { path: "/ledger", name: "Ledger & P&L", icon: <BankOutlined /> },
  { path: "/users", name: "Users", icon: <TeamOutlined /> },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, role, signOut } = useAuth();
  const visibleItems = menuItems.filter((item) => canAccess(role, item.path));
  // Phones get a slide-out menu. Track it here so picking a page (or the
  // profile link) closes it — ProLayout only does that for its own links.
  const isMobile = !Grid.useBreakpoint().md;
  const online = useOnline();
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 768);
  const go = (path: string) => {
    navigate(path);
    if (isMobile) setCollapsed(true);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  return (
    <ProLayout
      title="PE Dashboard"
      logo={<img src="/logo.png" alt="" style={{ height: 28, width: 28 }} />}
      layout="side"
      route={{ routes: visibleItems }}
      location={location}
      collapsed={collapsed}
      onCollapse={setCollapsed}
      siderWidth={220}
      token={{
        sider: {
          colorTextMenuSelected: BRAND,
          colorBgMenuItemSelected: BRAND_TINT,
          colorTextMenuActive: BRAND,
        },
      }}
      fixSiderbar
      menuItemRender={(item, dom) => (
        <span onClick={() => item.path && go(item.path)}>{dom}</span>
      )}
      menuFooterRender={() => (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "12px 16px",
            borderTop: "1px solid rgba(0,0,0,0.06)",
          }}
        >
          <Avatar
            size={32}
            icon={<UserOutlined />}
            style={{ cursor: "pointer", flexShrink: 0 }}
            onClick={() => go("/profile")}
          />
          <span
            onClick={() => go("/profile")}
            style={{
              flex: 1,
              fontSize: 13,
              cursor: "pointer",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {user?.email?.split("@")[0]}
          </span>
          <Tooltip title="Sign Out">
            <LogoutOutlined
              onClick={handleSignOut}
              style={{ fontSize: 16, cursor: "pointer", color: "#ff4d4f" }}
            />
          </Tooltip>
        </div>
      )}
    >
      {!online && (
        <Alert
          banner
          type="warning"
          message="You're offline — figures can't refresh until you're back online."
        />
      )}
      <Outlet />
    </ProLayout>
  );
}
