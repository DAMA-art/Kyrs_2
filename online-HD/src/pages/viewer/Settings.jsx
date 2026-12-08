import { useEffect, useState } from 'react';
import { errorText, getMe, updateMe } from '../../api';
import useAuthStore from '../../store/authStore';

const empty = {
  firstName: '',
  lastName: '',
  phone: '',
  currentPassword: '',
  newPassword: '',
};

export default function Settings() {
  const updateUser = useAuthStore((state) => state.updateUser);
  const [form, setForm] = useState(empty);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    getMe()
      .then((res) => {
        const profile = res.data.data;
        setEmail(profile.email);
        setForm((current) => ({
          ...current,
          firstName: profile.firstName || '',
          lastName: profile.lastName || '',
          phone: profile.phone || '',
        }));
      })
      .catch((err) => setError(errorText(err, 'Не удалось загрузить настройки')))
      .finally(() => setLoading(false));
  }, []);

  const setField = (name) => (event) => {
    setForm((current) => ({ ...current, [name]: event.target.value }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        firstName: form.firstName,
        lastName: form.lastName,
        phone: form.phone,
      };
      if (form.newPassword) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
      }
      const { data } = await updateMe(payload);
      updateUser({
        firstName: data.data.firstName,
        lastName: data.data.lastName,
        email: data.data.email,
      });
      setForm((current) => ({ ...current, currentPassword: '', newPassword: '' }));
      setNotice('Изменения сохранены');
    } catch (err) {
      setError(errorText(err, 'Не удалось сохранить'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="muted">Загрузка…</p>;

  return (
    <div>
      <h2>Настройки</h2>
      <p className="muted">Имя, телефон и пароль. Email аккаунта: {email}</p>
      <form className="settings-form" onSubmit={onSubmit}>
        <label>
          Имя
          <input value={form.firstName} onChange={setField('firstName')} />
        </label>
        <label>
          Фамилия
          <input value={form.lastName} onChange={setField('lastName')} />
        </label>
        <label>
          Телефон
          <input value={form.phone} onChange={setField('phone')} placeholder="+7" />
        </label>
        <label>
          Текущий пароль
          <input type="password" value={form.currentPassword} onChange={setField('currentPassword')} autoComplete="current-password" />
        </label>
        <label>
          Новый пароль
          <input type="password" value={form.newPassword} onChange={setField('newPassword')} autoComplete="new-password" />
        </label>
        {error ? <p className="error-text">{error}</p> : null}
        {notice ? <p className="ok-text">{notice}</p> : null}
        <button className="gold-btn" type="submit" disabled={saving}>{saving ? 'Сохранение…' : 'Сохранить'}</button>
      </form>
    </div>
  );
}
