'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FolderOpen,
  Image as ImageIcon,
  Pencil,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { localePath, type Locale } from '@/lib/i18n/types';
import {
  deleteCloudProject,
  fetchCloudStatus,
  fetchUserProjects,
  updateCloudProject,
  type CloudProjectDto,
  type CloudStatusResponse,
} from '@/lib/cloud/client';
import { CloudUnavailableNotice } from './CloudUnavailableNotice';
import { AdsterraSlot } from '@/components/ads/AdsterraSlot';

interface ProjectsDashboardViewProps {
  locale: Locale;
}

export function ProjectsDashboardView({ locale }: ProjectsDashboardViewProps) {
  const dict = getDictionary(locale);
  const acc = dict.account;

  const [status, setStatus] = useState<CloudStatusResponse | null>(null);
  const [projects, setProjects] = useState<CloudProjectDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [savingRename, setSavingRename] = useState(false);

  const [deletingProject, setDeletingProject] = useState<CloudProjectDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const s = await fetchCloudStatus();
      setStatus(s);
      if (s.services.allConfigured && s.authenticated) {
        const list = await fetchUserProjects();
        setProjects(list);
      } else {
        setProjects([]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const s = await fetchCloudStatus();
        if (!active) return;
        setStatus(s);
        if (s.services.allConfigured && s.authenticated) {
          const list = await fetchUserProjects();
          if (!active) return;
          setProjects(list);
        } else {
          setProjects([]);
        }
      } catch (err) {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load projects.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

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
      await loadAll();
    } finally {
      setSavingRename(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProject) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      await deleteCloudProject(deletingProject.id);
      setProjects((prev) => prev.filter((p) => p.id !== deletingProject.id));
      setDeletingProject(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete project.');
    } finally {
      setIsDeleting(false);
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
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            {acc.projectsTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{acc.projectsSubtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={localePath(locale, '/images')}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ImageIcon className="h-4 w-4" aria-hidden="true" />
            <span>{dict.nav.myImages}</span>
          </a>
          <a
            href={localePath(locale, '/tools/image-editor')}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-700 px-4 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>{acc.newProjectCta}</span>
          </a>
        </div>
      </div>

      {/* Placement 1: Isolated horizontal banner outside private projects grid */}
      <AdsterraSlot placement="horizontal" slotId="projects-top" isolated />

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
            onClick={() => void loadAll()}
            className="text-xs font-semibold underline"
          >
            {acc.retryButton}
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          {acc.loadingLabel}
        </div>
      ) : !status?.services.allConfigured ? (
        <CloudUnavailableNotice
          locale={locale}
          missingVariables={status?.services.missingVariables ?? []}
        />
      ) : !status.authenticated ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-4 dark:border-slate-800 dark:bg-slate-900">
          <FolderOpen className="mx-auto h-9 w-9 text-sky-700 dark:text-sky-400" aria-hidden="true" />
          <h2 className="text-lg font-bold text-slate-950 dark:text-white">{acc.signInRequiredTitle}</h2>
          <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-400">
            {acc.signInRequiredBody}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <a
              href={`${localePath(locale, '/sign-in')}?next=${encodeURIComponent(localePath(locale, '/projects'))}`}
              className="inline-flex h-10 items-center rounded-lg bg-sky-700 px-5 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950"
            >
              {dict.nav.signIn}
            </a>
            <a
              href={`${localePath(locale, '/sign-up')}?next=${encodeURIComponent(localePath(locale, '/projects'))}`}
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {dict.nav.createAccount}
            </a>
          </div>
        </div>
      ) : projects.length === 0 ? (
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
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="projects-grid">
          {projects.map((project) => {
            const isRenaming = renamingId === project.id;
            return (
              <article
                key={project.id}
                data-testid={`project-card-${project.id}`}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="relative flex h-44 items-center justify-center overflow-hidden border-b border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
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

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <a
                      href={localePath(locale, `/tools/image-editor?project=${encodeURIComponent(project.id)}`)}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{acc.openInEditor}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(project.id);
                        setRenameDraft(project.title);
                      }}
                      aria-label={`${acc.renameAction} ${project.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingProject(project)}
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
      )}

      {/* Delete Project Confirmation Modal */}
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
      {/* Placements 2–4: Isolated display slots below private projects area */}
      <AdsterraSlot placement="in-content" slotId="projects-mid" isolated />
      <AdsterraSlot placement="native" slotId="projects-native" isolated />
      <AdsterraSlot placement="horizontal" slotId="projects-bottom" isolated />
    </div>
  );
}
