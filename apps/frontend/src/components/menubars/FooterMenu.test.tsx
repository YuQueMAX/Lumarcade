import type { ImportJob } from "@librephotos/api-client";
import { MantineProvider } from "@mantine/core";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../i18n";
import { defined } from "../../util/defined.test-utils";
import type { UploadQueue } from "../upload/useUploadQueue";
import { FooterMenu } from "./FooterMenu";

const stubs = vi.hoisted(() => ({
  logout: vi.fn<() => void>(),
  queue: null as UploadQueue | null,
  openImports: [] as ImportJob[],
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
  useLocation: () => ({ pathname: "/" }),
  useNavigate: () => vi.fn<(options: { to: string }) => void>(),
}));
vi.mock("../../api_client/auth", () => ({ useLogoutMutation: () => ({ mutate: stubs.logout }) }));
vi.mock("../../api_client/server", async importOriginal => ({
  ...(await importOriginal<typeof import("../../api_client/server")>()),
  useFetchImageTagQuery: () => ({ data: { image_tag: "1.7.0.23" }, isPending: false }),
}));
vi.mock("../../api_client/user/hooks/useCurrentUserSelfDetailsQuery", () => ({
  useCurrentUserSelfDetailsQuery: () => ({ data: { username: "admin", is_superuser: false } }),
}));
vi.mock("../../hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: true }) }));
vi.mock("../upload/UploadContext", async importOriginal => ({
  ...(await importOriginal<typeof import("../upload/UploadContext")>()),
  useOptionalUpload: () => stubs.queue,
  useOptionalUploadProcessing: () => ({ openImports: stubs.openImports }),
}));

const queue = (isUploading: boolean): UploadQueue => ({
  items: [{ id: "a", file: new File([], "a.jpg"), status: isUploading ? "uploading" : "done", progress: 0 }],
  run: isUploading ? "uploading" : "idle",
  isUploading,
  start: vi.fn<UploadQueue["start"]>(),
  retry: vi.fn<UploadQueue["retry"]>(),
  cancel: vi.fn<UploadQueue["cancel"]>(),
  reset: vi.fn<UploadQueue["reset"]>(),
});

let root: Root;
let container: HTMLDivElement;

const openMenu = async () => {
  await act(async () => {
    root.render(
      // env="test" renders the menu and the dialog inline and without transitions.
      <MantineProvider env="test">
        <FooterMenu />
      </MantineProvider>
    );
  });
  await act(async () =>
    defined(container.querySelector<HTMLButtonElement>('button[aria-label="Account menu"]')).click()
  );
};

const logOutFromMenu = async () => {
  await openMenu();
  const logout = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(el =>
    el.textContent?.includes("Log out")
  );
  await act(async () => defined(logout).click());
};

beforeAll(async () => {
  // The account sheet's segmented control measures itself.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  await i18n.changeLanguage("en");
});

beforeEach(() => {
  vi.clearAllMocks();
  stubs.openImports = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("FooterMenu log out", () => {
  it("logs out at once when no upload runs", async () => {
    stubs.queue = queue(false);
    await logOutFromMenu();
    expect(stubs.logout).toHaveBeenCalledTimes(1);
  });

  it("asks first while an upload runs", async () => {
    stubs.queue = queue(true);
    await logOutFromMenu();
    expect(stubs.logout).not.toHaveBeenCalled();
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Log out while uploading?");
  });
});

describe("the phone bar (1.6.0.26)", () => {
  it("keeps four sections plus the account, and reaches sharing and the private space from the sheet", async () => {
    stubs.queue = queue(false);
    await act(async () => {
      root.render(
        <MantineProvider env="test">
          <FooterMenu />
        </MantineProvider>
      );
    });
    // The bar's four sections are links (Photos, Videos, Reels, Albums); the account button closes it.
    expect(container.querySelectorAll("a")).toHaveLength(4);
    expect(container.textContent).toContain(i18n.t("sidemenu.videos"));
    expect(container.textContent).toContain(i18n.t("sidemenu.reels"));
    expect(container.querySelector('button[aria-label="Account menu"]')).not.toBeNull();
    const privateSpace = i18n.t("sidemenu.privatespace");
    const sharing = i18n.t("sidemenu.sharing");
    expect(container.textContent).not.toContain(privateSpace);

    // The sheet keeps the rare destinations.
    await act(async () =>
      defined(container.querySelector<HTMLButtonElement>('button[aria-label="Account menu"]')).click()
    );
    expect(document.body.textContent).toContain(privateSpace);
    expect(document.body.textContent).toContain(sharing);
    expect(document.body.textContent).toContain(i18n.t("photos.deleted"));
  });
});

describe("FooterMenu upload imports (#2739)", () => {
  it("shows the uploads the server is still importing at the top of the menu", async () => {
    stubs.queue = queue(false);
    stubs.openImports = [
      {
        id: 3,
        job_id: "j1",
        queued_at: "2026-10-22T10:00:00Z",
        started_at: null,
        finished_at: null,
        finished: false,
        failed: false,
        cancelled: false,
        job_type: 20,
        job_type_str: "Import Uploads",
        started_by: { id: 1, username: "admin", first_name: "", last_name: "" },
        progress_current: 3,
        progress_target: 8,
        result: { stages: {} },
      },
    ];
    await openMenu();
    expect(document.querySelector('[data-testid="import-job-section"]')?.textContent).toContain("3 / 8 ready");
  });
});
