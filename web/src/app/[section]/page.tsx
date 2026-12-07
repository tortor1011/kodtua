import { notFound } from "next/navigation";
import { FeaturePlaceholder, getSection } from "../../features/route-placeholder/feature-placeholder";

export async function generateMetadata({
  params
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const feature = getSection(section);
  return feature ? { title: feature.title } : {};
}

export default async function FeaturePage({
  params
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!getSection(section)) notFound();
  return <FeaturePlaceholder section={section} />;
}
