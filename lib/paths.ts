export const academyBasePath = "/academy";

export function academyPath(path: string) {
  if (path === academyBasePath || path.startsWith(`${academyBasePath}/`)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${academyBasePath}${normalized}`;
}

export function isTrustedOrigin(requestOrigin: string | null, configuredOrigin: string) {
  if (!requestOrigin) return false;
  try {
    const request = new URL(requestOrigin);
    const configured = new URL(configuredOrigin);
    if (request.origin !== requestOrigin) return false;
    if (request.origin === configured.origin) return true;
    const jaixoraOrigins = new Set(["https://jaixora.com", "https://www.jaixora.com"]);
    return jaixoraOrigins.has(request.origin) && jaixoraOrigins.has(configured.origin);
  } catch {
    return false;
  }
}
