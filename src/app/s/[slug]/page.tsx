import { notFound } from 'next/navigation';
import AsciiBoxStage from '@/components/AsciiBoxStage';
import { getConfiguredSecretSlug, isValidSecretSlug } from '@/lib/secretRoute';

export const dynamic = 'force-dynamic';

interface SecretPageProps {
  params: Promise<{ slug: string }>;
}

export default async function SecretSurprisePage({ params }: SecretPageProps) {
  const { slug } = await params;
  const expectedSlug = getConfiguredSecretSlug();

  if (!isValidSecretSlug(slug, expectedSlug)) {
    notFound();
  }

  return <AsciiBoxStage />;
}
