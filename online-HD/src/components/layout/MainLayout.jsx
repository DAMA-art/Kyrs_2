import { useEffect, useState } from 'react';
import { ConfigProvider, Layout, theme } from 'antd';
import { Navigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import PageTransition from '../common/PageTransition';
import usePresence from '../../hooks/usePresence';
import useAuthStore from '../../store/authStore';
import { loadGrants } from '../../access';
import { DEFAULT_GRANTS, routesFor } from '../../roles';

const adminTheme = {
  algorithm: theme.darkAlgorithm,
  token: {
    colorPrimary: '#f5c454',
    colorInfo: '#f5c454',
    colorLink: '#f5c454',
    colorBgBase: '#0c0b0a',
    colorBgContainer: '#16130f',
    colorBgElevated: '#1c1916',
    colorBorder: 'rgba(245, 196, 84, 0.22)',
    colorText: '#f7f1e6',
    colorTextSecondary: '#cbbfae',
    fontFamily: 'Manrope, "Segoe UI", sans-serif',
    borderRadius: 12,
  },
  components: {
    Button: {
      primaryColor: '#1b1408',
    },
    Menu: {
      darkItemBg: 'transparent',
      darkSubMenuItemBg: 'transparent',
      darkItemSelectedBg: '#f5c454',
      darkItemSelectedColor: '#1b1408',
      darkItemColor: '#cbbfae',
      darkItemHoverColor: '#f7f1e6',
    },
    Table: {
      headerBg: '#221c16',
      headerColor: '#f5c454',
      headerSplitColor: 'rgba(245, 196, 84, 0.16)',
      borderColor: 'rgba(245, 196, 84, 0.16)',
      rowHoverBg: 'rgba(245, 196, 84, 0.08)',
    },
  },
};

const { Content } = Layout;

const ADMIN_PREFIXES = ['/users', '/access', '/audit', '/copies', '/monitoring', '/encryption', '/protection'];

const MainLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const location = useLocation();
  const roles = useAuthStore((state) => state.user?.roles || []);
  const isAdmin = roles.includes('admin');
  const [allowed, setAllowed] = useState(() => routesFor(roles, DEFAULT_GRANTS));
  usePresence();

  useEffect(() => {
    const media = window.matchMedia('(max-width: 960px)');
    const apply = (matches) => {
      setNarrow(matches);
      if (matches) setCollapsed(true);
    };
    apply(media.matches);
    const onChange = (event) => apply(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (isAdmin) return undefined;
    let active = true;
    loadGrants().then((grants) => {
      if (active) setAllowed(routesFor(roles, grants));
    });
    return () => {
      active = false;
    };
  }, [isAdmin, roles.join('|')]);

  const path = location.pathname;
  let gate = <PageTransition />;
  if (isAdmin && !ADMIN_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    gate = <Navigate to="/users" replace />;
  } else if (!isAdmin && allowed && path !== '/' && !allowed.has(path)) {
    gate = <Navigate to="/" replace />;
  }

  return (
    <ConfigProvider theme={adminTheme}>
      <Layout className="admin-shell">
        <Sidebar
          collapsed={collapsed}
          narrow={narrow}
          onNavigate={() => {
            if (narrow) setCollapsed(true);
          }}
        />
        {narrow && !collapsed ? (
          <button type="button" className="admin-backdrop" aria-label="Закрыть меню" onClick={() => setCollapsed(true)} />
        ) : null}
        <Layout className="admin-main">
          <Header collapsed={collapsed} setCollapsed={setCollapsed} />
          <Content className="admin-content">
            {gate}
          </Content>
        </Layout>
      </Layout>
    </ConfigProvider>
  );
};

export default MainLayout;