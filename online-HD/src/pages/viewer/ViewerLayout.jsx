import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import useAuthStore from '../../store/authStore';
import usePresence from '../../hooks/usePresence';
import PageTransition from '../../components/common/PageTransition';
import { isStaff } from '../../roles';

const TABS = [
  { to: '/watch', label: 'Главная', end: true },
  { to: '/watch/movies', label: 'Фильмы' },
  { to: '/watch/series', label: 'Сериалы' },
  { to: '/watch/docs', label: 'Документальное' },
  { to: '/watch/collections', label: 'Подборки' },
  { to: '/watch/favorites', label: 'Избранное' },
  { to: '/watch/history', label: 'История' },
];

export default function ViewerLayout() {
  const navigate = useNavigate();
  usePresence();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setQuery(params.get('q') || '');
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'Аккаунт';
  const initials = (user?.firstName?.[0] || user?.email?.[0] || 'H').toUpperCase();

  const onSearch = (event) => {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/watch/search?q=${encodeURIComponent(value)}` : '/watch');
  };

  return (
    <div className="watch-shell">
      <header className="cinema-header">
        <div className="cinema-top">
          <NavLink to="/watch" end className="cinema-logo">
            <span className="cinema-mark">HD</span>
            <span>Онлайн HD</span>
          </NavLink>
          <form className="cinema-search" onSubmit={onSearch}>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Фильмы, сериалы, мультфильмы"
              aria-label="Поиск"
            />
            <button type="submit">Найти</button>
          </form>
          <div className="cinema-tools">
            {isStaff(user?.roles) ? (
              <button type="button" className="ghost-btn" onClick={() => navigate('/')}>Панель</button>
            ) : null}
            <div className="account-menu">
              <button type="button" className="account-btn" onClick={() => setMenuOpen((open) => !open)}>
                <span className="avatar">{initials}</span>
                <span className="account-name">{name}</span>
              </button>
              {menuOpen ? (
                <div className="account-drop">
                  <button type="button" onClick={() => navigate('/watch/account')}>Мой аккаунт</button>
                  <button type="button" onClick={() => navigate('/watch/account/subscription')}>Подписка</button>
                  <button type="button" onClick={() => navigate('/watch/account/payments')}>Платежи</button>
                  <button type="button" onClick={() => navigate('/watch/account/settings')}>Настройки</button>
                  <button type="button" className="danger" onClick={async () => { await logout(); navigate('/login'); }}>Выйти</button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
        <nav className="cinema-tabs">
          {TABS.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.end}>
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="watch-main">
        <PageTransition groupAccount />
      </main>
      <footer className="cinema-footer">Онлайн HD · каталог, подборки и личный аккаунт зрителя</footer>
    </div>
  );
}
