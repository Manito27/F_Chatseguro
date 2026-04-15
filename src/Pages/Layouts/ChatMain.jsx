import React, { useEffect, useMemo, useState } from 'react';
import {
  UserOutlined,
  MessageOutlined,
  SettingOutlined,
  LogoutOutlined,
  ProfileOutlined,
  LoginOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  KeyOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  MoonOutlined,
  SunOutlined,
} from '@ant-design/icons';
import {
  Layout,
  Menu,
  Avatar,
  Dropdown,
  Space,
  Badge,
  Button,
  theme,
  Typography,
  ConfigProvider,
  Segmented,
  Tag,
  Drawer,
  Grid,
} from 'antd';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { authApi } from '../../utils/api';
import { useAuth } from '../../utils/AuthContext';

const { Header, Content, Footer, Sider } = Layout;
const { Title, Text } = Typography;

const ChatMain = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const {
    token: { colorBgContainer, colorTextSecondary, borderRadiusLG },
  } = theme.useToken();

  const isLogged = Boolean(user);
  const displayName = useMemo(() => {
    if (!user) return 'Convidado';
    if (user.first_name || user.last_name) {
      return [user.first_name, user.last_name].filter(Boolean).join(' ');
    }
    return user.username || 'Conta';
  }, [user]);

  const subLabel = isLogged ? user?.email || 'Conta ativa' : 'Entrar ou criar conta';

  const menuItems = [
    { key: '/app/conversas', icon: <MessageOutlined />, label: 'Conversas' },
    { key: '/app/criptografia', icon: <KeyOutlined />, label: 'Criptografia' },
    { key: '/app/assinaturas', icon: <LockOutlined />, label: 'Assinaturas & Hash' },
    { key: '/app/pki', icon: <SafetyCertificateOutlined />, label: 'PKI / Certificados' },
    { key: '/app/config', icon: <SettingOutlined />, label: 'Configurações' },
  ];

  const profileMenuItems = [
    { key: 'account', icon: <ProfileOutlined />, label: 'Minha conta' },
    { key: 'login', icon: <LoginOutlined />, label: isLogged ? 'Trocar/entrar' : 'Login' },
    { type: 'divider' },
    { key: 'logout', icon: <LogoutOutlined />, label: 'Sair', danger: true, disabled: !isLogged },
  ];

  const selectedKey = menuItems.find(item => location.pathname.startsWith(item.key))?.key || '/app/conversas';

  const handleProfileClick = async ({ key }) => {
    if (key === 'account') {
      navigate('/app/config');
      return;
    }

    if (key === 'login') {
      navigate('/');
      return;
    }

    if (key === 'logout') {
      try {
        await authApi.logout();
      } catch {
        // backend may estar offline; segue com logout local
      }
      logout();
      navigate('/');
    }
  };

  useEffect(() => {
    if (!isMobile) {
      setMobileMenuOpen(false);
    } else {
      setCollapsed(true);
    }
  }, [isMobile]);

  const navCollapsed = isMobile ? false : collapsed;

  const menuContent = (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div
        style={{
          borderRadius: borderRadiusLG,
          padding: navCollapsed ? '12px 10px' : '14px 16px',
          background: isDark ? 'rgba(16,24,40,0.85)' : 'rgba(255,255,255,0.92)',
          border: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(0,0,0,0.06)',
          boxShadow: isDark ? '0 20px 40px rgba(0,0,0,0.45)' : '0 16px 40px rgba(15,23,42,0.12)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          marginBottom: 4,
        }}
      >
        {!navCollapsed && (
          <div>
            <Text strong style={{ display: 'block', fontSize: 15, color: isDark ? '#e5edff' : undefined }}>
              ChatSeguro
            </Text>
            <Text style={{ fontSize: 12, color: isDark ? 'rgba(226,232,240,0.8)' : colorTextSecondary }}>
              Canal cifrado
            </Text>
          </div>
        )}
      </div>

      <Menu
        mode="inline"
        selectedKeys={[selectedKey]}
        items={menuItems}
        onClick={({ key }) => {
          navigate(key);
          setMobileMenuOpen(false);
        }}
        style={{
          border: 'none',
          background: isDark ? 'rgba(16,24,40,0.7)' : 'rgba(255,255,255,0.92)',
          borderRadius: borderRadiusLG,
          padding: 8,
          boxShadow: isDark ? '0 18px 50px rgba(0,0,0,0.45)' : '0 14px 36px rgba(15,23,42,0.1)',
          backdropFilter: 'blur(10px)',
          flex: 1,
          minHeight: 0,
        }}
      />
    </div>
  );

  const handleMenuToggle = () => {
    if (isMobile) {
      setMobileMenuOpen(prev => !prev);
    } else {
      setCollapsed(prev => !prev);
    }
  };

  const toggleIcon = isMobile
    ? mobileMenuOpen
      ? <MenuFoldOutlined />
      : <MenuUnfoldOutlined />
    : collapsed
      ? <MenuUnfoldOutlined />
      : <MenuFoldOutlined />;

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          fontFamily: "'Space Grotesk', 'Inter', system-ui, -apple-system, sans-serif",
          borderRadiusLG: 18,
        },
      }}
    >
      <Layout
        style={{
          minHeight: '100vh',
          background: isDark
            ? '#0b1221'
            : 'linear-gradient(135deg, #f8fbff 0%, #eef2ff 35%, #ecfeff 100%)',
        }}
      >
        <div
          aria-hidden
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            background: `
              radial-gradient(800px at 20% 20%, rgba(34,211,238,0.15), transparent 50%),
              radial-gradient(700px at 80% 0%, rgba(129,140,248,0.18), transparent 55%),
              radial-gradient(900px at 60% 70%, rgba(16,185,129,0.12), transparent 55%)
            `,
            zIndex: 0,
          }}
        />

        {!isMobile && (
          <Sider
            breakpoint="lg"
            collapsedWidth={72}
            collapsible
            trigger={null}
            collapsed={collapsed}
            onCollapse={setCollapsed}
            theme={isDark ? 'dark' : 'light'}
            style={{
              position: 'sticky',
              top: 0,
              height: '100vh',
              padding: 16,
              background: 'transparent',
              borderRight: 'none',
              zIndex: 2,
            }}
            width={240}
          >
            {menuContent}
          </Sider>
        )}

        {isMobile && (
          <Drawer
            placement="left"
            open={mobileMenuOpen}
            onClose={() => setMobileMenuOpen(false)}
            width={280}
            closable={false}
            styles={{
              body: { padding: 16, background: 'transparent' },
              content: { background: 'transparent' },
            }}
            maskStyle={{ backdropFilter: 'blur(4px)' }}
          >
            {menuContent}
          </Drawer>
        )}

        <Layout style={{ position: 'relative', zIndex: 1 }}>
          <Header
            style={{
              margin: isMobile ? '12px 12px 0' : '16px 16px 0',
              padding: isMobile ? '12px 14px' : '14px 18px',
              background: isDark ? 'rgba(16,24,40,0.88)' : 'rgba(255,255,255,0.92)',
              borderRadius: borderRadiusLG,
              border: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(0,0,0,0.05)',
              boxShadow: isDark ? '0 22px 60px rgba(0,0,0,0.55)' : '0 18px 46px rgba(15,23,42,0.14)',
              backdropFilter: 'blur(12px)',
              display: 'flex',
              alignItems: 'center',
              position: 'sticky',
              top: 0,
              zIndex: 3,
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: 1200,
                margin: '0 auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <Space size={12} align="center" wrap>
                <Button
                  type="text"
                  icon={toggleIcon}
                  onClick={handleMenuToggle}
                  aria-label="Alternar menu lateral"
                  style={{
                    color: isDark ? '#e5edff' : '#0f172a',
                    borderRadius: 12,
                    width: 38,
                    height: 38,
                  }}
                />

                <div style={{ lineHeight: 1.2 }}>
                  <Text strong style={{ display: 'block', color: isDark ? '#e5edff' : undefined }}>
                    ChatSeguro
                  </Text>
                  <Text style={{ fontSize: 12, color: isDark ? 'rgba(226,232,240,0.8)' : colorTextSecondary }}>
                    Comunicação segura · {selectedKey.replace('/app/', '').toUpperCase()}
                  </Text>
                </div>

                <Space size={6} wrap>
                  <Tag color="green">TLS 1.3</Tag>
                  <Tag color="blue">AES-256-GCM</Tag>
                  <Tag color="purple">PGP</Tag>
                </Space>
              </Space>

              <Space size={14} align="center" wrap>
                <Segmented
                  size="small"
                  value={isDark ? 'dark' : 'light'}
                  onChange={val => setIsDark(val === 'dark')}
                  options={[
                    { label: <SunOutlined />, value: 'light' },
                    { label: <MoonOutlined />, value: 'dark' },
                  ]}
                />
                <Dropdown menu={{ items: profileMenuItems, onClick: handleProfileClick }} placement="bottomRight" arrow>
                  <Button
                    type="text"
                    style={{
                      padding: '4px 8px',
                      height: 'auto',
                      borderRadius: 14,
                      border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.06)',
                    }}
                  >
                    <Space size={10} style={{ cursor: 'pointer' }}>
                      <Badge dot color={isLogged ? 'green' : 'red'} offset={[-2, 6]}>
                        <Avatar
                          size={44}
                          style={{
                            background: isDark ? 'linear-gradient(135deg,#22d3ee,#818cf8)' : 'linear-gradient(135deg,#0ea5e9,#6366f1)',
                            boxShadow: '0 10px 28px rgba(14,165,233,0.35)',
                          }}
                          icon={
                            isLogged ? (
                              <UserOutlined style={{ color: isDark ? '#0b1221' : 'white' }} />
                            ) : (
                              <LoginOutlined style={{ color: isDark ? '#0b1221' : 'white' }} />
                            )
                          }
                          src={isLogged ? 'https://api.dicebear.com/7.x/initials/svg?seed=' + displayName : undefined}
                        />
                      </Badge>
                      <div style={{ textAlign: 'left', minWidth: 140 }}>
                        <Text strong style={{ color: isDark ? '#e5edff' : undefined }}>
                          {displayName}
                        </Text>
                        <br />
                        <Text style={{ fontSize: 12, color: isDark ? 'rgba(226,232,240,0.8)' : colorTextSecondary }}>
                          {subLabel}
                        </Text>
                      </div>
                    </Space>
                  </Button>
                </Dropdown>
              </Space>
            </div>
          </Header>

          <Content style={{ margin: isMobile ? '12px' : '16px', minHeight: 'calc(100vh - 180px)' }}>
            <div
              style={{
                borderRadius: borderRadiusLG + 2,
                padding: isMobile ? 14 : 18,
                background: isDark ? 'rgba(12,18,32,0.86)' : 'rgba(255,255,255,0.95)',
                border: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(0,0,0,0.05)',
                boxShadow: isDark ? '0 28px 80px rgba(0,0,0,0.55)' : '0 24px 60px rgba(15,23,42,0.12)',
                backdropFilter: 'blur(12px)',
              }}
            >
              <Outlet />
            </div>
          </Content>

          <Footer
            style={{
              padding: isMobile ? '10px 14px 18px' : '10px 24px 22px',
              background: 'transparent',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <Text style={{ color: colorTextSecondary }}>
              ChatSeguro ©{new Date().getFullYear()} — Comunicação em tempo real cifrada
            </Text>
            <Text style={{ fontSize: 12, color: colorTextSecondary }}>@2026_Apelido1_Apelido2_Apelido3#</Text>
          </Footer>
        </Layout>
      </Layout>
    </ConfigProvider>
  );
};

export default ChatMain;
