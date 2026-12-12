'use client';

import type { ValidatedPersistedEditorState } from '@/lib/image/editorState';

export interface CloudStatusUser {
  id: string;
  email: string;
  name: string | null;
  fullName?: string;
  displayName?: string;
  emailVerified?: boolean;
  createdAt?: string | null;
  sessionCreatedAt?: string | null;
  avatarUrl?: string | null;
  preferredLanguage?: 'en' | 'es';
  preferredTheme?: 'system' | 'light' | 'dark';
}

export interface CloudStatusResponse {
  services: {
    database: boolean;
    auth: boolean;
    storage: boolean;
    encryption?: boolean;
    allConfigured: boolean;
    missingVariables: string[];
    maxUploadBytes?: number;
    configuredQuotaBytes?: number | null;
  };
  authenticated: boolean;
  user: CloudStatusUser | null;
}

export interface CloudAssetDto {
  id: string;
  purpose: 'original' | 'watermark' | 'preview' | 'avatar';
  originalFilename: string;
  detectedMime: string;
  byteSize: number;
  width: number | null;
  height: number | null;
  hasTransparency: boolean;
  hasPreview: boolean;
  thumbnailUrl: string;
  contentUrl: string;
  referencingProjects?: Array<{ id: string; title: string }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface CloudProjectDto {
  id: string;
  title: string;
  originalAssetId: string;
  watermarkAssetId: string | null;
  schemaVersion: number;
  editorState: ValidatedPersistedEditorState;
  revision: number;
  createdAt: string;
  updatedAt: string;
  originalAsset: Omit<CloudAssetDto, 'purpose' | 'referencingProjects' | 'createdAt' | 'updatedAt'> | null;
  watermarkAsset: Omit<CloudAssetDto, 'purpose' | 'referencingProjects' | 'createdAt' | 'updatedAt'> | null;
}

export interface UserProfileDto {
  userId: string;
  email: string;
  emailVerified: boolean;
  accountCreatedAt: string | null;
  fullName: string;
  displayName: string;
  bio: string;
  country: string;
  avatarAssetId: string | null;
  avatarUrl: string | null;
  preferredLanguage: 'en' | 'es';
  preferredTheme: 'system' | 'light' | 'dark';
  updatedAt: string | null;
}

export interface FavoriteToolDto {
  id?: string;
  toolSlug: string;
  createdAt: string;
}

export interface ToolHistoryEntryDto {
  id?: string;
  toolSlug: string;
  usageCount: number;
  lastUsedAt: string;
}

export interface StorageUsageDto {
  totalStoredImages: number;
  totalProjects: number;
  originalCount: number;
  originalBytes: number;
  watermarkCount: number;
  watermarkBytes: number;
  avatarCount: number;
  avatarBytes: number;
  previewBytes: number;
  plaintextBytesTotal: number;
  encryptedBytesTotal: number;
  encryptionOverheadBytes: number;
  configuredQuotaBytes: number | null;
  availableBytes: number | null;
  maxUploadBytes: number;
}

export interface DashboardSummaryDto {
  schemaPending?: boolean;
  user: {
    id: string;
    email: string;
    fullName: string;
    displayName: string;
    emailVerified: boolean;
    createdAt: string | null;
    avatarUrl: string | null;
    preferredLanguage: 'en' | 'es';
    preferredTheme: 'system' | 'light' | 'dark';
  };
  stats: {
    totalProjects: number;
    totalImages: number;
    storageBytesUsed: number;
    totalFavorites: number;
    totalRecentTools: number;
  };
  storageUsage?: StorageUsageDto;
  recentProjects: Array<{
    id: string;
    title: string;
    originalAssetId: string;
    watermarkAssetId: string | null;
    revision: number;
    createdAt: string;
    updatedAt: string;
    originalAsset: {
      id: string;
      originalFilename: string;
      detectedMime: string;
      byteSize: number;
      width: number | null;
      height: number | null;
      thumbnailUrl: string;
    } | null;
  }>;
  recentImages: Array<{
    id: string;
    purpose: string;
    originalFilename: string;
    detectedMime: string;
    byteSize: number;
    width: number | null;
    height: number | null;
    hasTransparency: boolean;
    hasPreview: boolean;
    thumbnailUrl: string;
    contentUrl: string;
    createdAt: string;
  }>;
  favoriteTools: FavoriteToolDto[];
  recentTools: ToolHistoryEntryDto[];
}

export type ListSortOption = 'newest' | 'oldest' | 'name';

export class CloudApiError extends Error {
  status: number;
  code: string;
  data?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, data?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

async function parseApiResponse<T>(res: Response): Promise<T> {
  let json: Record<string, unknown> | null = null;
  try {
    json = (await res.json()) as Record<string, unknown>;
  } catch {
    json = null;
  }

  if (!res.ok) {
    throw new CloudApiError(
      res.status,
      typeof json?.code === 'string' ? json.code : `HTTP_${res.status}`,
      typeof json?.error === 'string' ? json.error : `Request failed (HTTP ${res.status})`,
      json ?? undefined
    );
  }

  return json as T;
}

export async function fetchCloudStatus(): Promise<CloudStatusResponse> {
  const res = await fetch('/api/cloud/status', {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
  });
  return parseApiResponse<CloudStatusResponse>(res);
}

export async function fetchDashboardSummary(): Promise<DashboardSummaryDto> {
  const res = await fetch('/api/dashboard', {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
  });
  return parseApiResponse<DashboardSummaryDto>(res);
}

export async function fetchUserProfile(): Promise<UserProfileDto> {
  const res = await fetch('/api/account/profile', {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
  });
  const data = await parseApiResponse<{ profile: UserProfileDto }>(res);
  return data.profile;
}

export async function updateUserProfile(payload: {
  fullName?: string;
  displayName?: string;
  bio?: string;
  country?: string;
  preferredLanguage?: 'en' | 'es';
  preferredTheme?: 'system' | 'light' | 'dark';
}): Promise<UserProfileDto> {
  const res = await fetch('/api/account/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  });
  const data = await parseApiResponse<{ profile: UserProfileDto }>(res);
  return data.profile;
}

function postFormWithProgress<T>(params: {
  url: string;
  form: FormData;
  headers?: Record<string, string>;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (params.signal?.aborted) {
      reject(new CloudApiError(0, 'UPLOAD_CANCELED', 'Upload canceled.'));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', params.url, true);
    xhr.withCredentials = true;

    if (params.headers) {
      for (const [k, v] of Object.entries(params.headers)) {
        xhr.setRequestHeader(k, v);
      }
    }

    const onAbort = () => {
      xhr.abort();
      reject(new CloudApiError(0, 'UPLOAD_CANCELED', 'Upload canceled.'));
    };

    if (params.signal) {
      params.signal.addEventListener('abort', onAbort, { once: true });
    }

    const cleanup = () => {
      if (params.signal) {
        params.signal.removeEventListener('abort', onAbort);
      }
    };

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        // Reserve 95..100% for server-side AES-256-GCM encryption + Uploadthing + Neon commit
        const pct = Math.min(95, Math.max(1, Math.round((ev.loaded / ev.total) * 95)));
        params.onProgress?.(pct);
      }
    };

    xhr.onerror = () => {
      cleanup();
      reject(new CloudApiError(0, 'NETWORK_ERROR', 'Network error while uploading image.'));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new CloudApiError(0, 'UPLOAD_CANCELED', 'Upload canceled.'));
    };

    xhr.onload = () => {
      cleanup();
      let json: Record<string, unknown> | null = null;
      try {
        json = JSON.parse(xhr.responseText) as Record<string, unknown>;
      } catch {
        json = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && json) {
        params.onProgress?.(100);
        resolve(json as T);
        return;
      }

      reject(
        new CloudApiError(
          xhr.status,
          typeof json?.code === 'string' ? json.code : `HTTP_${xhr.status}`,
          typeof json?.error === 'string'
            ? json.error
            : xhr.status === 413
              ? 'File exceeds the server upload size limit.'
              : `Upload failed (HTTP ${xhr.status})`,
          json ?? undefined
        )
      );
    };

    xhr.send(params.form);
  });
}

