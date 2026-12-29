// The projects shown as buildings: one tower per shipped project.
// "vercel" lists the Vercel projects behind it; a second one (an API server) becomes a smaller annex.
// Build facts were read from Vercel on 15 Dec 2026; case study facts from your GitHub repos on 16 Dec 2026.
export const PROJECTS = [
  { id: 'nestora', name: 'Nestora', line: 'Turns a house brief into a layout that passes code checks',
    about: 'Nestora reads a family\u2019s brief for their house, solves a room layout that fits it, and checks it against Indian building codes before anyone builds. An LLM reads the brief; rules and a solver do everything else.',
    tags: ['LLM brief reader', 'Layout solver', 'Code checks'], bx: -6.5, bz: 0, h: 46, col: '#d99a3c', kind: 'spire',
    vercel: ['frontend'], framework: 'Next.js and FastAPI', deployed: '11 Dec 2026', live: 'https://nestora-studio.vercel.app' },
  { id: 'ledger', name: 'Ledger', line: 'A family money app with an AI that answers from your own numbers',
    about: 'Ledger keeps a family\u2019s spending, loans, budgets, goals and net worth in one place, in rupees and on an April-to-March year. Its Ask AI tab answers questions from the family\u2019s own rows only.',
    tags: ['Ask AI', 'Personal finance', 'Private'], bx: 19.5, bz: 8, h: 31, col: '#3f8f7c', kind: 'slab',
    vercel: ['ledger', 'ledger-server'], framework: 'Next.js and API server', deployed: '16 Nov 2026', live: null },
  { id: 'oneread', name: 'OneRead', line: 'A news reader that sums up each story in three bullets',
    about: 'OneRead pulls your RSS feeds every 15 minutes and gives each story a three-bullet summary from a small, fast model.',
    tags: ['AI summaries', 'RSS', 'Vite'], bx: -19.5, bz: 24, h: 27, col: '#b0679a', kind: 'tower',
    vercel: ['oneread'], framework: 'Vite and Supabase', deployed: '18 Aug 2026', live: 'https://oneread-mauve.vercel.app' },
  { id: 'overtone', name: 'Overtone', line: 'Synced Spotify lyrics in a tiny Windows overlay',
    about: 'Overtone floats synced lyrics for whatever is playing on Spotify in a glassy window, with English translation and Roman-letter Hindi. The whole app is under 2 MB.',
    tags: ['Windows app', 'Under 2 MB', 'Open source'], bx: -19.5, bz: 56, h: 34, col: '#c4643a', kind: 'deco',
    vercel: [], ship: { where: 'GitHub releases, MIT licence', framework: 'Neutralinojs and C#' },
    live: 'https://github.com/bnbidipta/spotify-lyrics-overlay' },
  { id: 'myoutfits', name: 'MyOutfits', line: 'A wardrobe app that suggests outfits by colour and season',
    about: 'MyOutfits keeps your closet on your phone and suggests outfits using colour rules and your season palette. Its AI screens, like virtual try-on, are mock-ups for now.',
    tags: ['React Native', 'Colour rules', 'Encrypted storage'], bx: 19.5, bz: -32, h: 29, col: '#5f8fd0', kind: 'deco',
    vercel: ['myoutfits'], framework: 'Expo (React Native)', deployed: '13 Jun 2026', live: 'https://myoutfits.vercel.app' },
  { id: 'next-build', name: 'Next build', line: 'A lot kept open for what you ship next',
    about: 'This building is still going up. When the next project ships, it gets a tower of its own here.',
    tags: ['Coming soon'], bx: 6.5, bz: 64, h: 17, col: '#a89f86', kind: 'site', placeholder: true, vercel: [] },
];

// Who this is for: AI product manager roles. Empty fields show as "to add" in the preview,
// and are hidden once the site goes live with draft: false.
export const ABOUT = {
  draft: false,
  name: 'Bidipta Nandan',
  role: 'AI product manager',
  headline: 'I find the work AI can take off people’s plates, ship it, and measure whether it helped.',
  cv: '',        // link to your CV (PDF)
  linkedin: 'https://www.linkedin.com/in/bidipta-nandan/',
  github: 'https://github.com/bnbidipta',
  email: 'bnbidipta@gmail.com',
};

