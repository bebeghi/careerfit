import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api';

/**
 * 데이터 로딩 상태(로딩·오류·404) 공통 처리.
 * 요청마다 번호를 매겨, 늦게 도착한 이전 요청(이전 사용자·정렬) 응답은 버린다.
 * refresh()는 로딩 표시 없이 다시 조회 (저장 후 동기화용)
 */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const seq = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fn, deps);

  const run = useCallback(async (silent: boolean) => {
    const my = ++seq.current;
    if (!silent) {
      setLoading(true);
      setError('');
      setNotFound(false);
    }
    try {
      const d = await load();
      if (my !== seq.current) return;
      setData(d);
      setError('');
      setNotFound(false);
    } catch (e) {
      if (my !== seq.current) return;
      if (e instanceof ApiError && e.status === 404 && e.code !== 'USER_NOT_FOUND') setNotFound(true);
      else setError(e instanceof Error ? e.message : '불러오지 못했습니다.');
      if (!silent) setData(null);
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, [load]);

  const reload = useCallback(() => run(false), [run]);
  const refresh = useCallback(() => run(true), [run]);

  useEffect(() => { run(false); }, [run]);

  return { data, setData, loading, error, notFound, reload, refresh };
}
