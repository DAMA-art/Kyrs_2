import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { errorText, getContent, getDictionaries } from '../../api';
import CatalogFilters from './CatalogFilters';
import MovieCard from './MovieCard';

export default function Catalog({ title, typeCode, lead }) {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const genreId = params.get('genre') || '';
  const age = params.get('age') || '';
  const letter = params.get('letter') || '';
  const [items, setItems] = useState([]);
  const [genres, setGenres] = useState([]);
  const [ages, setAges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getDictionaries()
      .then((res) => {
        setGenres(res.data.data?.genres || []);
        setAges(res.data.data?.ageRatings || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    setError('');
    getContent({
      page: 1,
      limit: 40,
      published: true,
      typeCode: typeCode || undefined,
      search: query || undefined,
      genreId: genreId || undefined,
      age: age || undefined,
      letter: letter || undefined,
    })
      .then((res) => setItems(res.data.data || []))
      .catch((err) => setError(errorText(err, 'Не удалось загрузить каталог')))
      .finally(() => setLoading(false));
  }, [typeCode, query, genreId, age, letter]);

  const setFilter = (key, value) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (key === 'reset') {
        next.delete('age');
        next.delete('genre');
        next.delete('letter');
        return next;
      }
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });
  };

  const heading = query ? `Поиск: ${query}` : title;

  return (
    <section>
      <div className="page-intro">
        <h1>{heading}</h1>
        {lead && !query ? <p>{lead}</p> : null}
      </div>
      <CatalogFilters genres={genres} ages={ages} genreId={genreId} age={age} letter={letter} onChange={setFilter} />
      {loading ? <p className="muted">Загрузка…</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
      {!loading && !error && items.length === 0 ? (
        <p className="muted">Ничего не найдено. Снимите часть фильтров.</p>
      ) : null}
      <div className="catalog-grid">
        {items.map((item) => <MovieCard key={item.content_id} item={item} />)}
      </div>
    </section>
  );
}
