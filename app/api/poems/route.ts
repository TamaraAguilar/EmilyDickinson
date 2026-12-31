import { searchPoems, sourceResponse } from '@/lib/sources';

export function GET(request: Request) {
  const query = new URL(request.url).searchParams.get('q') ?? '';
  return sourceResponse('poems', () => searchPoems(query));
}
