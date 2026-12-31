import { openingPoem } from '@/lib/sources';
import { PoemPage, SourceUnavailable } from '@/components/reader';

export default async function Home() {
  const poem = await openingPoem().catch(() => null);
  return poem ? <PoemPage poem={poem} /> : <SourceUnavailable />;
}
