import { api } from '../api';
import { DDayBadge, Empty, ErrorBox, Loading } from '../components/common';
import { fmtDate } from '../lib/date';
import { useDemoUser } from '../lib/demoUser';
import { STATUSES, STATUS_LABEL, statusClass } from '../lib/status';
import { useLoad } from '../lib/useLoad';

export function DashboardPage() {
  const { userId, users } = useDemoUser();
  // 사용자 전환 시 다시 조회. 이전 요청의 늦은 응답은 useLoad가 버린다. 실패는 0건이 아니라 오류로 표시
  const { data: d, loading, error, reload } = useLoad(() => api.dashboard(), [userId]);
  const name = users.find((u) => u.id === userId)?.name ?? '';

  return (
    <>
      <div className="page-head">
        <div>
          <h1>대시보드</h1>
          <p className="desc">{name}님의 장바구니(저장 중인 공고) 기준 현황입니다.</p>
        </div>
      </div>

      {loading && <Loading />}
      {!loading && error && <ErrorBox message={`대시보드를 불러오지 못했습니다. ${error}`} onRetry={reload} />}
      {!loading && !error && d && d.saved_count === 0 && (
        <Empty>
          <p>아직 저장한 공고가 없습니다. 관심 공고를 저장하면 지원 현황이 여기에 표시됩니다.</p>
          <a className="btn primary" href="#/jobs">공고 탐색으로 이동</a>
        </Empty>
      )}
      {!loading && !error && d && d.saved_count > 0 && (
        <>
          <section className="stat-grid" aria-label="요약">
            <a className="card stat" href="#/saved">
              <span className="stat-label">저장한 공고</span>
              <span className="stat-value">{d.saved_count}<small>건</small></span>
            </a>
            <div className="card stat">
              <span className="stat-label">지원한 공고</span>
              <span className="stat-value">{d.applied_count}<small>건</small></span>
              <span className="stat-note">현재 상태가 ‘지원 예정’이 아닌 공고 수 (현재 상태 기준, 과거 지원 이력 아님)</span>
            </div>
            <a className="card stat" href="#/saved?sort=deadline">
              <span className="stat-label">마감 임박</span>
              <span className={`stat-value ${d.deadline_soon_count ? 'urgent' : ''}`}>{d.deadline_soon_count}<small>건</small></span>
              <span className="stat-note">오늘~{fmtDate(d.deadline_soon_until)} 마감 (상시·마감 제외)</span>
            </a>
          </section>

          <div className="dash-grid">
            <section className="card dash-panel" aria-labelledby="dash-status">
              <h2 id="dash-status">지원 상태별 현황</h2>
              <p className="hint">항목을 누르면 해당 상태의 장바구니로 이동합니다.</p>
              <ul className="status-bars">
                {STATUSES.map((s) => {
                  const n = d.status_counts[s];
                  const pct = d.saved_count ? Math.round((n / d.saved_count) * 100) : 0;
                  return (
                    <li key={s}>
                      <a href={`#/saved?status=${s}`} className="status-bar" aria-label={`${STATUS_LABEL[s]} ${n}건, 장바구니에서 보기`}>
                        <span className={statusClass(s)}>{STATUS_LABEL[s]}</span>
                        <span className="bar-track" aria-hidden="true"><span className={`bar-fill st-${s.toLowerCase()}`} style={{ width: `${pct}%` }} /></span>
                        <span className="bar-count">{n}건</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="card dash-panel" aria-labelledby="dash-soon">
              <h2 id="dash-soon">마감 임박 공고</h2>
              <p className="hint">7일 안에 마감되는 저장 공고 (마감일 가까운 순)</p>
              {d.deadline_soon.length === 0 ? (
                <p className="muted dash-empty">7일 안에 마감되는 저장 공고가 없습니다.</p>
              ) : (
                <ul className="soon-list">
                  {d.deadline_soon.map((j) => (
                    <li key={j.id}>
                      <a href={`#/jobs/${j.id}`} className="soon-item">
                        <span className="soon-main">
                          <span className="company">{j.company}</span>
                          <span className="soon-title">{j.title}</span>
                          <span className="soon-date">마감 {fmtDate(j.deadline)}</span>
                        </span>
                        <DDayBadge deadline={j.deadline} />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {d.deadline_soon_count > d.deadline_soon.length && (
                <a className="btn small more-link" href="#/saved?sort=deadline">
                  장바구니에서 마감임박순으로 모두 보기 ({d.deadline_soon_count}건)
                </a>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
