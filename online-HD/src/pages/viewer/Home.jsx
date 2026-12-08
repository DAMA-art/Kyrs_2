import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { errorText, getCollections, getContent, getRecommendations, getWatchHistory } from '../../api';
import Poster, { posterOf } from '../../components/Poster';
import MovieCard from './MovieCard';

export default function Home() {
  const [items, setItems] = useState([]);
  const [collections, setCollections] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      getContent({ page: 1, limit: 24, published: true }),
      getCollections({ public: true }),
      getRecommendations().catch(() => ({ data: { data: [] } })),
      getWatchHistory().catch(() => ({ data: { data: [] } })),
    ])
      .then(([contentRes, collectionRes, recommendationRes, historyRes]) => {
        setItems(contentRes.data.data || []);
        setCollections(collectionRes.data.data || []);
        setRecommendations(recommendationRes.data.data || []);
        setHistory(historyRes.data.data || []);
      })
      .catch((err) => setError(errorText(err, 'Не удалось загрузить главную')))
      .finally(() => setLoading(false));
  }, []);

  const slides = items.slice(0, 8);
  const movies = items.filter((item) => item.type_code === 'movie');
  const series = items.filter((item) => item.type_code === 'series');
  const documentaries = items.filter((item) => item.type_code === 'documentary');

  return (
    <div>
      {loading ? <p className="muted">Загрузка каталога…</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
      {!loading && slides.length === 0 ? (
        <section className="hero hero-empty">
          <div>
            <p className="eyebrow">Новые фильмы</p>
            <h1>Каталог пока пуст</h1>
            <p className="hero-text">Когда появятся опубликованные фильмы, они будут сменяться здесь.</p>
          </div>
        </section>
      ) : null}
      {slides.length > 0 ? <HeroCarousel slides={slides} /> : null}

      {history.length > 0 ? (
        <section className="rail">
          <div className="rail-head">
            <h2>Продолжить просмотр</h2>
            <Link to="/watch/history">Вся история</Link>
          </div>
          <div className="plain-list">
            {history.slice(0, 4).map((row) => (
              <div key={row.view_id} className="plain-row">
                <div>
                  <strong>{row.title}</strong>
                  <p className="muted">{row.episode_id ? `Сезон ${row.season_number}, серия ${row.episode_number}` : 'Фильм'}</p>
                </div>
                <Link className="ghost-btn" to={`/watch/title/${row.content_id}${row.episode_id ? `?episode=${row.episode_id}` : ''}`}>Продолжить</Link>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <Rail title="Вам может понравиться" to="/watch/movies" items={recommendations} />
      <Rail title="Фильмы" to="/watch/movies" items={movies} />
      <Rail title="Сериалы" to="/watch/series" items={series} />
      <Rail title="Документальное" to="/watch/docs" items={documentaries} />

      {collections.map((collection) => (
        <section key={collection.collection_id} className="rail">
          <div className="rail-head">
            <h2>{collection.title}</h2>
            <Link to="/watch/collections">Все подборки</Link>
          </div>
          {collection.description ? <p className="muted">{collection.description}</p> : null}
          <div className="rail-row">
            {(collection.items || []).map((item) => (
              <MovieCard key={item.content_id} item={item} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function HeroCarousel({ slides }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;

  useEffect(() => {
    if (count < 2 || paused) return undefined;
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, 10000);
    return () => clearInterval(timer);
  }, [count, paused]);

  const slide = slides[index];
  const go = (step) => setIndex((current) => (current + step + count) % count);

  return (
    <section
      className="hero hero-carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="hero-copy" key={slide.content_id}>
        <p className="eyebrow">Новые фильмы</p>
        <h1>{slide.title}</h1>
        <p className="hero-meta">
          {[slide.release_year, slide.type_name, slide.age_rating, slide.country_name]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="hero-text">{slide.description || 'Описание появится на странице фильма.'}</p>
        <Link className="gold-btn" to={`/watch/title/${slide.content_id}`}>Открыть</Link>
      </div>
      <div className="hero-poster">
        {/* Постер: подставьте ссылку в src, сейчас пусто */}
        <Poster title={slide.title} src={posterOf(slide)} />
      </div>
      {count > 1 ? (
        <div className="hero-controls">
          <button type="button" className="hero-arrow" onClick={() => go(-1)} aria-label="Предыдущий фильм">‹</button>
          <div className="hero-dots">
            {slides.map((item, dot) => (
              <button
                key={item.content_id}
                type="button"
                className={dot === index ? 'dot is-on' : 'dot'}
                aria-label={item.title}
                onClick={() => setIndex(dot)}
              />
            ))}
          </div>
          <button type="button" className="hero-arrow" onClick={() => go(1)} aria-label="Следующий фильм">›</button>
        </div>
      ) : null}
    </section>
  );
}

function Rail({ title, to, items }) {
  if (!items.length) return null;
  return (
    <section className="rail">
      <div className="rail-head">
        <h2>{title}</h2>
        <Link to={to}>Смотреть все</Link>
      </div>
      <div className="rail-row">
        {items.map((item) => <MovieCard key={item.content_id} item={item} />)}
      </div>
    </section>
  );
}
