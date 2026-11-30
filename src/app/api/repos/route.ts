import { gh, handle, HttpError, requireToken } from "@/lib/github";

type GhRepo = {
  full_name: string;
  private: boolean;
  default_branch: string;
  description: string | null;
  pushed_at: string | null;
  archived: boolean;
  owner: { login: string; type: string };
  permissions?: { push?: boolean; admin?: boolean };
};

const MAX_PAGES = 10; // up to 1000 repos

/** Every repo the signed-in user can access: own, collaborator, organizations. */
export const GET = handle(async () => {
  const token = await requireToken();
  const all: GhRepo[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await gh(
      token,
      `/user/repos?per_page=100&page=${page}&sort=pushed&affiliation=owner,collaborator,organization_member`,
    );
    if (!res.ok) throw new HttpError(res.status, ((await res.json()) as { message?: string }).message ?? "GitHub error");
    const batch = (await res.json()) as GhRepo[];
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return Response.json({
    repos: all.map((r) => ({
      fullName: r.full_name,
      owner: r.owner.login,
      ownerType: r.owner.type,
      private: r.private,
      archived: r.archived,
      defaultBranch: r.default_branch,
      description: r.description,
      pushedAt: r.pushed_at,
      canPush: Boolean(r.permissions?.push),
    })),
  });
});
