"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

export type RepoInfo = { fullName: string; defaultBranch: string; canPush: boolean; url: string };

/** Repo metadata; branch = explicit one or the repo's default branch. */
export function useRepo(owner: string, repo: string, branch?: string) {
  const [info, setInfo] = useState<RepoInfo | null>(null);
  const [error, setError] = useState<string>();
  useEffect(() => {
    api<RepoInfo>(`/api/repo?owner=${owner}&repo=${repo}`).then(setInfo, (e: Error) => setError(e.message));
  }, [owner, repo]);
  return { info, error, branch: branch || info?.defaultBranch };
}
