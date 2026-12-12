'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Pencil,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { getPhase1Dictionary } from '@/lib/i18n/phase1Dictionary';
import { localePath, type Locale } from '@/lib/i18n/types';
import {
  bulkDeleteCloudProjects,
  CloudApiError,
  deleteCloudProject,
  duplicateCloudProject,
  fetchCloudStatus,
  fetchUserProjectsPage,
  updateCloudProject,
  type CloudProjectDto,
  type CloudStatusResponse,
  type ListSortOption,
} from '@/lib/cloud/client';
import { AccountShell } from './AccountShell';

interface ProjectsDashboardViewProps {
  locale: Locale;
}

const PAGE_SIZE = 12;

export function ProjectsDashboardView({ locale }: ProjectsDashboardViewProps) {
  const dict = getDictionary(locale);
  const acc = dict.account;
  const p1 = getPhase1Dictionary(locale);
  const lib = p1.library;

  const [status, setStatus] = useState<CloudStatusResponse | null>(null);
  const [projects, setProjects] = useState<CloudProjectDto[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters & view mode
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [sort, setSort] = useState<ListSortOption>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Inline rename
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [savingRename, setSavingRename] = useState(false);

  // Duplicate
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  // Single & Bulk delete
  const [deletingProject, setDeletingProject] = useState<CloudProjectDto | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 220);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadPage = useCallback(
    async (offset: number, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);
      setSessionExpired(false);
      try {
        let currentStatus = status;
        if (!currentStatus || !append) {
          currentStatus = await fetchCloudStatus();
          setStatus(currentStatus);
        }
        if (currentStatus.services.allConfigured && currentStatus.authenticated) {
          const page = await fetchUserProjectsPage({
            q: debouncedQuery || undefined,
            sort,
            limit: PAGE_SIZE,
            offset,
          });
          setProjects((prev) => (append ? [...prev, ...page.projects] : page.projects));
          setTotal(page.total);
          setHasMore(page.hasMore);
          if (!append) {
            setSelectedIds(new Set());
          }
        } else {
          setProjects([]);
          setTotal(0);
          setHasMore(false);
        }
      } catch (err) {
        if (err instanceof CloudApiError && err.status === 401) {
          setSessionExpired(true);
        } else {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to load projects.');
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [debouncedQuery, sort]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadPage(0, false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadPage]);

  const handleRenameSubmit = async (project: CloudProjectDto) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) return;
    setSavingRename(true);
    setErrorMsg(null);
    try {
      const updated = await updateCloudProject(project.id, {
        title: trimmed,
        expectedRevision: project.revision,
      });
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setRenamingId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not rename project.');
      await loadPage(0, false);
    } finally {
      setSavingRename(false);
    }
  };

  const handleDuplicate = async (project: CloudProjectDto) => {
    setDuplicatingId(project.id);
    setErrorMsg(null);
    try {
      const copy = await duplicateCloudProject(project.id);
      setProjects((prev) => [copy, ...prev]);
      setTotal((prev) => prev + 1);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not duplicate project.');
    } finally {
      setDuplicatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProject) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      await deleteCloudProject(deletingProject.id);
      setProjects((prev) => prev.filter((p) => p.id !== deletingProject.id));
      setTotal((prev) => Math.max(0, prev - 1));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deletingProject.id);
        return next;
      });
      setDeletingProject(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete project.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      const res = await bulkDeleteCloudProjects(ids);
      const removed = new Set(res.deletedIds);
      setProjects((prev) => prev.filter((p) => !removed.has(p.id)));
      setTotal((prev) => Math.max(0, prev - res.deletedCount));
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete selected projects.');
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === projects.length && projects.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(projects.map((p) => p.id)));
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale === 'es' ? 'es-ES' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <AccountShell
      locale={locale}
      activeSection="projects"
      title={acc.projectsTitle}
      subtitle={acc.projectsSubtitle}
      status={status}
      loading={loading}
      sessionExpired={sessionExpired}
      headerActions={
        <a
          href={localePath(locale, '/tools/image-editor')}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-700 px-4 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>{acc.newProjectCta}</span>
        </a>
      }
    >
      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadPage(0, false)}
            className="text-xs font-semibold underline"
          >
            {lib.retryLoad}
          </button>
        </div>
      )}

      {/* Search, Sort & View Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={lib.searchProjectsPlaceholder}
            aria-label={lib.searchProjectsPlaceholder}
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="projects-sort-select">
            {lib.sortLabel}
          </label>
          <select
            id="projects-sort-select"
            value={sort}
            onChange={(e) => setSort(e.target.value as ListSortOption)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="newest">{lib.sortNewest}</option>
            <option value="oldest">{lib.sortOldest}</option>
            <option value="name">{lib.sortName}</option>
          </select>

          <div className="inline-flex rounded-lg border border-slate-300 p-0.5 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label={lib.viewGrid}
              aria-pressed={viewMode === 'grid'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${
                viewMode === 'grid'
                  ? 'bg-sky-700 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label={lib.viewList}
              aria-pressed={viewMode === 'list'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${
                viewMode === 'list'
                  ? 'bg-sky-700 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <List className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Multi-select Toolbar */}
      {projects.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="font-semibold text-sky-700 hover:underline dark:text-sky-400"
            >
              {selectedIds.size === projects.length ? lib.clearSelection : lib.selectAll}
            </button>
            <span>
              {lib.showingCount
                .replace('{shown}', String(projects.length))
                .replace('{total}', String(total))}
            </span>
          </div>

          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900 dark:text-white">
                {lib.selectedCount.replace('{count}', String(selectedIds.size))}
              </span>
              <button
                type="button"
                onClick={() => setBulkDeleteOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lib.bulkDelete}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {projects.length === 0 && !loading ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3 dark:border-slate-700 dark:bg-slate-900">
          <FolderOpen className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-950 dark:text-white">{acc.projectsEmptyTitle}</h2>
          <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-400">
            {acc.projectsEmptyBody}
          </p>
          <a
            href={localePath(locale, '/tools/image-editor')}
            className="mt-2 inline-flex h-10 items-center gap-2 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>{acc.newProjectCta}</span>
          </a>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="projects-grid">
          {projects.map((project) => {
            const isRenaming = renamingId === project.id;
            const isSelected = selectedIds.has(project.id);
            return (
              <article
                key={project.id}
                data-testid={`project-card-${project.id}`}
                className={`flex flex-col overflow-hidden rounded-xl border bg-white dark:bg-slate-900 ${
                  isSelected
                    ? 'border-sky-600 ring-1 ring-sky-600 dark:border-sky-400 dark:ring-sky-400'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="relative flex h-44 items-center justify-center overflow-hidden border-b border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
                  <label className="absolute left-2.5 top-2.5 z-10 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-white/90 shadow-sm dark:bg-slate-900/90">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(project.id)}
                      aria-label={`Select ${project.title}`}
                      className="h-4 w-4 rounded border-slate-300 text-sky-700"
                    />
                  </label>
                  {project.originalAsset?.thumbnailUrl ? (
                    <img
                      src={project.originalAsset.thumbnailUrl}
                      alt={project.title}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <ImageIcon className="h-8 w-8 text-slate-400" aria-hidden="true" />
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                  <div className="space-y-1.5">
                    {isRenaming ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          aria-label={dict.workspace.editor.projectTitleLabel}
                          className="h-9 min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                        <button
                          type="button"
                          disabled={savingRename}
                          onClick={() => void handleRenameSubmit(project)}
                          aria-label={acc.saveRename}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-sky-700 text-white hover:bg-sky-800 disabled:opacity-50"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          aria-label={acc.cancelAction}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <h2 className="truncate text-base font-bold text-slate-950 dark:text-white" title={project.title}>
                        {project.title}
                      </h2>
                    )}

                    <p className="text-xs text-slate-600 tabular-nums dark:text-slate-400">
                      {acc.updatedLabel}: {formatDate(project.updatedAt)} · {acc.revisionLabel} {project.revision}
                    </p>
                    {project.originalAsset && (
                      <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {project.originalAsset.originalFilename}
                        {project.originalAsset.width && project.originalAsset.height
                          ? ` · ${project.originalAsset.width}×${project.originalAsset.height} px`
                          : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2">
                    <a
                      href={localePath(locale, `/tools/image-editor?project=${encodeURIComponent(project.id)}`)}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{acc.openInEditor}</span>
                    </a>
                    <button
                      type="button"
                      disabled={duplicatingId === project.id}
                      onClick={() => void handleDuplicate(project)}
                      title={lib.duplicate}
                      aria-label={`${lib.duplicate} ${project.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(project.id);
                        setRenameDraft(project.title);
                      }}
                      title={acc.renameAction}
                      aria-label={`${acc.renameAction} ${project.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingProject(project)}
                      title={acc.deleteAction}
                      aria-label={`${acc.deleteAction} ${project.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <ul
          data-testid="projects-list"
          className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900"
        >
          {projects.map((project) => {
            const isSelected = selectedIds.has(project.id);
            const isRenaming = renamingId === project.id;
            return (
              <li
                key={project.id}
                className="flex flex-wrap items-center gap-3 px-4 py-3"
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleSelect(project.id)}
                  aria-label={`Select ${project.title}`}
                  className="h-4 w-4 shrink-0 rounded border-slate-300 text-sky-700"
                />
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
                  {project.originalAsset?.thumbnailUrl ? (
                    <img
                      src={project.originalAsset.thumbnailUrl}
                      alt={project.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="h-5 w-5 text-slate-400" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  {isRenaming ? (
                    <div className="flex max-w-sm items-center gap-1.5">
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        className="h-8 min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={savingRename}
                        onClick={() => void handleRenameSubmit(project)}
                        aria-label={acc.saveRename}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-sky-700 text-white"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingId(null)}
                        aria-label={acc.cancelAction}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <p className="truncate text-sm font-bold text-slate-950 dark:text-white">
                      {project.title}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {formatDate(project.updatedAt)} · {acc.revisionLabel} {project.revision}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <a
                    href={localePath(locale, `/tools/image-editor?project=${encodeURIComponent(project.id)}`)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{acc.openInEditor}</span>
                  </a>
                  <button
                    type="button"
                    disabled={duplicatingId === project.id}
                    onClick={() => void handleDuplicate(project)}
                    aria-label={`${lib.duplicate} ${project.title}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(project.id);
                      setRenameDraft(project.title);
                    }}
                    aria-label={`${acc.renameAction} ${project.title}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingProject(project)}
                    aria-label={`${acc.deleteAction} ${project.title}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void loadPage(projects.length, true)}
            className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {loadingMore ? lib.loadingMore : lib.loadMore}
          </button>
        </div>
      )}

      {/* Single Delete Project Confirmation Modal */}
      {deletingProject && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4 dark:border-slate-700 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {acc.deleteProjectConfirmTitle}
            </h2>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {deletingProject.title}
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {acc.deleteProjectConfirmBody}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingProject(null)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                {acc.cancelAction}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="h-10 rounded-lg bg-rose-700 px-4 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {acc.deleteProjectConfirmButton}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {bulkDeleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4 dark:border-slate-700 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              {lib.bulkDeleteConfirmTitle.replace('{count}', String(selectedIds.size))}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {lib.bulkDeleteConfirmBody}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setBulkDeleteOpen(false)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                {acc.cancelAction}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmBulkDelete()}
                className="h-10 rounded-lg bg-rose-700 px-4 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {lib.bulkDelete}
              </button>
            </div>
          </div>
        </div>
      )}
    </AccountShell>
  );
}
