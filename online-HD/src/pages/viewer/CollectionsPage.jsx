import { useEffect, useState } from 'react';
import { errorText, getCollections, getDictionaries } from '../../api';
import CatalogFilters, { matchesFilters } from './CatalogFilters';
import MovieCard from './MovieCard';

export default function CollectionsPage() {
  const [collections, setCollections] = useState([]);
  const [genres, setGenres] = useState([]);
  const [ages, setAges] = useState([]);
  const [genreId, setGenreId] = useState('');
  const [age, setAge] = useState('');
  const [letter, setLetter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([getCollections({ public: true }), getDictionaries()])
      .then(([collectionsRes, dictionariesRes]) => {
        setCollections(collectionsRes.data.data || []);
        setGenres(dictionariesRes.data.data?.genres || []);
        setAges(dictionariesRes.data.data?.ageRatings || []);
      })
      .catch((err) => setError(errorText(err, 'Не удалось загрузить подборки')))
      .finally(() => setLoading(false));
  }, []);

  const genreName = genres.find((genre) => String(genre.genre_id) === genreId)?.genre_name || '';
  const visible = collections
    .map((collection) => ({
      ...collection,
      items: (collection.items || []).filter((item) => matchesFilters(item, { genreName, age, letter })),
    }))
    .filter((collection) => collection.items.length > 0);

  const onChange = (key, value) => {
    if (key === 'reset') {
      setGenreId('');
      setAge('');
      setLetter('');
      return;
    }
    if (key === 'genre') setGenreId(value);
    if (key === 'age') setAge(value);
    if (key === 'letter') setLetter(value);
  };

  return (
    <section>
      <div className="page-intro">
        <h1>Подборки</h1>
        <p>Тематические списки, которые собрала редакция.</p>
      </div>
      <CatalogFilters genres={genres} ages={ages} genreId={genreId} age={age} letter={letter} onChange={onChange} />
      {loading ? <p className="muted">Загрузка…</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
      {!loading && !error && visible.length === 0 ? <p className="muted">Ничего не найдено. Снимите часть фильтров.</p> : null}
      {visible.map((collection) => (
        <section key={collection.collection_id} className="rail">
          <div className="rail-head">
            <h2>{collection.title}</h2>
          </div>
          {collection.description ? <p className="muted">{collection.description}</p> : null}
          <div className="catalog-grid">
            {collection.items.map((item) => (
              <MovieCard key={item.content_id} item={item} />
            ))}
          </div>
        </section>
      ))}
    </section>
  );
}
