import { lookup, sourceResponse } from '@/lib/sources';

export async function GET(_: Request, { params }: { params: Promise<{ word: string }> }) {
  const { word } = await params;
  return sourceResponse('definitions', () => lookup(word));
}
