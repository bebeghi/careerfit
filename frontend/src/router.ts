import { useEffect, useState } from 'react';
import { confirmDiscard } from './lib/dirty';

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
    let current = window.location.hash;
    const on = () => {
      if (window.location.hash === current) return;
      // 저장하지 않은 입력이 있으면 이동 확인. 취소하면 주소를 되돌리고 화면(입력 포함)은 그대로 둔다
      if (!confirmDiscard()) {
        history.replaceState(null, '', current || window.location.pathname);
        return;
      }
      current = window.location.hash;
      setRoute(parseRoute(current));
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
