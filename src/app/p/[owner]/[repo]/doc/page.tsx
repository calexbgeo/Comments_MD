import { DocView } from "@/components/DocView";

export default async function Page({ params, searchParams }: PageProps<"/p/[owner]/[repo]/doc">) {
  const { owner, repo } = await params;
  const { path, branch } = await searchParams;
  return (
    <DocView
      key={`${owner}/${repo}/${path}`}
      owner={owner}
      repo={repo}
      path={typeof path === "string" ? path : ""}
      branch={typeof branch === "string" ? branch : undefined}
    />
  );
}
