import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getContinue, saveProgress } from '../../api';

const DEMO = [
  { quality: '480p', url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4' },
  { quality: '720p', url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4' },
  { quality: '1080p', url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4' },
];

const clock = (seconds) => {
  const value = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(value / 60);
  const rest = value % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
};

export default function Player({ contentId, episodeId = null, videos = [], poster = '' }) {
  const own = videos.filter((file) => (
    episodeId ? Number(file.episode_id) === Number(episodeId) : !file.episode_id
  ));
  const sources = own.length ? own : DEMO;
  const videoRef = useRef(null);
  const pendingTime = useRef(null);
  const lastSent = useRef(0);
  const [quality, setQuality] = useState(sources[0].quality);
  const [allowed, setAllowed] = useState(true);
  const [resumeAt, setResumeAt] = useState(0);
  const [ready, setReady] = useState(false);
  const source = sources.find((item) => item.quality === quality) || sources[0];

  useEffect(() => {
    let ignore = false;
    setReady(false);
    getContinue(contentId, episodeId)
      .then((res) => {
        if (ignore) return;
        const data = res.data.data || {};
        setAllowed(Boolean(data.allowed));
        setResumeAt(Number(data.positionSec) || 0);
        if (data.quality && sources.some((item) => item.quality === data.quality)) {
          setQuality(data.quality);
        }
        pendingTime.current = Number(data.positionSec) || 0;
      })
      .catch(() => {
        if (!ignore) setAllowed(false);
      })
      .finally(() => {
        if (!ignore) setReady(true);
      });
    return () => {
      ignore = true;
    };
  }, [contentId, episodeId]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    const apply = () => {
      if (pendingTime.current == null) return;
      const duration = Number.isFinite(video.duration) ? video.duration : pendingTime.current;
      video.currentTime = Math.min(pendingTime.current, Math.max(duration - 0.5, 0));
      pendingTime.current = null;
    };
    video.addEventListener('loadedmetadata', apply);
    return () => video.removeEventListener('loadedmetadata', apply);
  }, [source.url, ready, allowed]);

  const send = (force) => {
    const video = videoRef.current;
    if (!video || !allowed) return;
    const now = Date.now();
    if (!force && now - lastSent.current < 8000) return;
    lastSent.current = now;
    saveProgress({
      contentId: Number(contentId),
      episodeId: episodeId ? Number(episodeId) : null,
      quality: source.quality,
      positionSec: Math.floor(video.currentTime || 0),
    }).catch(() => {});
  };

  if (!ready) return <p className="muted">Загрузка плеера…</p>;

  if (!allowed) {
    return (
      <div className="player player-locked">
        <p>Для просмотра нужна действующая подписка.</p>
        <Link className="gold-btn" to="/watch/account/subscription">Оформить подписку</Link>
      </div>
    );
  }

  return (
    <div className="player">
      <video
        ref={videoRef}
        key={source.url}
        src={source.url}
        controls
        poster={poster || undefined}
        playsInline
        preload="metadata"
        onPause={() => send(true)}
        onSeeked={() => send(true)}
        onTimeUpdate={() => send(false)}
      />
      <div className="player-bar">
        <label>
          Качество
          <select
            value={source.quality}
            onChange={(event) => {
              const video = videoRef.current;
              pendingTime.current = video ? video.currentTime : 0;
              setQuality(event.target.value);
              send(true);
            }}
          >
            {sources.map((item) => (
              <option key={item.quality} value={item.quality}>{item.quality}</option>
            ))}
          </select>
        </label>
        {resumeAt > 3 ? <span className="muted">Продолжение с {clock(resumeAt)}</span> : null}
        {own.length === 0 ? <span className="muted">Учебный ролик: пауза, перемотка и место остановки сохраняются</span> : null}
      </div>
    </div>
  );
}
