'use client';

import { useEffect, useRef, useState } from 'react';
import type { Definition, Poem, Reading } from '@/lib/types';
import { displayPoemText } from '@/lib/poem-typography';
import { PoemSearch, request, useReadingSound } from './workspace';

type Load<T> = { loading: true } | { data: T } | { error: string };
const words = /([\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*)/gu;
const youtubeOrigin = 'https://www.youtube-nocookie.com';

export function SourceUnavailable() {
  return <><PoemSearch /><article className="paper unavailable"><h1>Poem unavailable</h1>
    <p>PoetryDB could not be reached.</p>
    <button className="primary" onClick={() => window.location.reload()}>Try again</button>
  </article></>;
}

export function PoemPage({ poem }: { poem: Poem }) {
  return <><PoemSearch /><Reader poem={poem} key={poem.slug} /></>;
}

function Reader({ poem }: { poem: Poem }) {
  const cue = useReadingSound();
  const [word, setWord] = useState('');
  const [markedWord, setMarkedWord] = useState('');
  const [definition, setDefinition] = useState<Load<Definition[]>>();
  const [video, setVideo] = useState<Reading | null>(null);
  const definitionRequest = useRef<AbortController | null>(null);
  const selectedWord = useRef<HTMLButtonElement>(null);
  const wordHeading = useRef<HTMLHeadingElement>(null);
  const player = useRef<HTMLIFrameElement>(null);
  const pronunciation = useRef<HTMLAudioElement | null>(null);
  const [pronunciationError, setPronunciationError] = useState(false);
  const entries = definition && 'data' in definition ? definition.data : [];
  const first = entries[0];
  const audio = first?.audio ?? entries.find(entry => entry.audio)?.audio;
  const meanings = entries.flatMap(entry => entry.meanings.map(meaning => ({ meaning, part: entry.part })));
  const moreMeanings = meanings.slice(3);

  function stopPronunciation() {
    const recording = pronunciation.current;
    pronunciation.current = null;
    recording?.pause();
  }

  useEffect(() => () => {
    definitionRequest.current?.abort();
    stopPronunciation();
  }, []);
  useEffect(() => { if (word) wordHeading.current?.focus(); }, [word]);

  async function selectWord(next: string) {
    definitionRequest.current?.abort();
    stopPronunciation();
    setPronunciationError(false);
    const controller = new AbortController();
    definitionRequest.current = controller;
    setWord(next);
    setDefinition({ loading: true });
    try {
      const data = await request<Definition[]>('/api/definitions/' + encodeURIComponent(next), controller.signal);
      if (!controller.signal.aborted) setDefinition({ data });
    } catch (error) {
      if (!controller.signal.aborted) setDefinition({ error: (error as Error).message });
    }
  }

  function closeWord() {
    definitionRequest.current?.abort();
    stopPronunciation();
    setWord('');
    selectedWord.current?.focus();
  }

  function playPronunciation() {
    if (!audio) return;
    player.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), youtubeOrigin,
    );
    stopPronunciation();
    setPronunciationError(false);
    const recording = new Audio(audio);
    pronunciation.current = recording;
    void recording.play().catch(() => {
      if (pronunciation.current === recording) setPronunciationError(true);
    });
  }

  return <div className={video ? 'reading-grid has-player' : 'reading-grid'}>
    <article className="paper poem-paper">
      <header className="page-heading">
        <h1>{displayPoemText(poem.title)}</h1>
        <p className="author">{poem.author}</p>
      </header>
      <div className="poem-text" aria-label="Poem text">
        {poem.lines.map((line, index) => <div className="verse" key={index}>{displayPoemText(line).split(words).map((part, offset) =>
          offset % 2 ? <button className="verse-word" key={offset}
            data-selected={word && markedWord === `${index}-${offset}` ? true : undefined}
            onClick={event => {
              selectedWord.current = event.currentTarget;
              setMarkedWord(`${index}-${offset}`);
              cue('click');
              void selectWord(part);
            }}>{part}</button> : part)}</div>)}
      </div>
      <p className="credit">Text from <a href="https://poetrydb.org">PoetryDB</a></p>
    </article>
    <aside className="margin" aria-label="Reading tools">
      <ReadingPanel slug={poem.slug} video={video} player={player}
        setVideo={next => { if (next) stopPronunciation(); setVideo(next); }} />
      <section className="tool-card word-card" aria-label="Word help">
        {!word ? <><h2>Word help</h2><p>Tap a word in the poem to look it up.</p></> : <>
          <div className="tool-heading">
            <h2 ref={wordHeading} tabIndex={-1}>{first?.headword ?? word}</h2>
            {audio && <button className="sound-button" onClick={playPronunciation} aria-label="Play pronunciation" title="Play pronunciation">
              Listen
            </button>}
            <button className="close" onClick={closeWord} aria-label="Close word help">×</button>
          </div>
          <div aria-live="polite">
            {definition && 'loading' in definition && <p>Looking up the word…</p>}
            {definition && 'error' in definition && <><p>{definition.error}</p><button className="text-button" onClick={() => selectWord(word)}>Retry lookup</button></>}
            {definition && 'data' in definition && (first ? <>
              <ol className="meaning-list">
                {meanings.slice(0, 3).map(({ meaning, part }, index) =>
                  <li key={index}>{part && part !== meanings[index - 1]?.part && <i>{part} · </i>}{meaning}</li>)}
              </ol>
              {!!moreMeanings.length && <details className="more-meanings" key={word}>
                <summary>More meanings</summary>
                <ul>{moreMeanings.map(({ meaning, part }, index) => <li key={index}>{part && <i>{part} · </i>}{meaning}</li>)}</ul>
              </details>}
              {pronunciationError && <p role="status">Pronunciation could not play. Try again.</p>}
              <a className="dictionary-credit" href="https://dictionaryapi.com/">
                <img width="50" height="50" src="https://dictionaryapi.com/images/info/branding-guidelines/MWLogo_LightBG_120x120_2x.png" alt="Merriam-Webster" />
                <span>Learner’s Dictionary</span>
              </a>
            </> : <p>No learner’s dictionary entry found.</p>)}
          </div>
        </>}
      </section>
    </aside>
  </div>;
}