// Each tower is an AI case study. null means "still to write".
// Only facts read from the deploys are filled in; everything else waits for your words.
export const CASES = {
  nestora: {
    role: 'Solo: product, design and build',
    ai: 'gpt-oss-120b on Groq reads the brief; a CP-SAT solver and rule checks do the rest',
    metric: '97.6% of layouts pass all five code checks first time (500 synthetic briefs)',
    status: 'Live, Phase 1 Mumbai pilot',
    brief: 'A family in Mumbai needed their loose house brief turned into rooms that fit together and pass building codes, so mistakes show up before they are costly to fix. They are building two storeys on a 30 by 40 ft plot, or fitting out a 1,500 sq ft 3BHK flat.',
    part: 'I did this alone: product decisions, design and build. I decided what AI may touch, wrote the checks every layout must pass, and set the gate the pilot has to clear.',
    decision: 'I kept AI away from every number. A model is good at reading a family’s own words and cannot promise that a wall is the right size, so it only reads the brief. A solver lays out the rooms and five rule checks judge them. It is less flexible, but a wrong number in a house is unsafe.',
    outcome: 'It is live as a Phase 1 pilot in Mumbai. On 500 synthetic briefs, 97.6% of layouts passed all five checks first time. Only 69.2% were feasible, so that is where the work is now.',
    whyAI: 'The brief is the only messy part, so it is the only part an LLM touches. It turns the family’s own words into a list of constraints, and every field it keeps has to quote those words. It never outputs dimensions or geometry: plot size and facing are read by rules, a CP-SAT solver lays out the rooms, and five rule checks (area, law, structure, services, ergonomics) judge the result against IS 456, NBC 2016 and Mumbai’s building rules.',
    built: 'One House Twin record drives every view: floor plan, 3D structure, services, paint, decor and bill of quantities. A FastAPI backend runs 14 calculation services and the checks, and a Next.js and Three.js front end switches views on the same house.',
    measured: 'The brief reader matches hand-checked labels on all 183 real Indian client briefs in its test set. On 500 synthetic briefs, 97.6% of layouts pass every check first time, but only 69.2% are feasible, and floors and parking match the request just 65% and 49% of the time; that is where the work is. A realism score trained on two public datasets of real plans tells real from shuffled 99.3% of the time, and generated plans score 0.31 to 0.44 against 0.57 for real homes. The pilot gate is 90% first-pass and an architect rating of 4 out of 5 on 50 designs.',
    tradeoffs: 'Emails and phone numbers are stripped before a brief reaches the model, and traces record timing and tokens but not the family’s words unless switched on. Without a model key the app falls back to a keyword reader instead of failing. The synthetic briefs gave fast coverage but are not real demand, so their results are marked unverified.',
    next: 'Run the 50-design architect review the pilot gate needs. Then train a ranker on which of two layouts architects prefer, and ship it only if it agrees with them more than 70% of the time.',
  },
  overtone: {
    role: 'Solo: product, design and build',
    ai: 'No model; machine translation for lyrics',
    metric: null,
    status: 'Released on GitHub, MIT licence',
    brief: 'Overtone had to show the words of whatever is playing on Spotify without taking over the screen, including English translations and Roman-letter Hindi.',
    part: 'I did this alone: product, design and build.',
    decision: 'I built it on Neutralinojs with small C# helpers instead of Electron. A tiny overlay should be a tiny download: this one is under 2 MB, where Electron apps weigh 150 to 300 MB. The cost is that it runs on Windows only.',
    outcome: 'It is released on GitHub under the MIT licence, so anyone can download it, read the code or change it.',
    whyAI: 'There is no model in Overtone, on purpose. The only AI-adjacent step is machine translation of lyrics to English, plus Roman-letter transliteration for Hindi songs.',
    built: 'A borderless overlay that scrolls lyrics line by line, with word-by-word highlighting where timing exists. It tries four lyric sources in your chosen order, falls back to manual search or a pasted lyrics file, and lets you nudge the sync and save an offset per song.',
    measured: null,
    tradeoffs: null,
    next: null,
  },
  ledger: {
    role: 'Solo: product, design and build',
    ai: 'gpt-oss-120b on Groq, answering only from the family’s own rows',
    metric: null,
    status: 'In private use by my family',
    brief: 'My family needed spending, loans, budgets, goals and net worth in one place, in rupees and on an April-to-March year. That includes education loans still in moratorium.',
    part: 'I did this alone: product, design and build. The users are my own family.',
    decision: 'Ask AI may only use the family’s own rows, and code works out every total. In a money app, a confident wrong number is worse than no answer, so the model has to say what is missing instead of guessing.',
    outcome: 'My family uses it privately. Sign-in is invite-only, by phone number and PIN, so there is no public link to try.',
    whyAI: 'Ask AI answers questions about your money. The server builds its context from your own rows only, and the model is told to use only those numbers, never to present a planned figure as an actual one, and to say what is missing instead of guessing. The totals themselves are worked out in code, not by the model.',
    built: 'A web app on Next.js with a Hono and tRPC API, Supabase Postgres and Better Auth, with tabs for spending, loans, net worth, budgets, goals and Ask AI.',
    measured: null,
    tradeoffs: 'Privacy before reach: row-level security on every table, rate limits, no search indexing, and the model key never reaches the browser. That keeps it a family tool rather than a public product.',
    next: null,
  },
  oneread: {
    role: 'Solo: product, design and build',
    ai: 'Llama 3.1 8B on Groq writes three-bullet summaries',
    metric: null,
    status: 'Live',
    brief: 'OneRead had to make a full set of news feeds quick to get through, while keeping each summary true to its story.',
    part: 'I did this alone: product, design and build.',
    decision: 'I gave AI one narrow job: exactly three bullets a story, each under 18 words, with no new facts. A job that small suits a small, fast model, which keeps it quick and cheap.',
    outcome: 'It is live, and picks up new stories every 15 minutes. Each reader’s AI key is still saved in the browser; moving it to the server comes before wider use.',
    whyAI: 'Summaries are the one AI job: exactly three bullets of under 18 words each, with an instruction to add no new facts. Fetching feeds is a scheduled job with no AI in it.',
    built: 'A Vite web app on Supabase. A server function polls your RSS feeds every 15 minutes, and a small, fast model summarises each story.',
    measured: null,
    tradeoffs: 'A small model keeps summaries quick and cheap. Each reader brings their own Groq key, saved in the browser, so there is no server bill for AI, but any script on the page could read that key. Moving it to the server is the fix before wider use.',
    next: null,
  },
  myoutfits: {
    role: 'Solo: product, design and build',
    ai: 'None yet; tagging and try-on are mock-ups',
    metric: null,
    status: 'Prototype',
    brief: 'MyOutfits had to suggest outfits from the clothes you already own, by colour and season, and keep your closet on your phone.',
    part: 'I did this alone: product, design and build.',
    decision: 'I started with colour rules instead of a model: a 60-30-10 colour split and a match against your season palette. With rules, every suggestion has a reason you can read.',
    outcome: 'It is a working prototype you can open on the web. Background removal, auto-tagging and virtual try-on are designed as screens, but return sample results for now.',
    whyAI: 'The outfit suggestions are rules, not a model: a 60-30-10 colour split and a match against your season palette. Background removal, auto-tagging and virtual try-on are designed as screens, but return sample results for now.',
    built: 'A React Native app built with Expo: a closet, an outfit calendar, a styling engine based on colour theory, and on-device storage that encrypts personal data and photo paths.',
    measured: null,
    tradeoffs: null,
    next: null,
  },
};

