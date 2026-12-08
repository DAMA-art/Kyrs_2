import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  addFavorite,
  errorText,
  getContentById,
  getContentReviews,
  getFavoriteStatus,
  removeFavorite,
  saveReview,
} from '../../api';
import Poster, { posterOf } from '../../components/Poster';
import Player from './Player';

const personName = (review) => [review.first_name, review.last_name].filter(Boolean).join(' ') || 'Зритель';

export default function TitlePage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [episodeId, setEpisodeId] = useState(params.get('episode'));
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(8);
  const [reviewText, setReviewText] = useState('');
  const [reviewMessage, setReviewMessage] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const loadReviews = () => getContentReviews(id).then(({ data }) => {
    setReviews(data.data || []);
    if (data.mine) {
      setRating(data.mine.rating);
      setReviewText(data.mine.review_text || '');
    }
  }).catch(() => {});

  useEffect(() => {
    setLoading(true);
    setError('');
    setReviewMessage('');
    setReviewError('');
    Promise.all([
      getContentById(id),
      getFavoriteStatus(id).catch(() => ({ data: { data: { favorite: false } } })),
    ])
      .then(([content, favoriteStatus]) => {
        setItem(content.data.data);
        setFavorite(Boolean(favoriteStatus.data.data?.favorite));
      })
      .catch((err) => setError(errorText(err, 'Фильм не найден')))
      .finally(() => setLoading(false));
    loadReviews();
  }, [id]);

  if (loading) return <p className="muted">Загрузка…</p>;
  if (error || !item) return <p className="error-text">{error || 'Фильм не найден'}</p>;

  const genres = (item.genres || []).map((genre) => genre.genre_name || genre).filter(Boolean);
  const people = item.people || [];

  const toggleFavorite = async () => {
    setFavoriteBusy(true);
    try {
      const response = favorite ? await removeFavorite(id) : await addFavorite(id);
      setFavorite(Boolean(response.data.data?.favorite));
    } catch (err) {
      setReviewError(errorText(err, 'Не удалось изменить избранное'));
    } finally {
      setFavoriteBusy(false);
    }
  };

  const submitReview = async (event) => {
    event.preventDefault();
    setSavingReview(true);
    setReviewError('');
    setReviewMessage('');
    try {
      await saveReview({ contentId: Number(id), rating: Number(rating), reviewText });
      setReviewMessage('Отзыв сохранён');
      await loadReviews();
    } catch (err) {
      setReviewError(errorText(err, 'Не удалось сохранить отзыв'));
    } finally {
      setSavingReview(false);
    }
  };

  return (
    <article className="title-page">
      <Link className="back-link" to="/watch">← На главную</Link>
      <div className="title-layout">
        <div className="hero-poster">
          {/* Постер: подставьте ссылку в src, сейчас пусто */}
          <Poster title={item.title} src={posterOf(item)} />
        </div>
        <div>
          <p className="eyebrow">{item.type_name || 'Карточка'}</p>
          <h1>{item.title}</h1>
          {item.original_title ? <p className="muted">{item.original_title}</p> : null}
          <div className="chip-row">
            {[item.release_year, item.age_rating, item.country_name, item.duration_min ? `${item.duration_min} мин` : null]
              .filter(Boolean)
              .map((chip) => <span key={chip} className="chip">{chip}</span>)}
            {item.imdb_rating ? <span className="chip chip-gold">{Number(item.imdb_rating).toFixed(1)}</span> : null}
          </div>
          {genres.length > 0 ? <p className="hero-meta">{genres.join(' · ')}</p> : null}
          <p className="hero-text">{item.description || 'Описание пока не добавлено.'}</p>
          {(item.seasons || []).length === 0 ? (
            <Player contentId={item.content_id} videos={item.videos || []} poster={posterOf(item)} />
          ) : episodeId ? (
            <Player key={episodeId} contentId={item.content_id} episodeId={Number(episodeId)} videos={item.videos || []} poster={posterOf(item)} />
          ) : (
            <p className="muted">Выберите серию ниже, чтобы начать просмотр.</p>
          )}
          <div className="title-actions">
            <button type="button" className={favorite ? 'ghost-btn' : 'gold-btn'} disabled={favoriteBusy} onClick={toggleFavorite}>
              {favorite ? 'Убрать из избранного' : 'Добавить в избранное'}
            </button>
            <Link className="ghost-btn" to="/watch/favorites">Моё избранное</Link>
          </div>
          {people.length > 0 ? (
            <div className="people-block">
              <h2>Участники</h2>
              <div className="people-list">
                {people.map((person) => (
                  <div key={`${person.person_id}-${person.role_name || person.full_name}`}>
                    <strong>{person.full_name}</strong>
                    <span>{[person.role_type, person.character_name].filter(Boolean).join(' · ') || 'Участник'}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          {(item.seasons || []).length > 0 ? (
            <div className="seasons">
              <h2>Сезоны и серии</h2>
              {item.seasons.map((season) => (
                <div key={season.season_id} className="season-card">
                  <h3>Сезон {season.season_number}{season.title ? ` · ${season.title}` : ''}</h3>
                  <ol>
                    {(item.episodes || [])
                      .filter((episode) => episode.season_id === season.season_id)
                      .map((episode) => (
                        <li key={episode.episode_id} className="episode-row">
                          <span>{episode.episode_number}. {episode.title}</span>
                          <button
                            type="button"
                            className={String(episodeId) === String(episode.episode_id) ? 'gold-btn' : 'ghost-btn'}
                            onClick={() => setEpisodeId(episode.episode_id)}
                          >
                            Смотреть
                          </button>
                        </li>
                      ))}
                  </ol>
                </div>
              ))}
            </div>
          ) : null}
          <section className="review-block">
            <h2>Отзывы</h2>
            <form className="review-form" onSubmit={submitReview}>
              <label>
                Оценка
                <select value={rating} onChange={(event) => setRating(Number(event.target.value))}>
                  {Array.from({ length: 10 }, (_, index) => 10 - index).map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label>
                Текст отзыва
                <textarea
                  value={reviewText}
                  onChange={(event) => setReviewText(event.target.value)}
                  rows={4}
                  placeholder="Что понравилось или не понравилось"
                />
              </label>
              <button type="submit" className="gold-btn" disabled={savingReview}>
                {savingReview ? 'Сохраняем…' : 'Оставить отзыв'}
              </button>
              {reviewMessage ? <p className="ok-text">{reviewMessage}</p> : null}
              {reviewError ? <p className="error-text">{reviewError}</p> : null}
            </form>
            {reviews.length === 0 ? <p className="muted">Пока нет отзывов. Можно оставить первый.</p> : null}
            <div className="review-list">
              {reviews.map((review) => (
                <article key={review.review_id} className="review-card">
                  <header>
                    <strong>{personName(review)}</strong>
                    <span>{review.rating}/10</span>
                  </header>
                  <p>{review.review_text}</p>
                  <time>{review.created_at ? new Date(review.created_at).toLocaleString('ru-RU') : ''}</time>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    </article>
  );
}
