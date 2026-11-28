'use client';

import type { ValidatedPersistedEditorState } from '@/lib/image/editorState';

export interface CloudStatusResponse {
  services: {
    database: boolean;
    auth: boolean;
    storage: boolean;
    allConfigured: boolean;
    missingVariables: string[];
  };
  authenticated: boolean;
  user: {
    id: string;
    email: string;
    name: string | null;
  } | null;
}

export interface CloudAssetDto {
  id: string;
  purpose: 'original' | 'watermark' | 'preview';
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

export async function fetchUserAssets(purpose?: 'original' | 'watermark'): Promise<CloudAssetDto[]> {
  const query = purpose ? `?purpose=${encodeURIComponent(purpose)}` : '';
  const res = await fetch(`/api/assets${query}`, {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
  });
  const data = await parseApiResponse<{ assets: CloudAssetDto[] }>(res);
  return data.assets;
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
}): Promise<CloudAssetDto> {
  const form = new FormData();
  form.append('file', params.file);
  form.append('purpose', params.purpose);
  if (params.width) form.append('width', String(Math.round(params.width)));
  if (params.height) form.append('height', String(Math.round(params.height)));
  if (params.hasTransparency) form.append('hasTransparency', 'true');
  if (params.previewBlob) {
    const ext = params.previewBlob.type === 'image/png' ? 'png' : 'jpg';
    form.append('previewFile', new File([params.previewBlob], `preview.${ext}`, { type: params.previewBlob.type }));
  }

  const res = await fetch('/api/assets/upload', {
    method: 'POST',
    body: form,
    credentials: 'same-origin',
  });
  const data = await parseApiResponse<{ asset: CloudAssetDto }>(res);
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

export async function fetchUserProjects(): Promise<CloudProjectDto[]> {
  const res = await fetch('/api/projects', {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
  });
  const data = await parseApiResponse<{ projects: CloudProjectDto[] }>(res);
  return data.projects;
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

export async function deleteCloudProject(projectId: string): Promise<{ deleted: boolean }> {
  const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  return parseApiResponse<{ deleted: boolean }>(res);
}
