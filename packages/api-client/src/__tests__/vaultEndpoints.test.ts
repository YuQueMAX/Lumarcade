/**
 * The private space's list endpoints (1.6.0.30): each follows the server's
 * `next`, and the grant header goes with every page, not only the first.
 *
 * The vault is read with `X-Vault-Token` and no cookies, so a page request
 * without it would come back 403 and the list would stop at page one.
 */
import { describe, expect, it, vi } from "vitest";
import * as endpoints from "../endpoints";
import { createApiClient } from "../transport";
import { defined } from "./defined";

const API = "https://demo.example.com/api";
const GRANT = "grant-1";
const FUTURE_JWT =
  "eyJhbGciOiJIUzI1NiJ9." + Buffer.from(JSON.stringify({ exp: 9999999999, user_id: 1 })).toString("base64url") + ".sig";

function item(id: number) {
  return {
    id,
    album_id: 1,
    name: `file-${id}.jpg`,
    media_type: "photo",
    size: 1024,
    created_at: "2026-11-01T10:00:00Z",
    has_thumb: true,
    thumb_url: `/api/vault/items/${id}/thumb/?sig=thumb-${id}`,
    file_url: `/api/vault/items/${id}/file/?sig=file-${id}`,
  };
}

function page(rows: unknown[], next: string | null) {
  return { count: rows.length, next, previous: null, results: rows, page: 1, page_size: 200, num_pages: 1 };
}

/**
 * A server whose pages are given by URL, recording each request's URL and
 * `X-Vault-Token` (the shared harness does not record headers, and comparing
 * a request object that carries one would break its other users).
 */
function pagedServer(pages: Record<string, unknown>) {
  const sent: { url: string; token: string | null }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    sent.push({
      url: String(input),
      token: new Headers(init?.headers).get("x-vault-token"),
    });
    const body = pages[String(input)] ?? page([], null);
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  });
  const client = createApiClient({
    baseUrl: "https://demo.example.com",
    tokens: {
      getAccessToken: () => FUTURE_JWT,
      getRefreshToken: () => "r",
      setAccessToken: () => {},
      clearTokens: () => {},
    },
    fetch: fetchMock,
  });
  return { client, sent };
}

describe("vault list endpoints", () => {
  it("reads every page of the All view, with the grant on each", async () => {
    const first = `${API}/vault/items/?page_size=200`;
    const second = `${API}/vault/items/?page_size=200&page=2`;
    const { client, sent } = pagedServer({
      [first]: page([item(1), item(2)], second),
      [second]: page([item(3)], null),
    });

    const items = await endpoints.fetchVaultItems(client, GRANT);

    expect(items.map(row => row.id)).toEqual([1, 2, 3]);
    expect(sent).toEqual([
      { url: first, token: GRANT },
      { url: second, token: GRANT },
    ]);
  });

  it("reads every page of one album's items", async () => {
    const first = `${API}/vault/albums/4/items/?page_size=200`;
    const second = `${API}/vault/albums/4/items/?page_size=200&page=2`;
    const { client, sent } = pagedServer({
      [first]: page([item(5)], second),
      [second]: page([item(6)], null),
    });

    const items = await endpoints.fetchVaultAlbumItems(client, 4, GRANT);

    expect(items.map(row => row.id)).toEqual([5, 6]);
    expect(defined(sent[1]).token).toBe(GRANT);
  });

  it("reads every page of the album list", async () => {
    const first = `${API}/vault/albums/?page_size=200`;
    const second = `${API}/vault/albums/?page_size=200&page=2`;
    const album = (id: number) => ({ id, title: `album ${id}`, item_count: 1, created_at: "2026-11-01T10:00:00Z" });
    const { client, sent } = pagedServer({
      [first]: page([album(1)], second),
      [second]: page([album(2)], null),
    });

    const albums = await endpoints.fetchVaultAlbums(client, GRANT);

    expect(albums.map(row => row.id)).toEqual([1, 2]);
    expect(defined(sent[1]).token).toBe(GRANT);
  });
});

describe("vault roam", () => {
  it("draws a batch with the album, the skipped ids, the kind and the grant", async () => {
    const rows = [item(2)];
    const sent: { url: string; token: string | null }[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      sent.push({
        url: String(input),
        token: new Headers(init?.headers).get("x-vault-token"),
      });
      return new Response(JSON.stringify(rows), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    const client = createApiClient({
      baseUrl: "https://demo.example.com",
      tokens: {
        getAccessToken: () => FUTURE_JWT,
        getRefreshToken: () => "r",
        setAccessToken: () => {},
        clearTokens: () => {},
      },
      fetch: fetchMock,
    });

    const drawn = await endpoints.fetchVaultRoam(client, GRANT, {
      albumId: 4,
      count: 3,
      videosOnly: true,
      exclude: [1, 2],
    });

    expect(drawn.map(row => row.id)).toEqual([2]);
    const request = defined(sent[0]);
    expect(request.url).toContain("/vault/roam/?");
    expect(request.url).toContain("album_id=4");
    expect(request.url).toContain("count=3");
    expect(request.url).toContain("videos_only=true");
    expect(request.url).toContain("exclude=1&exclude=2");
    expect(request.token).toBe(GRANT);
  });
});