// The case study layout every tower uses, with the prompt shown while a section is empty.
export const SECTIONS = [
  ['brief', 'The brief', 'Who it was for, what they needed, and what had to be solved.'],
  ['part', 'What I did', 'What you did yourself, and who else worked on it.'],
  ['decision', 'The key decision', 'One choice you made, and how it answered the brief.'],
  ['outcome', 'What happened', 'What launched, where it is used, and what changed.'],
  ['whyAI', 'Where AI helps, and where it doesn’t', 'Where AI helps here, and what you kept rule-based on purpose.'],
  ['built', 'How it fits together', 'The product, the model or API behind it, and how the pieces fit.'],
  ['measured', 'How I measured it', 'Your eval set and pass rate, plus one product number such as time saved or adoption.'],
  ['tradeoffs', 'Trade-offs I made', 'The calls you made on cost, speed, accuracy and privacy.'],
  ['next', 'What I would do next', 'Your next bet, and how you would test it.'],
];

// What the lift passes on the way up, one entry a floor (at most 18 words each). The roof shows
// the case study's status, the link and the full write-up. Towers without floors open the page instead.
export const FLOORS = {
  nestora: [
    { title: 'The brief', text: 'A Mumbai family needed a loose house brief turned into rooms that fit and pass building codes.', art: 'misfit' },
    { title: 'Who it is for', text: 'They are building two storeys on a 30 by 40 ft plot, or fitting out a flat.', art: 'family' },
    { title: 'What I did', text: 'All of it: product, design and build. One house record feeds every view, from plan to paint.', art: 'layers' },
    { title: 'The key decision', text: 'A wrong number in a house is unsafe. AI only reads words; a solver and rules set sizes.', art: 'reader' },
    { title: 'How it works', text: 'Fourteen calculation services and five checks run behind one 3D house you can view from every side.', art: 'bench' },
    { title: 'What happened', text: '97.6% of layouts passed every check first time, on 500 synthetic briefs. Only 69.2% were feasible.', art: 'stack' },
  ],
};
