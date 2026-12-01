export const resolveApiUrl = (configured) => configured?.trim().replace(/\/+$/, '') || '/api';

export function resolveAssetUrl(path, apiUrl = '/api', configuredOrigin = '') {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const origin = configuredOrigin.replace(/\/+$/, '') || apiUrl.replace(/\/api\/?$/, '');
  return `${origin}/${path.replace(/^\/+/, '')}`;
}