export async function uploadProfileAvatar(params: {
  file: File;
  width?: number;
  height?: number;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<{ avatarAssetId: string; avatarUrl: string }> {
  const form = new FormData();
  form.append('file', params.file);
  if (params.width) form.append('width', String(Math.round(params.width)));
  if (params.height) form.append('height', String(Math.round(params.height)));

  return postFormWithProgress<{ avatarAssetId: string; avatarUrl: string }>({
    url: '/api/account/avatar',
    form,
    onProgress: params.onProgress,
    signal: params.signal,
  });
}

export async function removeProfileAvatar(): Promise<{ removed: boolean }> {
  const res = await fetch('/api/account/avatar', {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  return parseApiResponse<{ removed: boolean }>(res);
}

export async function deleteAccountData(payload: {
  confirmationText: string;
  reason?: string;
}): Promise<{
  cleaned: boolean;
  projectsDeleted: number;
  assetsDeleted: number;
  storageQueuedForRetry: boolean;
}> {
  const res = await fetch('/api/account/delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  });
  return parseApiResponse(res);
}

export async function fetchFavoriteTools(): Promise<FavoriteToolDto[]> {
  const res = await fetch('/api/favorites', {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
  });
  const data = await parseApiResponse<{ favorites: FavoriteToolDto[] }>(res);
  return data.favorites;
}

export async function addFavoriteTool(toolSlug: string): Promise<{ saved: boolean; toolSlug: string }> {
  const res = await fetch('/api/favorites', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ toolSlug }),
  });
  return parseApiResponse(res);
}

export async function removeFavoriteTool(toolSlug: string): Promise<{ removed: boolean; toolSlug: string }> {
  const res = await fetch(`/api/favorites?toolSlug=${encodeURIComponent(toolSlug)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  return parseApiResponse(res);
}

export async function fetchToolHistory(): Promise<ToolHistoryEntryDto[]> {
  const res = await fetch('/api/history', {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
  });
  const data = await parseApiResponse<{ history: ToolHistoryEntryDto[] }>(res);
  return data.history;
}

export async function recordToolHistoryUsage(toolSlug: string): Promise<void> {
  try {
    await fetch('/api/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ toolSlug }),
    });
  } catch {
    // Non-blocking background telemetry-free recent-tool record
  }
}

export async function clearToolHistory(toolSlug?: string): Promise<{ cleared: boolean }> {
  const query = toolSlug ? `?toolSlug=${encodeURIComponent(toolSlug)}` : '';
  const res = await fetch(`/api/history${query}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  return parseApiResponse(res);
}

export async function fetchUserAssetsPage(params?: {
  purpose?: 'original' | 'watermark';
  q?: string;
  sort?: ListSortOption;
  limit?: number;
  offset?: number;
}): Promise<{
  assets: CloudAssetDto[];
  total: number;
  hasMore: boolean;
  storageBytesUsed: number;
}> {
  const sp = new URLSearchParams();
  if (params?.purpose) sp.set('purpose', params.purpose);
  if (params?.q) sp.set('q', params.q);
  if (params?.sort) sp.set('sort', params.sort);
  if (params?.limit) sp.set('limit', String(params.limit));
  if (params?.offset) sp.set('offset', String(params.offset));
  const qs = sp.toString();
  const res = await fetch(`/api/assets${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
  });
  return parseApiResponse(res);
}

export async function fetchUserAssets(purpose?: 'original' | 'watermark'): Promise<CloudAssetDto[]> {
  const page = await fetchUserAssetsPage({ purpose, limit: 100 });
  return page.assets;
}

export async function fetchUserAsset(assetId: string): Promise<CloudAssetDto> {
  const res = await fetch(`/api/assets/${encodeURIComponent(assetId)}`, {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
  });
  const data = await parseApiResponse<{ asset: CloudAssetDto }>(res);
  return data.asset;
}

export async function uploadPrivateAsset(params: {
  file: File;
  purpose: 'original' | 'watermark';
  width?: number;
  height?: number;
  hasTransparency?: boolean;
  previewBlob?: Blob | null;
  idempotencyKey?: string;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<CloudAssetDto> {
  const form = new FormData();
  form.append('file', params.file);
  form.append('purpose', params.purpose);
  if (params.width) form.append('width', String(Math.round(params.width)));
  if (params.height) form.append('height', String(Math.round(params.height)));
  if (params.hasTransparency) form.append('hasTransparency', 'true');
  if (params.idempotencyKey) form.append('idempotencyKey', params.idempotencyKey);
  if (params.previewBlob) {
    const ext = params.previewBlob.type === 'image/png' ? 'png' : 'jpg';
    form.append('previewFile', new File([params.previewBlob], `preview.${ext}`, { type: params.previewBlob.type }));
  }

  const data = await postFormWithProgress<{ asset: CloudAssetDto }>({
    url: '/api/assets/upload',
    form,
    headers: params.idempotencyKey ? { 'X-Idempotency-Key': params.idempotencyKey } : undefined,
    onProgress: params.onProgress,
    signal: params.signal,
  });
  return data.asset;
}

export async function deleteUserAsset(
  assetId: string,
  options?: { forceDeleteProjects?: boolean }
): Promise<{ deleted: boolean; deletedProjectIds: string[] }> {
  const query = options?.forceDeleteProjects ? '?forceDeleteProjects=true' : '';
  const res = await fetch(`/api/assets/${encodeURIComponent(assetId)}${query}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  return parseApiResponse<{ deleted: boolean; deletedProjectIds: string[] }>(res);
}

export async function bulkDeleteUserAssets(
  ids: string[],
  options?: { forceDeleteProjects?: boolean }
): Promise<{ deletedCount: number; deletedIds: string[]; deletedProjectIds: string[] }> {
  const res = await fetch('/api/assets/bulk-delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({
      ids,
      forceDeleteProjects: Boolean(options?.forceDeleteProjects),
    }),
  });
  return parseApiResponse(res);
}

export async function downloadPrivateAssetAsFile(params: {
  assetId: string;
  filename: string;
  mimeType: string;
  signal?: AbortSignal;
}): Promise<File> {
  const res = await fetch(`/api/assets/${encodeURIComponent(params.assetId)}/content?variant=original`, {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
    signal: params.signal,
  });

  if (!res.ok) {
    throw new CloudApiError(res.status, `HTTP_${res.status}`, 'Could not download private image from storage.');
  }

  const blob = await res.blob();
  return new File([blob], params.filename, {
    type: params.mimeType || blob.type || 'application/octet-stream',
  });
}

export async function fetchUserProjectsPage(params?: {
  q?: string;
  sort?: ListSortOption;
  limit?: number;
  offset?: number;
}): Promise<{ projects: CloudProjectDto[]; total: number; hasMore: boolean }> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set('q', params.q);
  if (params?.sort) sp.set('sort', params.sort);
  if (params?.limit) sp.set('limit', String(params.limit));
  if (params?.offset) sp.set('offset', String(params.offset));
  const qs = sp.toString();
  const res = await fetch(`/api/projects${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
  });
  return parseApiResponse(res);
}

export async function fetchUserProjects(): Promise<CloudProjectDto[]> {
  const page = await fetchUserProjectsPage({ limit: 100 });
  return page.projects;
}

export async function fetchUserProject(projectId: string): Promise<CloudProjectDto> {
  const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
  });
  const data = await parseApiResponse<{ project: CloudProjectDto }>(res);
  return data.project;
}

export async function createCloudProject(params: {
  title: string;
  originalAssetId: string;
  watermarkAssetId: string | null;
  editorState: ValidatedPersistedEditorState;
  idempotencyKey: string;
}): Promise<CloudProjectDto> {
  const res = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(params),
  });
  const data = await parseApiResponse<{ project: CloudProjectDto }>(res);
  return data.project;
}

export async function updateCloudProject(
  projectId: string,
  params: {
    title?: string;
    originalAssetId?: string;
    watermarkAssetId?: string | null;
    editorState?: ValidatedPersistedEditorState;
    expectedRevision: number;
  }
): Promise<CloudProjectDto> {
  const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(params),
  });
  const data = await parseApiResponse<{ project: CloudProjectDto }>(res);
  return data.project;
}

export async function duplicateCloudProject(projectId: string): Promise<CloudProjectDto> {
  const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/duplicate`, {
    method: 'POST',
    credentials: 'same-origin',
  });
  const data = await parseApiResponse<{ project: CloudProjectDto }>(res);
  return data.project;
}

export async function deleteCloudProject(projectId: string): Promise<{ deleted: boolean }> {
  const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  return parseApiResponse<{ deleted: boolean }>(res);
}

export async function bulkDeleteCloudProjects(
  ids: string[]
): Promise<{ deletedCount: number; deletedIds: string[] }> {
  const res = await fetch('/api/projects/bulk-delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ ids }),
  });
  return parseApiResponse(res);
}
