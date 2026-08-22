export function sanitizeUsername(value) {
  const username = String(value || '').trim().replace(/\s+/g, ' ');
  return username.slice(0, 30) || 'Guest';
}

export function normalizeVideoId(value) {
  const input = String(value || '').trim();
  if (!input) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(input)) return input;

  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') return url.pathname.split('/').filter(Boolean)[0]?.slice(0, 11) || null;
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (url.searchParams.get('v')) return url.searchParams.get('v').slice(0, 11);
      const parts = url.pathname.split('/').filter(Boolean);
      const markerIndex = parts.findIndex((part) => ['embed', 'shorts', 'live'].includes(part));
      if (markerIndex >= 0) return parts[markerIndex + 1]?.slice(0, 11) || null;
    }
  } catch {
    return null;
  }
  return null;
}

export function isValidRole(role, allRoles) {
  return allRoles.includes(role);
}
