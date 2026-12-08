import { useEffect, useState } from 'react';
import { errorText, getFavorites } from '../../api';
import MovieCard from './MovieCard';

export default function FavoritesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getFavorites()
      .then((res) => setItems(res.data.data || []))
      .catch((err) => setError(errorText(err, 'Не удалось загрузить избранное')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section>
      <div className="page-intro">
        <h1>Избранное</h1>
        <p>Фильмы и сериалы, которые вы добавили к себе.</p>
      </div>
      {loading ? <p className="muted">Загрузка…</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
      {!loading && !error && items.length === 0 ? (
        <p className="muted">Пока пусто. Откройте карточку фильма и нажмите «Добавить в избранное».</p>
      ) : null}
      <div className="catalog-grid">
        {items.map((item) => <MovieCard key={item.content_id} item={item} />)}
      </div>
    </section>
  );
}
