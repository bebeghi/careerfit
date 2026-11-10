import type { ReactNode } from 'react';
import { dDay } from '../lib/date';
import { setUserId, useDemoUser } from '../lib/demoUser';
import { confirmDiscard } from '../lib/dirty';
import { useToast } from '../lib/toast';
import type { Route } from '../router';

export function Header({ route }: { route: Route }) {
  const { users, userId } = useDemoUser();
  const section = route.name === 'saved' ? 'saved' : route.name === 'dashboard' ? 'dashboard'
    : route.name === 'manage' || route.name === 'new' || route.name === 'edit' ? 'manage'
    : route.name === 'notfound' ? '' : 'explore';
  const nav: [string, string, string][] = [
    ['explore', '#/jobs', '공고 탐색'],
    ['saved', '#/saved', '내 장바구니'],
    ['dashboard', '#/dashboard', '대시보드'],
    ['manage', '#/manage', '공고 관리'],
  ];
  return (
    <header className="header">
      <div className="header-inner">
        <a href="#/jobs" className="logo">커리어핏</a>
        <nav className="nav" aria-label="주 메뉴">
          {nav.map(([key, href, label]) => (
            <a key={key} href={href} className={section === key ? 'active' : ''} aria-current={section === key ? 'page' : undefined}>{label}</a>
          ))}
        </nav>
        {users.length > 0 && (
          <label className="user-switch">
            <span className="demo-tag">시연용</span>
            <span className="user-label">데모 사용자</span>
            <select value={userId ?? ''} aria-label="데모 사용자 선택"
              // 저장하지 않은 입력이 있으면 확인. 취소하면 선택값(제어 컴포넌트)과 입력 모두 그대로 유지
              onChange={(e) => { if (confirmDiscard('사용자를 전환')) setUserId(Number(e.target.value)); }}>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </label>
        )}
      </div>
    </header>
  );
}

export function Toaster() {
  const t = useToast();
  if (!t) return null;
  return <div key={t.id} className={`toast alert ${t.tone}`} role={t.tone === 'error' ? 'alert' : 'status'}>{t.message}</div>;
}

export function DDayBadge({ deadline }: { deadline: string | null }) {
  const d = dDay(deadline);
  return <span className={`badge ${d.tone}`}>{d.text}</span>;
}

export function Loading() {
  return <p className="state" role="status" aria-live="polite">불러오는 중…</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="state">{children}</div>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="alert error" role="alert">
      <span>{message}</span>
      {onRetry && <button className="btn small" onClick={onRetry}>다시 시도</button>}
    </div>
  );
}

export function Notice({ message, tone = 'success' }: { message: string; tone?: 'success' | 'error' }) {
  if (!message) return null;
  return <div className={`alert ${tone}`} role="status">{message}</div>;
}

/** 외부 링크는 새 탭 + noopener/noreferrer */
export function ExternalLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
}
