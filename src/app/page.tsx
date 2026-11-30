import { Home } from "@/components/Home";

export default async function Page({ searchParams }: PageProps<"/">) {
  const { error } = await searchParams;
  return <Home error={typeof error === "string" ? error : undefined} />;
}
