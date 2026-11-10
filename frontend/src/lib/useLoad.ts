import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api';

/** 데이터 로딩 상태(로딩·오류·404) 공통 처리 */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fn, deps);

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    setNotFound(false);
    try {
      setData(await load());
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setNotFound(true);
      else setError(e instanceof Error ? e.message : '불러오지 못했습니다.');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => { reload(); }, [reload]);

  return { data, loading, error, notFound, reload };
}
