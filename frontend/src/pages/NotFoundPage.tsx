export function NotFoundPage({ message = '요청한 페이지를 찾을 수 없습니다.' }: { message?: string }) {
  return (
    <div className="state">
      <h1 className="nf-title">404</h1>
      <p>{message}</p>
      <a className="btn primary" href="#/jobs">공고 탐색으로 이동</a>
    </div>
  );
}
