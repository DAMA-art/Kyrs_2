import { NavLink } from 'react-router-dom';
import PageTransition from '../../components/common/PageTransition';

const LINKS = [
  { to: '/watch/account', label: 'Профиль', end: true },
  { to: '/watch/account/subscription', label: 'Подписка' },
  { to: '/watch/account/payments', label: 'Платежи' },
  { to: '/watch/account/settings', label: 'Настройки' },
];

export default function AccountLayout() {
  return (
    <section className="account-shell">
      <aside className="account-nav">
        <p className="eyebrow">Аккаунт</p>
        <h1>Мой профиль</h1>
        {LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.end}>{link.label}</NavLink>
        ))}
      </aside>
      <div className="account-panel">
        <PageTransition />
      </div>
    </section>
  );
}
