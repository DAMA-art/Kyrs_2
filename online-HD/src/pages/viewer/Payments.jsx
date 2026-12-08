import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { errorText, getMyPayments } from '../../api';

export default function Payments() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyPayments()
      .then((res) => setRows(res.data.data || []))
      .catch((err) => setError(errorText(err, 'Не удалось загрузить платежи')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h2>Платежи</h2>
      <p className="muted">Оплаты, которые прошли по вашему аккаунту.</p>
      {loading ? <p className="muted">Загрузка…</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
      {!loading && !error && rows.length === 0 ? <p className="muted">Платежей пока нет.</p> : null}
      <div className="plain-list">
        {rows.map((row) => (
          <div key={row.payment_id} className="plain-row">
            <div>
              <strong>{Number(row.amount).toLocaleString('ru-RU')} ₽</strong>
              <p className="muted">
                {dayjs(row.created_at).format('DD.MM.YYYY HH:mm')}
                {row.method_name ? ` · ${row.method_name}` : ''}
                {row.promocode ? ` · промокод ${row.promocode}` : ''}
              </p>
            </div>
            <span className="chip">{row.status_name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
