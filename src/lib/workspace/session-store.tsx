"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AiPublicStatus } from "../ai/types";
import { TeacherResource } from "../contracts/resource";
import { ResourceStatus } from "../contracts/common";
import {
  DEFAULT_TEACHER_SETTINGS,
  TeacherSettings,
} from "../contracts/settings";
import { QuestionPaperDocument } from "../contracts/question-paper";
import { AnswerKeyDocument } from "../contracts/answer-key";
import { LessonPlanDocument } from "../contracts/lesson-plan";
import { createId } from "../utils/id";

interface SessionWorkspaceContextValue {
  /** In-memory resources for the CURRENT browser session only (no database). */
  resources: TeacherResource[];
  settings: TeacherSettings;
  aiStatus: AiPublicStatus | null;
  aiStatusLoading: boolean;
  refreshAiStatus: () => Promise<void>;
  upsertResource: (resource: TeacherResource) => void;
  getResource: (id: string) => TeacherResource | undefined;
  getQuestionPaper: (id: string) => QuestionPaperDocument | undefined;
  getAnswerKey: (id: string) => AnswerKeyDocument | undefined;
  getLessonPlan: (id: string) => LessonPlanDocument | undefined;
  duplicateResource: (id: string) => TeacherResource | null;
  renameResource: (id: string, title: string) => void;
  setResourceStatus: (id: string, status: ResourceStatus) => void;
  deleteResource: (id: string) => void;
  updateSettings: (next: TeacherSettings) => void;
  clearSession: () => void;
}

const SessionWorkspaceContext = createContext<SessionWorkspaceContextValue | null>(null);

export function SessionWorkspaceProvider({ children }: { children: React.ReactNode }) {
  // Intentionally pure React in-memory state — NO database and NO silent localStorage persistence.
  const [resources, setResources] = useState<TeacherResource[]>([]);
  const [settings, setSettings] = useState<TeacherSettings>(DEFAULT_TEACHER_SETTINGS);
  const [aiStatus, setAiStatus] = useState<AiPublicStatus | null>(null);
  const [aiStatusLoading, setAiStatusLoading] = useState(true);

  const refreshAiStatus = useCallback(async () => {
    setAiStatusLoading(true);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { ai?: AiPublicStatus };
        setAiStatus(data.ai ?? null);
      }
    } catch {
      setAiStatus(null);
    } finally {
      setAiStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAiStatus();
  }, [refreshAiStatus]);

  // Warn before accidentally closing/refreshing tab when temporary session contains unsaved work.
  useEffect(() => {
    if (resources.length === 0) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [resources.length]);

  const upsertResource = useCallback((resource: TeacherResource) => {
    setResources((prev) => {
      const idx = prev.findIndex((r) => r.id === resource.id);
      if (idx === -1) return [resource, ...prev];
      const next = [...prev];
      next[idx] = resource;
      return next;
    });
  }, []);

  const getResource = useCallback(
    (id: string) => resources.find((r) => r.id === id),
    [resources],
  );

  const getQuestionPaper = useCallback(
    (id: string) => {
      const r = resources.find((item) => item.id === id && item.type === "question_paper");
      return r?.type === "question_paper" ? r : undefined;
    },
    [resources],
  );

  const getAnswerKey = useCallback(
    (id: string) => {
      const r = resources.find((item) => item.id === id && item.type === "answer_key");
      return r?.type === "answer_key" ? r : undefined;
    },
    [resources],
  );

  const getLessonPlan = useCallback(
    (id: string) => {
      const r = resources.find((item) => item.id === id && item.type === "lesson_plan");
      return r?.type === "lesson_plan" ? r : undefined;
    },
    [resources],
  );

  const duplicateResource = useCallback(
    (id: string): TeacherResource | null => {
      const existing = resources.find((r) => r.id === id);
      if (!existing) return null;
      const now = new Date().toISOString();
      const copyId = createId(
        existing.type === "question_paper"
          ? "qp"
          : existing.type === "answer_key"
            ? "ak"
            : "lp",
      );
      const copy: TeacherResource = {
        ...JSON.parse(JSON.stringify(existing)),
        id: copyId,
        title: `${existing.title} (Copy)`,
        status: "draft",
        createdAt: now,
        updatedAt: now,
      };
      setResources((prev) => [copy, ...prev]);
      return copy;
    },
    [resources],
  );

  const renameResource = useCallback((id: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setResources((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, title: trimmed, updatedAt: new Date().toISOString() } : r,
      ),
    );
  }, []);

  const setResourceStatus = useCallback((id: string, status: ResourceStatus) => {
    setResources((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status, updatedAt: new Date().toISOString() } : r,
      ),
    );
  }, []);

  const deleteResource = useCallback((id: string) => {
    setResources((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const updateSettings = useCallback((next: TeacherSettings) => {
    setSettings(next);
  }, []);

  const clearSession = useCallback(() => {
    setResources([]);
  }, []);

  const value = useMemo<SessionWorkspaceContextValue>(
    () => ({
      resources,
      settings,
      aiStatus,
      aiStatusLoading,
      refreshAiStatus,
      upsertResource,
      getResource,
      getQuestionPaper,
      getAnswerKey,
      getLessonPlan,
      duplicateResource,
      renameResource,
      setResourceStatus,
      deleteResource,
      updateSettings,
      clearSession,
    }),
    [
      resources,
      settings,
      aiStatus,
      aiStatusLoading,
      refreshAiStatus,
      upsertResource,
      getResource,
      getQuestionPaper,
      getAnswerKey,
      getLessonPlan,
      duplicateResource,
      renameResource,
      setResourceStatus,
      deleteResource,
      updateSettings,
      clearSession,
    ],
  );

  return (
    <SessionWorkspaceContext.Provider value={value}>
      {children}
    </SessionWorkspaceContext.Provider>
  );
}

export function useSessionWorkspace(): SessionWorkspaceContextValue {
  const ctx = useContext(SessionWorkspaceContext);
  if (!ctx) {
    throw new Error("useSessionWorkspace must be used inside SessionWorkspaceProvider.");
  }
  return ctx;
}
