import { PigPhoto } from "@librephotos/api-client";
import { z } from "zod";
import { readStored, STORAGE_KEYS, writeStored } from "../../util/storage";

const RoamStateSchema = z.object({
  batch: z.array(PigPhoto),
  activeId: z.string().nullable(),
  videosOnly: z.boolean(),
  shown: z.array(z.string()),
});

export type StoredRoamState = z.infer<typeof RoamStateSchema>;

export function loadRoamState(): StoredRoamState | null {
  const saved = readStored(STORAGE_KEYS.roamState, RoamStateSchema.nullable(), null);
  if (!saved || saved.batch.length === 0) return null;
  return saved;
}

export function saveRoamState(state: StoredRoamState): void {
  if (state.batch.length === 0) {
    clearRoamState();
    return;
  }
  writeStored(STORAGE_KEYS.roamState, state);
}

export function clearRoamState(): void {
  writeStored(STORAGE_KEYS.roamState, null);
}
