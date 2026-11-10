import { useEffect, useState } from 'react';
import type { SortKey } from '../api';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'latest', label: '최신순' },
  { key: 'popular', label: '인기순' },
  { key: 'deadline', label: '마감임박순' },
];

const HINT: Record<SortKey, string> = {
  latest: '최신순: 게시일이 최근인 순',
  popular: '인기순: 현재 장바구니에 저장한 사용자 수 기준',
  deadline: '마감임박순: 마감 전(마감일 가까운 순) → 상시채용 → 마감된 공고',
};

type Props = { sort: SortKey; q: string; onSort: (s: SortKey) => void; onSearch: (q: string) => void };

/** 검색(제출 방식) + 정렬 탭 */
export function ListControls({ sort, q, onSort, onSearch }: Props) {
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);

  return (
    <div className="controls">
      <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); onSearch(text.trim()); }}>
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={100}
          placeholder="기업명·공고명·직무 검색" aria-label="검색어" />
        <button type="submit" className="btn">검색</button>
        {q && <button type="button" className="btn ghost" onClick={() => onSearch('')}>초기화</button>}
      </form>
      <div className="tabs" role="tablist" aria-label="정렬">
        {SORTS.map((s) => (
          <button key={s.key} role="tab" aria-selected={sort === s.key}
            className={sort === s.key ? 'tab active' : 'tab'} onClick={() => onSort(s.key)}>
            {s.label}
          </button>
        ))}
      </div>
      <p className="hint controls-hint">{HINT[sort]}</p>
    </div>
  );
}

export function DemoNotice() {
  return (
    <p className="demo-notice">
      샘플 공고·데모 사용자 기반 시연 화면입니다. ‘샘플’ 표시 공고와 ‘(가상)’ 기업은 실제 채용 공고가 아닙니다.
    </p>
  );
}
