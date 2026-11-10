import { useEffect, useState } from 'react';

// 라이브러리 없이 해시(#/...) 라우팅. 정적 서버(Nginx)에서도 별도 설정 없이 동작한다.
export type Route =
  | { name: 'explore' }
  | { name: 'detail'; id: string }
  | { name: 'saved' }
  | { name: 'manage' }
  | { name: 'new' }
  | { name: 'edit'; id: string }
  | { name: 'notfound' };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '') || '/';
  let m: RegExpMatchArray | null;
  if (path === '/' || path === '/jobs') return { name: 'explore' };
  if ((m = path.match(/^\/jobs\/([^/]+)$/))) return { name: 'detail', id: m[1] };
  if (path === '/saved') return { name: 'saved' };
  if (path === '/manage') return { name: 'manage' };
  if (path === '/manage/new') return { name: 'new' };
  if ((m = path.match(/^\/manage\/([^/]+)\/edit$/))) return { name: 'edit', id: m[1] };
  return { name: 'notfound' };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export const go = (path: string) => { window.location.hash = path; };

// 화면 이동 후 한 번 보여줄 안내 메시지 (저장·삭제 성공 등)
let flash = '';
export const setFlash = (m: string) => { flash = m; };
export const takeFlash = () => { const m = flash; flash = ''; return m; };
