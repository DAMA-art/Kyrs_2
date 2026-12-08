import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { errorText, getWatchHistory } from '../../api';

const clock = (seconds) => {
  const value = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(value / 60);
  const rest = value % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
};

export default function HistoryPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getWatchHistory()
      .then((res) => setRows(res.data.data || []))
      .catch((err) => setError(errorText(err, 'Не удалось загрузить историю')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section>
      <div className="page-intro">
        <h1>История просмотров</h1>
        <p>Последнее место остановки по каждому фильму и серии.</p>
      </div>
      {loading ? <p className="muted">Загрузка…</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
      {!loading && !error && rows.length === 0 ? (
        <p className="muted">Пока пусто. Откройте фильм и начните просмотр.</p>
      ) : null}
      <div className="plain-list">
        {rows.map((row) => {
          const episode = row.episode_id ? `?episode=${row.episode_id}` : '';
          const caption = row.episode_id
            ? `Сезон ${row.season_number}, серия ${row.episode_number}${row.episode_title ? ` · ${row.episode_title}` : ''}`
            : 'Фильм';
          return (
            <div key={row.view_id} className="plain-row">
              <div>
                <strong>{row.title}</strong>
                <p className="muted">
                  {caption}
                  {' · '}
                  {row.quality || '720p'}
                  {' · '}
                  {clock(row.position_sec)}
                  {' · '}
                  {row.viewed_at ? dayjs(row.viewed_at).format('DD.MM.YYYY HH:mm') : ''}
                </p>
              </div>
              <Link className="ghost-btn" to={`/watch/title/${row.content_id}${episode}`}>Продолжить</Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
