'use client';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100">
        <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center space-y-4">
          <h1 className="text-2xl font-bold tracking-tight">Something went wrong</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            ZunifyImage encountered an unexpected error. Your local browser files remain untouched.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex h-10 items-center rounded-lg bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800"
            >
              Try again
            </button>
            <a
              href="/"
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Return home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
