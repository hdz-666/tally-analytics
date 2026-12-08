import { Alert, Button, Card, Descriptions, Typography, Divider, Avatar } from "antd";
import { DownloadOutlined, LogoutOutlined, MobileOutlined, UserOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth } from "@/context/AuthContext";
import { ROLE_LABELS } from "@/models/user";
import { isIOS, isStandalone, useInstallPrompt } from "@/lib/pwa";

/** Add-to-home-screen help: a button where the browser supports it
 * (Android Chrome/Edge), step-by-step text for iPhone Safari. */
function InstallApp() {
  const { canPrompt, install } = useInstallPrompt();
  if (isStandalone()) {
    return <Alert type="success" showIcon message="You're using the installed app." />;
  }
  if (canPrompt) {
    return (
      <Button type="primary" icon={<DownloadOutlined />} size="large" onClick={install}>
        Install app on this device
      </Button>
    );
  }
  return (
    <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
      {isIOS() ? (
        <>
          <b>iPhone / iPad:</b> open this site in Safari, tap the <b>Share</b> button, then{" "}
          <b>Add to Home Screen</b>.
        </>
      ) : (
        <>
          <b>Android:</b> open the browser menu (⋮) and tap <b>Install app</b> or <b>Add to Home screen</b>.
          <br />
          <b>iPhone:</b> in Safari, tap <b>Share</b> → <b>Add to Home Screen</b>.
        </>
      )}
    </Typography.Paragraph>
  );
}

export default function Profile() {
  const { user, me, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  const createdAt = user?.created_at
    ? new Date(user.created_at).toLocaleString("en-IN")
    : "—";

  const lastSignIn = user?.last_sign_in_at
    ? new Date(user.last_sign_in_at).toLocaleString("en-IN")
    : "—";

  return (
    <div className="page" style={{ maxWidth: 600 }}>
      <Card>
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 24 }}>
          <Avatar size={64} icon={<UserOutlined />} />
          <div>
            <Typography.Title level={4} style={{ margin: 0 }}>
              {user?.email}
            </Typography.Title>
            <Typography.Text type="secondary">
              {me ? ROLE_LABELS[me.role] : "—"}
            </Typography.Text>
          </div>
        </div>

        <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="Email">{user?.email ?? "—"}</Descriptions.Item>
          <Descriptions.Item label="User ID">
            <Typography.Text copyable style={{ fontSize: 12 }}>
              {user?.id ?? "—"}
            </Typography.Text>
          </Descriptions.Item>
          {me?.role === "company_exec" && (
            <Descriptions.Item label="Categories">
              {me.categories.join(", ") || "—"}
            </Descriptions.Item>
          )}
          <Descriptions.Item label="Account Created">{createdAt}</Descriptions.Item>
          <Descriptions.Item label="Last Sign In">{lastSignIn}</Descriptions.Item>
        </Descriptions>

        <Divider orientation="left" plain>
          <MobileOutlined /> Phone app
        </Divider>
        <InstallApp />

        <Divider />

        <Button
          danger
          icon={<LogoutOutlined />}
          size="large"
          onClick={handleSignOut}
        >
          Sign Out
        </Button>
      </Card>
    </div>
  );
}
