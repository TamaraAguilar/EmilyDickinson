# Dickinson Journal

[Read Dickinson Journal live](https://dickinson-journal.vercel.app/)

A cozy, paper-textured reader for Emily Dickinson’s poetry. Find a poem, look up unfamiliar words without leaving the page, or listen to a reading alongside the text.

## Why I built this

I was just getting back into poetry when I read Greg Mattingly’s *Emily Dickinson as a Second Language: Demystifying the Poetry*. As someone who speaks English as a second language, I often wondered how a poem would sound read aloud, and I’d lose my place looking up unfamiliar words.

That experience inspired me to build Dickinson Journal. I wanted a place where I could listen to a reading and look up a word without leaving the poem. I hope it helps other readers who speak English as a second language find their way into poetry, too.

## Features

- **Live poem search** by title, first line, or words in the poem, with keyboard-selectable suggestions.
- **Paper-style reading view** with original line breaks and a shareable link for each poem.
- **Dictionary in the margin** with Merriam-Webster Learner’s Dictionary definitions and audio pronunciation. Tap a word to look it up.
- **Suggested YouTube readings** that play beside the poem on desktop and in a docked player on narrow screens.
- **Optional reading sounds** with a pen click on word selection and a page turn when opening a poem. Animations respect reduced-motion preferences.

## Screenshots

![Desktop reader with a Dickinson poem and dictionary definitions in the margin](docs/screenshots/desktop-reader.jpg)

![Poem search suggestions as you type](docs/screenshots/poem-search.jpg)

## Run locally

Use Node.js 20.9 or newer and npm.

```bash
git clone git@github.com:TamaraAguilar/EmilyDickinson.git
cd EmilyDickinson
npm ci
```

Copy `.env.example` to `.env.local` and fill in the API keys for the features you want to enable.

| Variable | Used for |
| --- | --- |
| `MERRIAM_WEBSTER_LEARNERS_KEY` | [Learner’s Dictionary API](https://dictionaryapi.com/) definitions and pronunciation |
| `YOUTUBE_DATA_API_KEY` | [YouTube Data API v3](https://developers.google.com/youtube/v3/getting-started) reading suggestions |

Poem search and reading work without either key. Keep API keys in your local environment file or in your host’s environment settings.

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Run `npm run build` to check the production build. The app uses Next.js, React, and TypeScript with server-side API routes and requires no database.

## Deployment

Vercel builds each push to `main` automatically. When the build is ready, it goes live at the same [production URL](https://dickinson-journal.vercel.app/). Check build status in [Vercel Deployments](https://vercel.com/tamaras-projects-3982fa36/dickinson-journal/deployments).

## Sources

- Poem text from [PoetryDB](https://poetrydb.org/).
- Definitions and pronunciation from [Merriam-Webster’s Learner’s Dictionary](https://dictionaryapi.com/).
- Suggested readings from [YouTube](https://www.youtube.com/).
- [Reading sound credits](public/audio/SOURCES.md).
