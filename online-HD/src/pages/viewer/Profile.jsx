import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { Link } from 'react-router-dom';
import { errorText, getMe, getMySubscriptions } from '../../api';
import { ROLE_LABEL } from '../../roles';

const formatDate = (value) => (value ? dayjs(value).format('D MMMM YYYY') : '—');

export default function Profile() {
  const [profile, setProfile] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getMe()
      .then((res) => setProfile(res.data.data))
      .catch((err) => setError(errorText(err, 'Не удалось загрузить профиль')));
    getMySubscriptions()
      .then((res) => {
        const rows = res.data.data || [];
        setSubscription(rows.find((row) => row.status_code === 'active' || row.status_code === 'trial') || null);
      })
      .catch(() => setSubscription(null));
  }, []);

  if (error) return <p className="error-text">{error}</p>;
  if (!profile) return <p className="muted">Загрузка профиля…</p>;

  const name = [profile.firstName, profile.lastName].filter(Boolean).join(' ') || 'Без имени';
  const roles = (profile.roles || []).map((role) => ROLE_LABEL[role] || role).join(', ');

  return (
    <div>
      <h2>Информация об аккаунте</h2>
      <div className="profile-head">
        <span className="avatar avatar-lg">{(profile.firstName || profile.email || 'H')[0].toUpperCase()}</span>
        <div>
          <strong>{name}</strong>
          <p className="muted">{profile.email}</p>
          <p className="muted">{roles}</p>
        </div>
      </div>
      <dl className="info-grid">
        <div><dt>Телефон</dt><dd>{profile.phone || 'Не указан'}</dd></div>
        <div><dt>Аккаунт создан</dt><dd>{formatDate(profile.createdAt)}</dd></div>
      </dl>
      <div className="status-card">
        <div>
          <p className="eyebrow">Подписка</p>
          <h3>{subscription ? subscription.plan_name : 'Нет подписки'}</h3>
          <p className="muted">
            {subscription
              ? `${subscription.status_name} · до ${subscription.end_date ? dayjs(subscription.end_date).format('DD.MM.YYYY') : '—'}`
              : 'Тариф назначает биллинг-менеджер'}
          </p>
        </div>
        <Link className="gold-btn" to="/watch/account/subscription">Управление</Link>
      </div>
    </div>
  );
}
