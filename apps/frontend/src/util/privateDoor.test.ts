import { afterEach, describe, expect, it } from "vitest";
import {
  isExternalLink,
  isPrivateDoor,
  libraryPort,
  libraryUrl,
  privateAlbumPort,
  privateAlbumUrl,
} from "./privateDoor";

function setMeta(name: string, content: string): void {
  const element = document.createElement("meta");
  element.setAttribute("name", name);
  element.setAttribute("content", content);
  document.head.appendChild(element);
}

afterEach(() => {
  document.head.querySelectorAll("meta[name^='lumarcade-']").forEach(element => element.remove());
});

describe("private door", () => {
  it("is closed without the meta tags of either door", () => {
    expect(isPrivateDoor()).toBe(false);
    expect(privateAlbumPort()).toBeNull();
    expect(privateAlbumUrl()).toBeNull();
    expect(libraryPort()).toBeNull();
    expect(libraryUrl()).toBeNull();
  });

  it("recognises the private door's own page", () => {
    setMeta("lumarcade-private-door", "1");
    expect(isPrivateDoor()).toBe(true);
    expect(privateAlbumPort()).toBeNull();
  });

  it("reads the private album's port on the library page", () => {
    setMeta("lumarcade-private-port", "8001");
    expect(isPrivateDoor()).toBe(false);
    expect(privateAlbumPort()).toBe(8001);
    expect(privateAlbumUrl()).toBe(`${window.location.protocol}//${window.location.hostname}:8001/`);
  });

  it("reads the library's port on the private album's page", () => {
    setMeta("lumarcade-private-door", "1");
    setMeta("lumarcade-library-port", "8000");
    expect(libraryPort()).toBe(8000);
    expect(libraryUrl()).toBe(`${window.location.protocol}//${window.location.hostname}:8000/`);
  });

  it("ignores a port that is not a port", () => {
    setMeta("lumarcade-private-port", "later");
    expect(privateAlbumPort()).toBeNull();
  });

  it("tells a full URL from an app path", () => {
    expect(isExternalLink("http://192.168.1.5:8001/")).toBe(true);
    expect(isExternalLink("https://example.test/")).toBe(true);
    expect(isExternalLink("/album")).toBe(false);
  });
});
