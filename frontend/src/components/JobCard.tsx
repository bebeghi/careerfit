import { lines, type Job } from '../api';
import { fmtDate } from '../lib/date';
import { DDayBadge } from './common';

export function JobCard({ job }: { job: Job }) {
  const groups: [string, string[]][] = [
    ['자격요건', lines(job.requirements)],
    ['우대사항', lines(job.preferred)],
    ['자격증', lines(job.certifications)],
  ];
  return (
    <li>
      <a className="card job-card" href={`#/jobs/${job.id}`}>
        <div className="job-top">
          <div className="job-head">
            <div className="company">{job.company}</div>
            <h3 className="job-title">{job.title}</h3>
            <div className="meta">
              <span className="chip">{job.position}</span>
              <span>마감 {job.deadline ? fmtDate(job.deadline) : '상시채용'}</span>
            </div>
          </div>
          <DDayBadge deadline={job.deadline} />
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
      </a>
    </li>
  );
}
