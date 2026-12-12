'use client';

import { RouteErrorView } from '@/components/layout/RouteErrorView';

export default function EsErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteErrorView locale="es" reset={reset} />;
}
