export function isOwnerOnlyDevPreview(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname.startsWith('ais-dev-');
}

export function getShareableBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  const { protocol, host, pathname } = window.location;
  const shareHost = host.startsWith('ais-dev-') ? `ais-pre-${host.slice('ais-dev-'.length)}` : host;
  const normalizedPath =
    !pathname || pathname === '/' || pathname === '/index.html'
      ? '/boardverse'
      : pathname.endsWith('/boardverse')
        ? pathname
        : pathname.replace(/\/+$/, '') || '/boardverse';
  return `${protocol}//${shareHost}${normalizedPath}`;
}

export function buildShareUrl(params: Record<string, string>): string {
  const base = getShareableBaseUrl();
  if (!base) return '';
  const search = new URLSearchParams(params);
  const query = search.toString();
  return query ? `${base}?${query}` : base;
}
