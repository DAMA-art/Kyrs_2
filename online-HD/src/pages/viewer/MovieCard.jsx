import { Link } from 'react-router-dom';
import Poster, { posterOf } from '../../components/Poster';

export default function MovieCard({ item }) {
  const genres = Array.isArray(item.genres) ? item.genres.slice(0, 2).join(', ') : '';
  return (
    <Link to={`/watch/title/${item.content_id}`} className="movie-card">
      <div className="poster-wrap">
        {/* Постер: подставьте ссылку в src, сейчас пусто */}
        <Poster title={item.title} src={posterOf(item)} />
        {item.imdb_rating ? <span className="rating-badge">{Number(item.imdb_rating).toFixed(1)}</span> : null}
        {item.age_rating ? <span className="age-badge">{item.age_rating}</span> : null}
      </div>
      <h3>{item.title}</h3>
      <p className="movie-meta">{[item.release_year, item.type_name, genres].filter(Boolean).join(' · ')}</p>
    </Link>
  );
}
