import { createHash } from 'node:crypto';
import { decode } from 'he';
import type { Definition, Match, Poem, Reading } from './types';

export class SourceError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

const day = 86400;
const normalize = (text: string) => text.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();

export async function catalog(): Promise<Poem[]> {
  const response = await fetch('https://poetrydb.org/author/Emily%20Dickinson', {
    next: { revalidate: day }, signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new SourceError('PoetryDB is unavailable. Try again in a moment.', 502);
  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new SourceError('PoetryDB did not return a poem list.', 502);
  const poems = new Map<string, Poem>();
  for (const { title, author, lines } of data) {
    if (author !== 'Emily Dickinson' || typeof title !== 'string' || !Array.isArray(lines) ||
        !lines.length || !lines.every(line => typeof line === 'string')) continue;
    const prefix = normalize(title).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
    const identity = createHash('sha256').update(JSON.stringify([title, lines])).digest('hex').slice(0, 10);
    const slug = `${prefix || 'poem'}-${identity}`;
    poems.set(slug, { slug, title, author, lines });
  }
  if (!poems.size) throw new SourceError('PoetryDB did not return any Dickinson poems.', 502);
  return [...poems.values()];
}

export function firstLine(poem: Poem) { return poem.lines.find(line => line.trim()) ?? poem.title; }
export async function findPoem(slug: string) { return (await catalog()).find(poem => poem.slug === slug); }
export async function openingPoem() {
  const poems = await catalog();
  return poems.find(poem => /hope.*feathers/i.test(poem.title)) ?? poems[0];
}

export async function searchPoems(query: string): Promise<Match[]> {
  const term = normalize(query);
  if (!term || term.length > 150) throw new SourceError('Enter up to 150 characters to find a poem.', 400);
  return (await catalog()).flatMap(poem => {
    const title = normalize(poem.title);
    const opening = normalize(firstLine(poem));
    const rank = title === term ? 0 : opening === term ? 1 : title.includes(term) ? 2 :
      opening.includes(term) ? 3 : poem.lines.some(line => normalize(line).includes(term)) ? 4 : -1;
    return rank < 0 ? [] : [{ rank, slug: poem.slug, title: poem.title, firstLine: firstLine(poem) }];
  }).sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title)).slice(0, 60)
    .map(({slug, title, firstLine}) => ({slug, title, firstLine}));
}

type LearnerEntry = {
  meta?: { id?: string };
  fl?: string;
  shortdef?: string[];
  hwi?: { prs?: { sound?: { audio?: string } }[] };
};

export async function lookup(word: string): Promise<Definition[]> {
  const term = normalize(word);
  if (!/^[\p{L}][\p{L}\p{M}'-]{0,63}$/u.test(term)) throw new SourceError('Enter a single word.', 400);
  const key = process.env.MERRIAM_WEBSTER_LEARNERS_KEY;
  if (!key || key === 'replace_me') throw new SourceError('The dictionary key has not been set.', 503);
  const url = new URL('https://www.dictionaryapi.com/api/v3/references/learners/json/' + encodeURIComponent(term));
  url.searchParams.set('key', key);
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (response.status === 429) throw new SourceError('The dictionary request limit was reached.', 429);
  if (!response.ok) throw new SourceError('The dictionary is temporarily unavailable.', 502);
  const entries: (LearnerEntry | string)[] = await response.json();
  if (!Array.isArray(entries)) throw new SourceError('The dictionary returned an unexpected response.', 502);
  return entries.flatMap(entry => {
    if (typeof entry !== 'object' || !entry?.shortdef?.length) return [];
    const id = entry.hwi?.prs?.find(pron => pron.sound?.audio)?.sound?.audio;
    const folder = id?.startsWith('bix') ? 'bix' : id?.startsWith('gg') ? 'gg' :
      id && /^[a-z]/i.test(id) ? id[0] : 'number';
    const audio = id && /^[a-z0-9_-]+$/i.test(id)
      ? `https://media.merriam-webster.com/audio/prons/en/us/mp3/${folder}/${id}.mp3` : null;
    return [{ headword: entry.meta?.id?.split(':')[0] || term, part: entry.fl ?? '', meanings: entry.shortdef, audio }];
  }).slice(0, 4);
}

type Video = { id?: { videoId?: string }; snippet?: {
  title?: string; channelTitle?: string; thumbnails?: { medium?: { url?: string } };
} };

export async function suggestedReadings(slug: string): Promise<Reading[]> {
  const key = process.env.YOUTUBE_DATA_API_KEY;
  if (!key || key === 'replace_me') throw new SourceError('The YouTube API key has not been set.', 503);
  const poem = await findPoem(slug);
  if (!poem) throw new SourceError('This poem could not be found.', 404);
  const url = new URL('https://youtube.googleapis.com/youtube/v3/search');
  url.search = new URLSearchParams({
    part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '3',
    q: `${firstLine(poem)} Emily Dickinson poetry reading`,
  }).toString();
  const response = await fetch(url, {
    headers: { 'X-Goog-Api-Key': key }, next: { revalidate: hour }, signal: AbortSignal.timeout(8500),
  });
  const result = await response.json();
  const reasons: string[] = result.error?.errors?.map((error: { reason: string }) => error.reason) ?? [];
  if (response.status === 429 || reasons.some(reason => /quota|limit/i.test(reason)))
    throw new SourceError('YouTube’s search limit has been reached. Try again later.', 429);
  if (!response.ok || !Array.isArray(result.items)) throw new SourceError('YouTube search is temporarily unavailable.', 502);
  return (result.items as Video[]).flatMap(({ id, snippet }) => {
    const videoId = id?.videoId;
    if (!videoId || !/^[\w-]{11}$/.test(videoId) || !snippet?.title || !snippet.channelTitle) return [];
    const thumbnail = snippet.thumbnails?.medium?.url;
    return [{ id: videoId, title: decode(snippet.title), channel: decode(snippet.channelTitle),
      thumbnail: thumbnail?.startsWith('https://i.ytimg.com/') ? thumbnail : null }];
  });
}
const hour = 3600;

export async function sourceResponse<T>(route: string, action: () => Promise<T>) {
  const started = Date.now();
  try {
    return Response.json(await action(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const status = error instanceof SourceError ? error.status : 502;
    if (status >= 500) console.warn({ route, status, durationMs: Date.now() - started });
    return Response.json({ error: error instanceof SourceError ? error.message :
      'The source could not be reached. Try again in a moment.' }, { status });
  }
}
