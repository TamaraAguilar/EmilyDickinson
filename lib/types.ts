export type Poem = { slug: string; title: string; author: string; lines: string[] };
export type Match = Pick<Poem, 'slug' | 'title'> & { firstLine: string };
export type Definition = { headword: string; part: string; meanings: string[]; audio: string | null };
export type Reading = { id: string; title: string; channel: string; thumbnail: string | null };
