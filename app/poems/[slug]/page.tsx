import { notFound } from 'next/navigation';
import { cache } from 'react';
import { findPoem, firstLine } from '@/lib/sources';
import { displayPoemText } from '@/lib/poem-typography';
import { PoemPage, SourceUnavailable } from '@/components/reader';

const loadPoem = cache((slug: string) => findPoem(slug).catch(() => null));
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const poem = await loadPoem((await params).slug);
  return poem ? {
    title: displayPoemText(poem.title),
    description: displayPoemText(firstLine(poem)),
    alternates: { canonical: '/poems/' + poem.slug },
  } : {};
}

export default async function Page({ params }: Props) {
  const poem = await loadPoem((await params).slug);
  if (poem === null) return <SourceUnavailable />;
  if (!poem) notFound();
  return <PoemPage poem={poem} />;
}
