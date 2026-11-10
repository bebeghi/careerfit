import { useState } from 'react';
import { lines, type Job, type SaveResult } from '../api';
import { fmtDate } from '../lib/date';
import { DDayBadge } from './common';
import { SaveButton } from './SaveButton';
import { StatusSelect } from './StatusSelect';
import { STATUS_LABEL, statusClass } from '../lib/status';

function CardHead({ job }: { job: Job }) {
  return (
    <div className="job-head">
      <div className="company">
        {job.is_sample && <span className="sample-tag">샘플</span>}
        {job.company}
      </div>
      <h3 className="job-title">
        {/* 제목 링크가 카드 전체를 덮어 클릭 영역이 된다(stretched link). 버튼은 그 위에 놓인다 */}
        <a href={`#/jobs/${job.id}`} className="stretched">{job.title}</a>
      </h3>
      <div className="meta">
        <span className="chip">{job.position}</span>
        <span>마감 {job.deadline ? fmtDate(job.deadline) : '상시채용'}</span>
        <span>저장 {job.save_count}명</span>
      </div>
    </div>
  );
}

/** 공고 탐색 카드: 요건 요약 + 저장 토글 */
export function JobCard({ job, onSaveChange }: { job: Job; onSaveChange: (r: SaveResult) => void }) {
  const groups: [string, string[]][] = [
    ['자격요건', lines(job.requirements)],
    ['우대사항', lines(job.preferred)],
    ['자격증', lines(job.certifications)],
  ];
  return (
    <li className="card job-card">
      <div className="job-top">
        <CardHead job={job} />
        <div className="card-side">
          <DDayBadge deadline={job.deadline} />
          <SaveButton jobId={job.id} saved={job.saved} onChange={onSaveChange} className="on-top" />
        </div>
      </div>
      <div className="req-grid">
        {groups.map(([label, items]) => (
          <div key={label} className="req">
            <div className="req-label">{label}</div>
            {items.length === 0 ? <div className="req-none">없음</div> : (
              <ul>
                {items.slice(0, 2).map((it, i) => <li key={i}>{it}</li>)}
                {items.length > 2 && <li className="more">외 {items.length - 2}개</li>}
              </ul>
            )}
          </div>
        ))}
      </div>
    </li>
  );
}

/** 장바구니 카드: 요건 펼치기/접기 + 상세 이동 + 저장 취소 */
export function SavedCard({ job, onSaveChange, onStatusChange }: {
  job: Job; onSaveChange: (r: SaveResult) => void; onStatusChange: () => void;
}) {
  const [open, setOpen] = useState(false);
  const sections: [string, string][] = [
    ['자격요건', job.requirements],
    ['우대사항', job.preferred],
    ['관련 자격증', job.certifications],
  ];
  const panelId = `req-${job.id}`;
  return (
    <li className="card saved-card">
      <div className="job-top">
        <CardHead job={job} />
        <div className="card-side">
          <DDayBadge deadline={job.deadline} />
          {job.status && <span className={statusClass(job.status)}>{STATUS_LABEL[job.status]}</span>}
        </div>
      </div>
      <div className="saved-actions">
        {job.status && <StatusSelect jobId={job.id} status={job.status} onChange={onStatusChange} />}
        <button type="button" className="btn small on-top" aria-expanded={open} aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}>
          {open ? '요건 접기 ▲' : '요건 펼치기 ▼'}
        </button>
        <a className="btn small on-top" href={`#/jobs/${job.id}`}>상세 보기</a>
        <SaveButton jobId={job.id} saved={job.saved} onChange={onSaveChange} className="on-top" />
      </div>
      {open && (
        <div id={panelId} className="req-panel on-top">
          {sections.map(([label, text]) => {
            const items = lines(text);
            return (
              <section key={label} className="req-block">
                <h4>{label}</h4>
                {items.length === 0 ? <p className="req-none">기재된 내용 없음</p> : (
                  <ul>{items.map((it, i) => <li key={i}>{it}</li>)}</ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </li>
  );
}
