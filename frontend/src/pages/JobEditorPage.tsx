import { api, type JobDetail, type JobForm as Form } from '../api';
import { ErrorBox, Loading } from '../components/common';
import { JobForm } from '../components/JobForm';
import { seoulToday } from '../lib/date';
import { useLoad } from '../lib/useLoad';
import { go, setFlash } from '../router';
import { NotFoundPage } from './NotFoundPage';

const toForm = (j: JobDetail): Form => ({
  company: j.company, title: j.title, position: j.position, url: j.url,
  posted_at: j.posted_at, deadline: j.deadline ?? '',
  requirements: j.requirements, preferred: j.preferred, certifications: j.certifications,
});

const emptyForm = (): Form => ({
  company: '', title: '', position: '', url: '', posted_at: seoulToday(), deadline: '',
  requirements: '', preferred: '', certifications: '',
});

export function JobNewPage() {
  return (
    <>
      <a href="#/manage" className="back">← 공고 관리</a>
      <h1 className="form-title">공고 등록</h1>
      <JobForm
        initial={emptyForm()}
        submitLabel="등록"
        onCancel={() => go('/manage')}
        onSubmit={async (f) => {
          const job = await api.createJob(f);
          setFlash(`'${job.title}' 공고를 등록했습니다.`);
          go('/manage');
        }}
      />
    </>
  );
}

export function JobEditPage({ id }: { id: string }) {
  const { data: job, loading, error, notFound, reload } = useLoad(() => api.getJob(id), [id]);

  if (loading) return <Loading />;
  if (notFound) return <NotFoundPage message="수정할 공고를 찾을 수 없습니다. 삭제되었거나 잘못된 주소입니다." />;
  if (error || !job) return <ErrorBox message={error || '불러오지 못했습니다.'} onRetry={reload} />;

  return (
    <>
      <a href="#/manage" className="back">← 공고 관리</a>
      <h1 className="form-title">공고 수정</h1>
      <JobForm
        key={job.id}
        initial={toForm(job)}
        submitLabel="수정 저장"
        onCancel={() => go('/manage')}
        onSubmit={async (f) => {
          const saved = await api.updateJob(job.id, f);
          setFlash(`'${saved.title}' 공고를 수정했습니다.`);
          go('/manage');
        }}
      />
    </>
  );
}
