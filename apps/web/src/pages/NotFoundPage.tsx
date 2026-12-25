import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-start justify-center bg-[#F7F9FC] px-6 text-[#16213A]">
      <div className="mx-auto max-w-md rounded-[4px] border border-[#D9DEE8] bg-white p-6">
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-[#5A6478]">
          The page you requested does not exist or may have been moved.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex min-h-[44px] items-center rounded-[6px] bg-[#3446C8] px-4 text-sm font-medium text-white"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
