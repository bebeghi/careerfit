import { useState } from 'react';
import { api, type SortKey } from '../api';
import { Empty, ErrorBox, Loading } from '../components/common';
import { JobCard } from '../components/JobCard';
import { useLoad } from '../lib/useLoad';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'latest', label: '최신순' },
  { key: 'popular', label: '인기순' },
  { key: 'deadline', label: '마감임박순' },
];

export function ExplorePage() {
  const [sort, setSort] = useState<SortKey>('latest');
  const { data: jobs, loading, error, reload } = useLoad(() => api.listJobs(sort), [sort]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>공고 탐색</h1>
          <p className="desc">공고를 눌러 자격요건·우대사항·자격증 전체를 확인하세요.</p>
        </div>
        <div className="tabs" role="tablist" aria-label="정렬">
          {SORTS.map((s) => (
            <button key={s.key} role="tab" aria-selected={sort === s.key}
              className={sort === s.key ? 'tab active' : 'tab'} onClick={() => setSort(s.key)}>
              {s.label}
            </button>
          ))}
        </div>
      </div>
      {sort === 'popular' && <p className="hint">인기순: 공고를 장바구니에 저장한 사용자 수 기준</p>}
      {sort === 'deadline' && <p className="hint">마감임박순: 마감일이 가까운 순, 상시채용은 뒤에 표시</p>}

      {loading && <Loading />}
      {!loading && error && <ErrorBox message={error} onRetry={reload} />}
      {!loading && !error && jobs?.length === 0 && (
        <Empty>
          <p>등록된 공고가 없습니다.</p>
          <a className="btn primary" href="#/manage/new">공고 등록하기</a>
        </Empty>
      )}
      {!loading && !error && !!jobs?.length && (
        <ul className="card-list">{jobs.map((j) => <JobCard key={j.id} job={j} />)}</ul>
      )}
    </>
  );
}
