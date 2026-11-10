import type { ReactNode } from 'react';
import { dDay } from '../lib/date';
import type { Route } from '../router';

export function Header({ route }: { route: Route }) {
  const inManage = route.name === 'manage' || route.name === 'new' || route.name === 'edit';
  return (
    <header className="header">
      <div className="header-inner">
        <a href="#/jobs" className="logo">커리어핏</a>
        <nav className="nav">
          <a href="#/jobs" className={!inManage ? 'active' : ''} aria-current={!inManage ? 'page' : undefined}>공고 탐색</a>
          <a href="#/manage" className={inManage ? 'active' : ''} aria-current={inManage ? 'page' : undefined}>공고 관리</a>
        </nav>
      </div>
    </header>
  );
}

export function DDayBadge({ deadline }: { deadline: string | null }) {
  const d = dDay(deadline);
  return <span className={`badge ${d.tone}`}>{d.text}</span>;
}

export function Loading() {
  return <p className="state">불러오는 중…</p>;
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
