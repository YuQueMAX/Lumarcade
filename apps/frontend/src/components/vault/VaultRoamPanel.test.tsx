/**
 * The private space's roam (1.7.0.74): a batch drawn from the album it was opened on, a new batch
 * that skips what it just showed, and continuous play from the batch without leaving the page.
 */
import type { VaultItem } from "@librephotos/api-client";
import React from "react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../i18n";
import { defined } from "../../util/defined.test-utils";
import { click, openDialog, renderInMantine, setUpMantineDom } from "../modals/confirmModal.test-utils";
import { VaultRoamPanel } from "./VaultRoamPanel";

const IDS = [11, 12, 13];

const stubs = vi.hoisted(() => ({
  albumId: null as number | null,
  exclude: [] as number[],
  grant: "",
}));

const item = (id: number): VaultItem => ({
  id,
  album_id: 1,
  name: `file-${id}.jpg`,
  media_type: "photo",
  size: 1000,
  created_at: "2026-11-01T10:00:00Z",
  has_thumb: true,
  thumb_url: `/api/vault/items/${id}/thumb/?sig=thumb-${id}`,
  file_url: `/api/vault/items/${id}/file/?sig=file-${id}`,
});

vi.mock("../../api_client/vault/hooks", () => ({
  useVaultRoamQuery: (albumId: number | null, exclude: number[], grant: string) => {
    stubs.albumId = albumId;
    stubs.exclude = exclude;
    stubs.grant = grant;
    return {
      data: IDS.filter(id => !exclude.includes(id)).map(item),
      isPending: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn<() => Promise<void>>(),
    };
  },
}));

beforeAll(async () => {
  setUpMantineDom();
  await i18n.changeLanguage("en");
});

beforeEach(() => {
  stubs.albumId = null;
  stubs.exclude = [];
  stubs.grant = "";
});

const render = (onExit = vi.fn<() => void>()) =>
  renderInMantine(
    <VaultRoamPanel grant="grant-1" albumId={7} albumLabel="Private" secondsPerItem={5} onExit={onExit} />
  );

const buttonWithText = (scope: ParentNode, label: string) =>
  defined([...scope.querySelectorAll("button")].find(button => button.textContent?.trim() === label));

describe("the private space's roam", () => {
  it("draws from the album it was opened on, with the grant", async () => {
    await render();
    expect(stubs.albumId).toBe(7);
    expect(stubs.grant).toBe("grant-1");
  });

  it("asks for the next batch without what it just showed", async () => {
    const { container } = await render();
    expect(stubs.exclude).toEqual([]);

    await click(buttonWithText(container, "New batch"));

    expect(stubs.exclude).toEqual(IDS);
  });

  it("starts the roam over once every item has been shown", async () => {
    const { container } = await render();
    await click(buttonWithText(container, "New batch"));
    expect(stubs.exclude).toEqual(IDS);
    expect(container.textContent).toContain("nothing left to draw");

    await click(buttonWithText(container, "New batch"));

    expect(stubs.exclude).toEqual([]);
  });

  it("opens an item from the batch and plays on from there", async () => {
    const { container } = await render();
    await click(defined(container.querySelector('[aria-label="file-12.jpg"]')) as HTMLElement);

    const dialog = defined(openDialog());
    expect(dialog.textContent).toContain("2 / 3");

    await click(defined(dialog.querySelector('[aria-label="Play all"]')) as HTMLElement);

    expect(defined(openDialog()).querySelector('[aria-label="Pause"]')).not.toBeNull();
  });

  it("leaves the roam from its own button", async () => {
    const onExit = vi.fn<() => void>();
    const { container } = await render(onExit);

    await click(buttonWithText(container, "Leave roam"));

    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
