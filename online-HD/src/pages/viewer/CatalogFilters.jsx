import { useState } from 'react';

const LETTERS = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'.split('');

export default function CatalogFilters({ genres, ages, genreId, age, letter, onChange }) {
  const active = [genreId, age, letter].filter(Boolean).length;
  const [open, setOpen] = useState(active > 0);

  const reset = () => onChange('reset');

  return (
    <div className="filters">
      <button
        type="button"
        className={open ? 'filter-toggle is-on' : 'filter-toggle'}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Фильтры{active ? ` · ${active}` : ''}
      </button>
      {open ? (
      <div className="filter-panel">
      <div className="filter-actions">
        <button type="button" className="filter-reset" disabled={active === 0} onClick={reset}>Сбросить</button>
      </div>
      <div className="filter-row">
        <span>Возраст</span>
        <button type="button" className={age ? 'filter-chip' : 'filter-chip is-on'} onClick={() => onChange('age', '')}>Все</button>
        {ages.map((item) => (
          <button
            key={item.rating_id}
            type="button"
            className={age === item.rating_code ? 'filter-chip is-on' : 'filter-chip'}
            onClick={() => onChange('age', age === item.rating_code ? '' : item.rating_code)}
          >
            {item.rating_code}
          </button>
        ))}
      </div>
      <label className="filter-genre">
        Жанр
        <select value={genreId} onChange={(event) => onChange('genre', event.target.value)}>
          <option value="">Все жанры</option>
          {genres.map((genre) => (
            <option key={genre.genre_id} value={String(genre.genre_id)}>{genre.genre_name}</option>
          ))}
        </select>
      </label>
      <div className="letter-row" aria-label="Фильтр по первой букве">
        <button type="button" className={letter ? 'letter' : 'letter is-on'} onClick={() => onChange('letter', '')}>Все</button>
        {LETTERS.map((item) => (
          <button
            key={item}
            type="button"
            className={letter === item ? 'letter is-on' : 'letter'}
            onClick={() => onChange('letter', letter === item ? '' : item)}
          >
            {item}
          </button>
        ))}
      </div>
      </div>
      ) : null}
    </div>
  );
}

export function matchesFilters(item, { genreName, age, letter }) {
  if (age && item.age_rating !== age) return false;
  if (letter && !String(item.title || '').toLocaleUpperCase('ru-RU').startsWith(letter)) return false;
  if (genreName) {
    const names = Array.isArray(item.genres) ? item.genres.map((genre) => genre.genre_name || genre) : [];
    if (!names.includes(genreName)) return false;
  }
  return true;
}
