'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent, ReactNode } from 'react';
import type { Match } from '@/lib/types';
import { displayPoemText } from '@/lib/poem-typography';

export async function request<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) throw new Error(data?.error ?? 'The request could not be completed.');
  return data;
}

type Cue = 'click' | 'page';
const SoundContext = createContext<(kind: Cue) => void>(() => {});
export function useReadingSound() { return useContext(SoundContext); }

export default function Workspace({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [soundOn, setSoundOn] = useState(true);
  const pen = useRef<HTMLAudioElement>(null);
  const page = useRef<HTMLAudioElement>(null);

  function cue(kind: Cue) {
    if (!soundOn) return;
    const clip = kind === 'click' ? pen.current : page.current;
    if (!clip) return;
    clip.currentTime = 0;
    clip.volume = kind === 'click' ? .48 : .43;
    void clip.play().catch(() => {});
  }

  return <SoundContext.Provider value={cue}>
    <a className="skip" href="#main">Skip to content</a>
    <header className="masthead">
      <div className="shell mast-inner">
        <Link className="wordmark" href="/" onClick={() => { if (pathname !== '/') cue('page'); }}>Dickinson Journal</Link>
        <button className="sound-toggle" type="button" aria-pressed={soundOn} onClick={() => {
          if (soundOn) { pen.current?.pause(); page.current?.pause(); }
          setSoundOn(!soundOn);
        }}>
          Reading sounds <span aria-hidden="true">{soundOn ? 'On' : 'Off'}</span>
        </button>
      </div>
    </header>
    <main id="main" className="shell main" tabIndex={-1}>{children}</main>
    <audio ref={pen} src="/audio/pen-click.mp3" preload={soundOn ? 'auto' : 'none'} />
    <audio ref={page} src="/audio/page-turn.mp3" preload={soundOn ? 'auto' : 'none'} />
  </SoundContext.Provider>;
}

export function PoemSearch() {
  const [term, setTerm] = useState('');
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState(-1);
  const timer = useRef<number | undefined>(undefined);
  const active = useRef<AbortController | null>(null);
  const router = useRouter();
  const cue = useReadingSound();
  const visibleMatches = matches?.slice(0, showAll ? 60 : 5) ?? [];
  const listOpen = open && visibleMatches.length > 0;

  function cancelSearch() {
    window.clearTimeout(timer.current);
    active.current?.abort();
  }
  useEffect(() => cancelSearch, []);
  useEffect(() => {
    if (selected >= 0) document.getElementById('poem-option-' + selected)?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  async function find(query: string) {
    cancelSearch();
    const controller = new AbortController();
    active.current = controller;
    setMatches(null);
    setStatus('Searching…');
    try {
      const results = await request<Match[]>('/api/poems?q=' + encodeURIComponent(query), controller.signal);
      if (controller.signal.aborted) return;
      setMatches(results);
      setStatus(results.length ? '' : 'No poems found.');
    } catch (error) {
      if (!controller.signal.aborted) setStatus((error as Error).message);
    }
  }

  function edit(value: string) {
    cancelSearch();
    setTerm(value);
    setMatches(null);
    setSelected(-1);
    setShowAll(false);
    setStatus('');
    setOpen(!!value.trim());
    if (value.trim().length >= 2) timer.current = window.setTimeout(() => void find(value.trim()), 250);
  }

  function close() { setOpen(false); setSelected(-1); }
  function choose() { cue('page'); edit(''); }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (listOpen && selected >= 0 && visibleMatches[selected]) {
      router.push('/poems/' + visibleMatches[selected].slug);
      choose();
    } else if (term.trim()) {
      setOpen(true);
      setShowAll(true);
      if (!matches) void find(term.trim());
    }
  }
  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape' && open) { event.preventDefault(); close(); }
    if (!visibleMatches.length || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    setOpen(true);
    setSelected(index => event.key === 'ArrowDown'
      ? (index + 1) % visibleMatches.length
      : index <= 0 ? visibleMatches.length - 1 : index - 1);
  }

  return <section className="search-area" aria-label="Find a poem"
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}>
    <form role="search" className="search" onSubmit={submit}>
      <label className="visually-hidden" htmlFor="poem-query">Search poems by title, first line, or word</label>
      <input id="poem-query" type="search" role="combobox" aria-autocomplete="list" aria-expanded={listOpen}
        aria-controls="poem-suggestions" aria-activedescendant={listOpen && selected >= 0 ? 'poem-option-' + selected : undefined}
        autoComplete="off" placeholder="Title, first line, or word" value={term} maxLength={150}
        onKeyDown={navigate} onFocus={() => { if (term.trim()) setOpen(true); }}
        onChange={event => edit(event.target.value)} />
      <button className="primary">Find a poem</button>
    </form>
    <div className="visually-hidden" role="status">{open && (status || (listOpen ? `${visibleMatches.length} poems available. Use arrow keys to choose.` : ''))}</div>
    <div className="search-results" hidden={!listOpen && !(open && status)}>
      {open && status && <p className="search-status">{status}</p>}
      <ul id="poem-suggestions" role="listbox" aria-label="Poem suggestions" hidden={!listOpen}>
        {visibleMatches.map((match, index) => <li key={match.slug} role="presentation">
          <Link href={'/poems/' + match.slug} role="option" id={'poem-option-' + index}
            aria-selected={selected === index} onClick={choose}>
            <strong>{displayPoemText(match.title)}</strong>
            {match.firstLine.trim().toLowerCase() !== match.title.trim().toLowerCase() && <span>{displayPoemText(match.firstLine)}</span>}
          </Link>
        </li>)}
      </ul>
      {listOpen && !showAll && matches && matches.length > visibleMatches.length &&
        <button className="text-button all-matches" type="button" onClick={() => {
          setShowAll(true);
          document.getElementById('poem-query')?.focus();
        }}>Show all {matches.length}{matches.length === 60 ? '+' : ''} matches</button>}
    </div>
  </section>;
}
