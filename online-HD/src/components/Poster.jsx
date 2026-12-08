export const posterOf = (item) => {
  if (!item) return '';
  if (item.poster_url) return item.poster_url;
  const poster = (item.media || []).find((file) => file.asset_type === 'poster');
  return poster?.url || '';
};

function Poster({ title, src = '' }) {
  return (
    <div className="poster" role="img" aria-label={title ? `Место для постера: ${title}` : 'Место для постера'}>
      {src ? <img src={src} alt="" /> : null}
    </div>
  );
}

export default Poster;
