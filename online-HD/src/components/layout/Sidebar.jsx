import { useEffect, useState } from 'react';
import { Button, Layout, Menu } from 'antd';
import {
  DashboardOutlined,
  UserOutlined,
  VideoCameraOutlined,
  CreditCardOutlined,
  GiftOutlined,
  BarChartOutlined,
  AuditOutlined,
  SafetyCertificateOutlined,
  InboxOutlined,
  TeamOutlined,
  IdcardOutlined,
  AppstoreOutlined,
  CommentOutlined,
  TagsOutlined,
  PercentageOutlined,
  NotificationOutlined,
  PieChartOutlined,
  CloudServerOutlined,
  KeyOutlined,
  SafetyOutlined,
  LogoutOutlined,
} from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import { DEFAULT_GRANTS, PAGE_ROLES, ROLE_LABEL, routesFor } from '../../roles';
import { loadGrants } from '../../access';

const { Sider } = Layout;

const staffItems = [
  { key: '/', icon: <DashboardOutlined />, label: 'Дашборд', hint: 'Сводка' },
  { key: '/content', icon: <VideoCameraOutlined />, label: 'Контент', hint: 'Каталог фильмов' },
  { key: '/people', icon: <IdcardOutlined />, label: 'Люди', hint: 'Актёры и группа' },
  { key: '/collections', icon: <AppstoreOutlined />, label: 'Подборки', hint: 'Тематические наборы' },
  { key: '/reviews', icon: <CommentOutlined />, label: 'Отзывы', hint: 'Оценки зрителей' },
  { key: '/tariffs', icon: <TagsOutlined />, label: 'Тарифы', hint: 'Планы подписки' },
  { key: '/offers', icon: <PercentageOutlined />, label: 'Предложения', hint: 'Скидки на период' },
  { key: '/subscriptions', icon: <TeamOutlined />, label: 'Подписки', hint: 'Доступ зрителей' },
  { key: '/payments', icon: <CreditCardOutlined />, label: 'Платежи', hint: 'Оплаты, возвраты, споры' },
  { key: '/promocodes', icon: <GiftOutlined />, label: 'Промокоды', hint: 'Скидки' },
  { key: '/campaigns', icon: <NotificationOutlined />, label: 'Кампании', hint: 'Рекламные акции' },
  { key: '/audience', icon: <PieChartOutlined />, label: 'Аудитория', hint: 'Зрители и каналы' },
  { key: '/statistics', icon: <BarChartOutlined />, label: 'Статистика', hint: 'Просмотры и выручка' },
];

const adminItems = [
  { key: '/users', icon: <UserOutlined />, label: 'Пользователи', hint: 'Роли и блокировка' },
  { key: '/access', icon: <SafetyCertificateOutlined />, label: 'Права', hint: 'Доступ сотрудников' },
  { key: '/audit', icon: <AuditOutlined />, label: 'Аудит', hint: 'Журнал действий' },
  { key: '/copies', icon: <InboxOutlined />, label: 'Копии и архивы', hint: 'Резерв и выгрузка' },
  { key: '/monitoring', icon: <CloudServerOutlined />, label: 'Мониторинг', hint: 'Метрики сервера' },
  { key: '/encryption', icon: <KeyOutlined />, label: 'Шифрование', hint: 'Ключи и криптография' },
  { key: '/protection', icon: <SafetyOutlined />, label: 'Защита данных', hint: 'Требования хранения' },
];

const BRAND = {
  admin: ['Админ', 'Управление базой кинотеатра'],
  content_manager: ['Контент', 'Каталог и публикации'],
  billing: ['Биллинг', 'Подписки и платежи'],
  marketer: ['Маркетинг', 'Промокоды и кампании'],
};

const brandFor = (roles) => {
  const code = ['admin', 'content_manager', 'billing', 'marketer'].find((role) => roles.includes(role));
  return BRAND[code] || ['Панель', 'Онлайн HD'];
};

const navLabel = (item, collapsed) => (
  collapsed ? item.label : (
    <span className="admin-nav-label">
      <span>{item.label}</span>
      <span className="admin-nav-hint">{item.hint}</span>
    </span>
  )
);

const Sidebar = ({ collapsed, narrow, onNavigate }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const userRoles = user?.roles || [];
  const isAdmin = userRoles.includes('admin');
  const [allowed, setAllowed] = useState(() => routesFor(userRoles, DEFAULT_GRANTS));

  useEffect(() => {
    if (isAdmin) return undefined;
    let active = true;
    loadGrants().then((grants) => {
      if (active) setAllowed(routesFor(userRoles, grants));
    });
    return () => {
      active = false;
    };
  }, [isAdmin, userRoles.join('|')]);

  const source = isAdmin ? adminItems : staffItems.filter((item) => {
    if (item.key === '/') return true;
    if (allowed) return allowed.has(item.key);
    return (PAGE_ROLES[item.key] || []).some((role) => userRoles.includes(role));
  });
  const visibleItems = source.map((item) => ({
    key: item.key,
    icon: item.icon,
    label: navLabel(item, collapsed),
  }));

  const selectedKey = [...(isAdmin ? adminItems : staffItems)].find((item) => (
    item.key === '/'
      ? location.pathname === '/'
      : location.pathname.startsWith(item.key)
  ))?.key || (isAdmin ? '/users' : '/');

  const [brandTitle, brandHint] = brandFor(userRoles);
  const name = [user?.lastName, user?.firstName].filter(Boolean).join(' ') || user?.email || 'Пользователь';
  const roleName = userRoles.map((role) => ROLE_LABEL[role]).filter(Boolean)[0] || '';

  const leave = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <Sider
      collapsible
      collapsed={collapsed}
      collapsedWidth={narrow ? 0 : 80}
      trigger={null}
      width={268}
      className={narrow && !collapsed ? 'admin-sider admin-sider-overlay' : 'admin-sider'}
    >
      <div className="admin-brand admin-brand-stack">
        {!collapsed && <span className="admin-brand-kicker">База кинотеатра</span>}
        <span className="admin-brand-title">{collapsed ? 'HD' : brandTitle}</span>
        {!collapsed && <span className="admin-brand-hint">{brandHint}</span>}
      </div>
      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[selectedKey]}
        items={visibleItems}
        onClick={({ key }) => {
          navigate(key);
          onNavigate?.();
        }}
      />
      <div className="admin-userbar">
          {!collapsed && (
            <div className="admin-userbar-name">
              <strong>{name}</strong>
              <span>{roleName}</span>
            </div>
          )}
          <Button icon={<LogoutOutlined />} onClick={leave}>
            {collapsed ? null : 'Выйти'}
          </Button>
        </div>
    </Sider>
  );
};

export default Sidebar;
