export type Job = {
  id: number;
  company: string;
  title: string;
  position: string;
  url: string;
  posted_at: string;
  deadline: string | null;
  requirements: string;
  preferred: string;
  certifications: string;
  save_count: number;
  created_at: string;
  updated_at: string;
};

export type JobForm = Omit<Job, 'id' | 'save_count' | 'created_at' | 'updated_at' | 'deadline'> & { deadline: string };
export type SortKey = 'latest' | 'popular' | 'deadline';

export class ApiError extends Error {
  constructor(message: string, public errors?: Record<string, string>) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.message ?? `요청 실패 (${res.status})`, body.errors);
  return body as T;
}

export const api = {
  listJobs: (sort: SortKey) => request<{ items: Job[] }>(`/api/jobs?sort=${sort}`).then((r) => r.items),
  createJob: (form: JobForm) => request<Job>('/api/jobs', { method: 'POST', body: JSON.stringify(form) }),
};
