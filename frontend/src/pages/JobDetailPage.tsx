import { api, lines, type SaveResult } from '../api';
import { DDayBadge, ErrorBox, ExternalLink, Loading } from '../components/common';
import { PrepSection } from '../components/PrepSection';
import { SaveButton } from '../components/SaveButton';
import { confirmDiscard } from '../lib/dirty';
import { useDemoUser } from '../lib/demoUser';
import { fmtDate } from '../lib/date';
import { useLoad } from '../lib/useLoad';
import { NotFoundPage } from './NotFoundPage';

export function JobDetailPage({ id }: { id: string }) {
  const { userId } = useDemoUser();
  const { data: job, setData, loading, error, notFound, reload } = useLoad(() => api.getJob(id), [id, userId]);

  if (loading) return <Loading />;
  if (notFound) return <NotFoundPage message="공고를 찾을 수 없습니다. 삭제되었거나 잘못된 주소입니다." />;
  if (error || !job) return <ErrorBox message={error || '불러오지 못했습니다.'} onRetry={reload} />;

  const onSaveChange = (r: SaveResult) =>
    setData((j) => j && { ...j, saved: r.saved, save_count: r.save_count, status: r.saved ? j.status ?? 'PLANNED' : null });

  const sections: [string, string][] = [
    ['자격요건', job.requirements],
    ['우대사항', job.preferred],
    ['관련 자격증', job.certifications],
  ];

  return (
    <>
      <a href="#/jobs" className="back">← 공고 탐색</a>
      <article className="card detail">
        <div className="job-top">
          <div className="job-head">
            <div className="company">{job.is_sample && <span className="sample-tag">샘플</span>}{job.company}</div>
            <h1 className="detail-title">{job.title}</h1>
          </div>
          <div className="card-side">
            <DDayBadge deadline={job.deadline} />
            <SaveButton jobId={job.id} saved={job.saved} onChange={onSaveChange}
              // 저장 취소 시 지원 준비 영역이 닫히므로, 저장하지 않은 입력이 있으면 먼저 확인
              confirmBefore={(next) => next || confirmDiscard('저장을 취소')} />
          </div>
        </div>

        <dl className="info">
          <div><dt>직무</dt><dd>{job.position}</dd></div>
          <div><dt>게시일</dt><dd>{fmtDate(job.posted_at)}</dd></div>
          <div><dt>마감일</dt><dd>{job.deadline ? fmtDate(job.deadline) : '상시채용'}</dd></div>
          <div><dt>저장 인원</dt><dd>{job.save_count}명</dd></div>
          <div>
            <dt>원문</dt>
            <dd>{job.url ? <ExternalLink href={job.url} className="link">원문 공고 보기 ↗</ExternalLink> : '등록된 링크 없음'}</dd>
          </div>
        </dl>

        {sections.map(([label, text]) => {
          const items = lines(text);
          return (
            <section key={label} className="detail-section">
              <h2>{label}</h2>
              {items.length === 0 ? <p className="muted">입력된 내용이 없습니다.</p> : (
                <ul>{items.map((it, i) => <li key={i}>{it}</li>)}</ul>
              )}
            </section>
          );
        })}
      </article>
      <PrepSection job={job} onSaved={onSaveChange} />
    </>
  );
}
