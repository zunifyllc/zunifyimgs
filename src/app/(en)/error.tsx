'use client';

import { RouteErrorView } from '@/components/layout/RouteErrorView';

export default function EnErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteErrorView locale="en" reset={reset} />;
}
