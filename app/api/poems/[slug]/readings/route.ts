import { sourceResponse, suggestedReadings } from '@/lib/sources';

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return sourceResponse('readings', () => suggestedReadings(slug));
}