function ReadingPanel({ slug, video, setVideo, player }: {
  slug: string; video: Reading | null; setVideo: (reading: Reading | null) => void;
  player: React.RefObject<HTMLIFrameElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Load<Reading[]>>();
  const active = useRef<AbortController | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [favorite, setFavorite] = useState('');
  useEffect(() => () => active.current?.abort(), []);

  async function load() {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setResults({ loading: true });
    try {
      const data = await request<Reading[]>(`/api/poems/${slug}/readings`, controller.signal);
      if (!controller.signal.aborted) setResults({ data });
    } catch (error) {
      if (!controller.signal.aborted) setResults({ error: (error as Error).message });
    }
  }

  function toggleResults() {
    setOpen(!open);
    if (!open && !results) void load();
  }

  return <section className="tool-card readings">
    <h2>Read aloud</h2>
    {video && <section className="side-player" aria-label="YouTube reading player">
      <div className="player-heading">
        <div><h3>{video.title}</h3><p>{video.channel} · YouTube</p></div>
        <button className="close" onClick={() => { setVideo(null); trigger.current?.focus(); }} aria-label="Close video">×</button>
      </div>
      <iframe key={video.id} ref={player}
        src={`${youtubeOrigin}/embed/${video.id}?playsinline=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
        title={'YouTube: ' + video.title} referrerPolicy="strict-origin-when-cross-origin"
        allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
    </section>}
    <button ref={trigger} className="outline" aria-expanded={open} onClick={toggleResults}>
      {open ? 'Hide suggestions' : video ? 'Choose another reading' : 'Suggested readings'}
    </button>
    {open && <div className="reading-results" aria-live="polite">
      {results && 'loading' in results && <p>Searching YouTube…</p>}
      {results && 'error' in results && <><p>{results.error}</p><button className="text-button" onClick={load}>Retry search</button></>}
      {results && 'data' in results && (results.data.length ? <ul>{results.data.map(item => <li key={item.id}>
        <button className="video-result" onClick={() => { setVideo(item); setOpen(false); trigger.current?.focus(); }}>
          {item.thumbnail && <img src={item.thumbnail} alt="" loading="lazy" />}
          <span><strong>{item.title}</strong><small>{item.channel}</small></span>
        </button>
        <button className="favorite" aria-label={favorite === item.id ? 'Remove favorite: ' + item.title : 'Mark favorite: ' + item.title}
          aria-pressed={favorite === item.id} onClick={() => setFavorite(favorite === item.id ? '' : item.id)}>
          <span aria-hidden="true">{favorite === item.id ? '★' : '☆'}</span>
        </button>
      </li>)}</ul> : <p>No embeddable readings found.</p>)}
    </div>}
  </section>;
}
