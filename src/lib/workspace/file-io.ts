import { teacherResourceSchema, TeacherResource } from "../contracts/resource";
import { buildExportFilename } from "../export/filename";
import { createId } from "../utils/id";

export interface JsonResourceEnvelope {
  format: "teacher-ai-resource";
  schemaVersion: 1;
  exportedAt: string;
  resource: TeacherResource;
}

export interface JsonWorkspaceEnvelope {
  format: "teacher-ai-workspace";
  schemaVersion: 1;
  exportedAt: string;
  resourceCount: number;
  resources: TeacherResource[];
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportResourceAsJson(resource: TeacherResource): void {
  const envelope: JsonResourceEnvelope = {
    format: "teacher-ai-resource",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    resource,
  };
  const blob = new Blob([JSON.stringify(envelope, null, 2)], {
    type: "application/json",
  });
  downloadBlob(blob, buildExportFilename(resource, "json"));
}

export function exportWorkspaceAsJson(resources: TeacherResource[]): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const envelope: JsonWorkspaceEnvelope = {
    format: "teacher-ai-workspace",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    resourceCount: resources.length,
    resources,
  };
  const blob = new Blob([JSON.stringify(envelope, null, 2)], {
    type: "application/json",
  });
  downloadBlob(blob, `teacher-ai-session-backup-${stamp}.json`);
}

export function parseImportedJsonText(text: string): TeacherResource[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Selected file is not valid JSON.");
  }

  // Multi-resource workspace backup envelope
  if (
    parsed &&
    typeof parsed === "object" &&
    "format" in parsed &&
    (parsed as { format?: unknown }).format === "teacher-ai-workspace" &&
    "resources" in parsed &&
    Array.isArray((parsed as { resources?: unknown }).resources)
  ) {
    const items = (parsed as { resources: unknown[] }).resources;
    const now = new Date().toISOString();
    const out: TeacherResource[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const validated = teacherResourceSchema.safeParse(items[i]);
      if (!validated.success) {
        const firstIssue = validated.error.issues[0];
        throw new Error(
          `Invalid resource at index ${i} (${firstIssue?.path.join(".") || "root"}: ${firstIssue?.message || "schema mismatch"}).`,
        );
      }
      out.push({
        ...validated.data,
        id: validated.data.id || createId("imp"),
        updatedAt: now,
      });
    }
    return out;
  }

  const rawResource =
    parsed &&
    typeof parsed === "object" &&
    "format" in parsed &&
    (parsed as { format?: unknown }).format === "teacher-ai-resource" &&
    "resource" in parsed
      ? (parsed as { resource: unknown }).resource
      : parsed;

  const validated = teacherResourceSchema.safeParse(rawResource);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0];
    throw new Error(
      `Invalid resource JSON (${firstIssue?.path.join(".") || "root"}: ${firstIssue?.message || "schema mismatch"}).`,
    );
  }

  const now = new Date().toISOString();
  // Preserve sourcePaperId links intact across export/import roundtrips.
  return [
    {
      ...validated.data,
      id: validated.data.id || createId("imp"),
      updatedAt: now,
    },
  ];
}

export interface ReconciledImportResult {
  toAdd: TeacherResource[];
  remappedCount: number;
}

/**
 * Prevent silent overwrites when importing JSON backups into a session that already
 * contains resources with matching IDs. Remaps colliding IDs and updates sourcePaperId
 * references inside the same imported batch so linked QP → AK pairs stay connected.
 */
export function reconcileImportedResources(
  existing: TeacherResource[],
  imported: TeacherResource[],
): ReconciledImportResult {
  const existingIds = new Set(existing.map((r) => r.id));
  const usedIds = new Set(existingIds);
  const idMap = new Map<string, string>();
  let remappedCount = 0;

  // Pass 1: assign non-colliding IDs
  for (const res of imported) {
    if (usedIds.has(res.id)) {
      const prefix =
        res.type === "question_paper" ? "qp" : res.type === "answer_key" ? "ak" : "lp";
      let nextId = createId(prefix);
      while (usedIds.has(nextId)) {
        nextId = createId(prefix);
      }
      idMap.set(res.id, nextId);
      usedIds.add(nextId);
      remappedCount += 1;
    } else {
      usedIds.add(res.id);
    }
  }

  // Pass 2: clone with remapped IDs & preserved intra-batch sourcePaperId links
  const toAdd: TeacherResource[] = imported.map((res) => {
    const newId = idMap.get(res.id);
    if (res.type === "answer_key") {
      const remappedPaperId = idMap.get(res.sourcePaperId) ?? res.sourcePaperId;
      if (newId || remappedPaperId !== res.sourcePaperId) {
        return {
          ...res,
          id: newId ?? res.id,
          sourcePaperId: remappedPaperId,
          title: newId ? `${res.title} (Imported Copy)` : res.title,
        };
      }
      return res;
    }
    if (newId) {
      return {
        ...res,
        id: newId,
        title: `${res.title} (Imported Copy)`,
      };
    }
    return res;
  });

  return { toAdd, remappedCount };
}

export async function parseImportedResourceFile(file: File): Promise<TeacherResource> {
  const list = await parseImportedWorkspaceOrResourceFile(file);
  if (list.length === 0) {
    throw new Error("The backup file contained no resources.");
  }
  return list[0];
}

export async function parseImportedWorkspaceOrResourceFile(file: File): Promise<TeacherResource[]> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("File is larger than 5 MB. Please select a valid TEACHER AI JSON export.");
  }
  const text = await file.text();
  return parseImportedJsonText(text);
}
