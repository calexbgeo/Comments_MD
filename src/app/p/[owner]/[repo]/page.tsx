import { FilesView } from "@/components/FilesView";

export default async function Page({ params, searchParams }: PageProps<"/p/[owner]/[repo]">) {
  const { owner, repo } = await params;
  const { branch } = await searchParams;
  return <FilesView owner={owner} repo={repo} branch={typeof branch === "string" ? branch : undefined} />;
}
