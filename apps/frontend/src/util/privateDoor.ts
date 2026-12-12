const metaContent = (name: string): string | null =>
  document.querySelector(`meta[name="${name}"]`)?.getAttribute("content") ?? null;

export function isPrivateDoor(): boolean {
  return metaContent("lumarcade-private-door") === "1";
}

export function privateAlbumPort(): number | null {
  const value = metaContent("lumarcade-private-port");
  if (value === null) {
    return null;
  }
  const port = Number(value);
  return Number.isInteger(port) && port > 0 ? port : null;
}

export function privateAlbumUrl(): string | null {
  const port = privateAlbumPort();
  if (port === null) {
    return null;
  }
  return `${window.location.protocol}//${window.location.hostname}:${port}/`;
}

export function libraryPort(): number | null {
  const value = metaContent("lumarcade-library-port");
  if (value === null) {
    return null;
  }
  const port = Number(value);
  return Number.isInteger(port) && port > 0 ? port : null;
}

export function libraryUrl(): string | null {
  const port = libraryPort();
  if (port === null) {
    return null;
  }
  return `${window.location.protocol}//${window.location.hostname}:${port}/`;
}

export function isExternalLink(link: string): boolean {
  return link.startsWith("http://") || link.startsWith("https://");
}
