import { useEffect } from 'react';
import api from '../api/axios';
import { authStorage } from '../authStorage';
import useAuthStore from '../store/authStore';

const usePresence = () => {
  const token = useAuthStore((state) => state.token);

  useEffect(() => {
    if (!token) return undefined;

    let stopped = false;

    const beat = async () => {
      try {
        const { data } = await api.post('/auth/presence');
        const sessionId = data?.data?.sessionId;
        if (!stopped && sessionId) authStorage.set('sessionId', sessionId);
      } catch {
        // Следующий импульс повторит отметку, если сервер был недоступен.
      }
    };

    beat();
    const timer = setInterval(beat, 8000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [token]);
};

export default usePresence;
