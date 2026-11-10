import { useState } from 'react';
import { api, ApiError, type Job } from '../api';
import { DDayBadge, Empty, ErrorBox, Loading, Notice } from '../components/common';
import { fmtDate } from '../lib/date';
import { useLoad } from '../lib/useLoad';
import { takeFlash } from '../router';

export function ManagePage() {
  const { data: jobs, loading, error, reload } = useLoad(() => api.listJobs('latest').then((r) => r.items), []);
  const [notice, setNotice] = useState<{ msg: string; tone: 'success' | 'error' }>(() => ({ msg: takeFlash(), tone: 'success' }));
  const [busyId, setBusyId] = useState<number | null>(null);

  async function remove(job: Job) {
    setBusyId(job.id);
    setNotice({ msg: '', tone: 'success' });
    try {
      // 연관 기록 수를 먼저 확인해 확인창에 안내
      const { related } = await api.getJob(job.id);
      const extra = related.saved || related.qas
        ? `\n\n이 공고에 연결된 사용자 기록도 함께 삭제됩니다.\n· 저장·지원 상태·준비 메모 기록 ${related.saved}건 (저장 취소 후 보존 중인 기록 포함)\n· 면접 질문·답변 ${related.qas}건`
        : '';
      if (!window.confirm(`'${job.company} - ${job.title}' 공고를 삭제할까요?${extra}\n\n삭제하면 되돌릴 수 없습니다.`)) return;
      await api.deleteJob(job.id);
      setNotice({ msg: `'${job.title}' 공고를 삭제했습니다.`, tone: 'success' });
      await reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setNotice({ msg: '이미 삭제된 공고입니다.', tone: 'error' });
        await reload();
      } else {
        setNotice({ msg: `삭제하지 못했습니다. ${e instanceof Error ? e.message : ''}`, tone: 'error' });
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>공고 관리</h1>
          <p className="desc">공고를 등록하고 수정·삭제합니다.</p>
        </div>
        <a className="btn primary" href="#/manage/new">+ 공고 등록</a>
      </div>
      <Notice message={notice.msg} tone={notice.tone} />

      {loading && !jobs && <Loading />}
      {!loading && error && <ErrorBox message={error} onRetry={reload} />}
      {!error && jobs?.length === 0 && <Empty><p>등록된 공고가 없습니다. 오른쪽 위 ‘공고 등록’으로 시작하세요.</p></Empty>}
      {!error && !!jobs?.length && (
        <ul className="manage-list">
          <li className="manage-row manage-headrow" aria-hidden="true">
            <span>공고</span><span>게시일</span><span>마감</span><span />
          </li>
          {jobs.map((j) => (
            <li key={j.id} className="manage-row">
              <div className="manage-main">
                <a href={`#/jobs/${j.id}`} className="manage-title">{j.title}</a>
                <span className="manage-sub">{j.company} · {j.position}</span>
              </div>
              <span className="manage-date"><span className="m-label">게시 </span>{fmtDate(j.posted_at)}</span>
              <span className="manage-deadline">
                <span className="m-label">마감 </span>{j.deadline && fmtDate(j.deadline)} <DDayBadge deadline={j.deadline} />
              </span>
              <div className="manage-actions">
                <a className="btn small" href={`#/manage/${j.id}/edit`}>수정</a>
                <button className="btn small danger" onClick={() => remove(j)} disabled={busyId === j.id}>
                  {busyId === j.id ? '처리 중…' : '삭제'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
