import type { WorkerIntention } from "@librephotos/api-client";
import { z } from "zod";
import { readStored, STORAGE_KEYS, writeStored } from "./storage";

export type PerformanceTier = WorkerIntention;

const PerformanceTierSchema = z.enum(["gentle", "balanced", "fast"]);

const CHUNK_MB: Record<PerformanceTier, number> = {
  gentle: 2,
  balanced: 8,
  fast: 16,
};

const VAULT_CONCURRENCY: Record<PerformanceTier, number> = {
  gentle: 1,
  balanced: 3,
  fast: 4,
};

export function getStoredPerformanceTier(): PerformanceTier {
  return readStored(STORAGE_KEYS.performanceTier, PerformanceTierSchema, "balanced");
}

export function setStoredPerformanceTier(tier: PerformanceTier): void {
  writeStored(STORAGE_KEYS.performanceTier, tier);
}

export function uploadChunkBytesForTier(tier: PerformanceTier = getStoredPerformanceTier()): number {
  return CHUNK_MB[tier] * 1024 * 1024;
}

export function uploadChunkMbForTier(tier: PerformanceTier = getStoredPerformanceTier()): number {
  return CHUNK_MB[tier];
}

export function vaultUploadConcurrencyForTier(tier: PerformanceTier = getStoredPerformanceTier()): number {
  return VAULT_CONCURRENCY[tier];
}
