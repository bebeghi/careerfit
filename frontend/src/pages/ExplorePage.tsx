import { useState } from 'react';
import { api, type JobList, type SaveResult, type SortKey } from '../api';
import { Empty, ErrorBox, Loading } from '../components/common';
import { JobCard, SavedCard } from '../components/JobCard';
import { DemoNotice, ListControls } from '../components/ListControls';
import { useDemoUser } from '../lib/demoUser';
import { useLoad } from '../lib/useLoad';
import { STATUSES, STATUS_LABEL, type Status } from '../lib/status';

/** 검색어·정렬 상태 + 현재 데모 사용자 기준 목록 조회 (사용자 전환 시 다시 조회) */
function useJobList(
  fetcher: (sort: SortKey, q: string, status: Status | 'ALL') => Promise<JobList>,
  initial: { sort?: SortKey; status?: Status | 'ALL' } = {},
) {
  const { userId } = useDemoUser();
  const [sort, setSort] = useState<SortKey>(initial.sort ?? 'latest');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<Status | 'ALL'>(initial.status ?? 'ALL');
  const state = useLoad(() => fetcher(sort, q, status), [sort, q, status, userId]);
  return { sort, setSort, q, setQ, status, setStatus, ...state };
}

function NoResult({ q, onClear }: { q: string; onClear: () => void }) {
  return (
    <Empty>
      <p>‘{q}’에 대한 검색 결과가 없습니다.</p>
      <button className="btn" onClick={onClear}>검색 초기화</button>
    </Empty>
  );
}

export function ExplorePage() {
  const { sort, setSort, q, setQ, data, setData, loading, error, reload, refresh } = useJobList((s, q) => api.listJobs(s, q));

  // 저장 성공: 해당 카드의 저장 상태·인원 수를 바로 반영하고, 정렬(인기순)까지 서버 기준으로 다시 맞춘다
  const onSaveChange = (r: SaveResult) => {
    setData((d) => d && { ...d, items: d.items.map((j) => (j.id === r.job_id ? { ...j, saved: r.saved, save_count: r.save_count } : j)) });
    refresh();
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>공고 탐색</h1>
          <p className="desc">공고를 눌러 상세 정보를 보고, 관심 공고는 장바구니에 저장하세요.</p>
        </div>
      </div>
      <DemoNotice />
      <ListControls sort={sort} q={q} onSort={setSort} onSearch={setQ} />

      {loading && <Loading />}
      {!loading && error && <ErrorBox message={error} onRetry={reload} />}
      {!loading && !error && data && data.total === 0 && (
        <Empty>
          <p>등록된 공고가 없습니다.</p>
          <a className="btn primary" href="#/manage/new">공고 등록하기</a>
        </Empty>
      )}
      {!loading && !error && data && data.total > 0 && data.items.length === 0 && <NoResult q={q} onClear={() => setQ('')} />}
      {!loading && !error && !!data?.items.length && (
        <>
          <p className="result-count">{q ? `검색 결과 ${data.items.length}건 / 전체 ${data.total}건` : `전체 ${data.total}건`}</p>
          <ul className="card-list">{data.items.map((j) => <JobCard key={j.id} job={j} onSaveChange={onSaveChange} />)}</ul>
        </>
      )}
    </>
  );
}

export function SavedPage({ initialStatus = 'ALL', initialSort = 'latest' }: { initialStatus?: Status | 'ALL'; initialSort?: SortKey }) {
  const { users, userId } = useDemoUser();
  const { sort, setSort, q, setQ, status, setStatus, data, loading, error, reload, refresh } = useJobList(api.listSaved, { sort: initialSort, status: initialStatus });
  const counts = data?.status_counts;
  const name = users.find((u) => u.id === userId)?.name ?? '';

  return (
    <>
      <div className="page-head">
        <div>
          <h1>내 장바구니</h1>
          <p className="desc">{name}님이 저장한 공고입니다. ‘요건 펼치기’로 자격요건·우대사항·자격증을 한눈에 확인하세요.</p>
        </div>
      </div>
      <ListControls sort={sort} q={q} onSort={setSort} onSearch={setQ} />
      <div className="status-filter" role="group" aria-label="지원 상태 필터">
        {(['ALL', ...STATUSES] as const).map((st) => (
          <button key={st} className={`filter-chip ${status === st ? 'active' : ''}`} aria-pressed={status === st} onClick={() => setStatus(st)}>
            {st === 'ALL' ? '전체' : STATUS_LABEL[st]}
            {counts && <span className="chip-count">{st === 'ALL' ? data!.total : counts[st]}</span>}
          </button>
        ))}
      </div>

      {loading && <Loading />}
      {!loading && error && <ErrorBox message={error} onRetry={reload} />}
      {!loading && !error && data && data.total === 0 && (
        <Empty>
          <p>장바구니가 비어 있습니다. 공고 탐색에서 관심 공고를 저장해 보세요.</p>
          <a className="btn primary" href="#/jobs">공고 탐색으로 이동</a>
        </Empty>
      )}
      {!loading && !error && data && data.total > 0 && data.items.length === 0 && (
        q ? <NoResult q={q} onClear={() => setQ('')} /> : (
          <Empty>
            <p>‘{STATUS_LABEL[status as Status]}’ 상태인 공고가 없습니다.</p>
            <button className="btn" onClick={() => setStatus('ALL')}>전체 보기</button>
          </Empty>
        )
      )}
      {!loading && !error && !!data?.items.length && (
        <>
          <p className="result-count">
            {q || status !== 'ALL' ? `조건에 맞는 공고 ${data.items.length}건 / 저장 ${data.total}건` : `저장 ${data.total}건`}
          </p>
          <ul className="saved-list">
            {data.items.map((j) => <SavedCard key={j.id} job={j} onSaveChange={() => refresh()} onStatusChange={() => refresh()} />)}
          </ul>
        </>
      )}
    </>
  );
}
