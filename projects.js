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
    problem: 'Planning a house means turning a loose brief into rooms that fit together and pass building codes, and mistakes usually surface late, when they are costly to fix.',
    user: 'The Phase 1 pilot is a family in Mumbai building a two-storey house on a 30 by 40 ft plot, or fitting out a 1,500 sq ft 3BHK flat.',
    whyAI: 'The brief is the only messy part, so it is the only part an LLM touches. It turns the family’s own words into a list of constraints, and every field it keeps has to quote those words. It never outputs dimensions or geometry: plot size and facing are read by rules, a CP-SAT solver lays out the rooms, and five rule checks (area, law, structure, services, ergonomics) judge the result against IS 456, NBC 2016 and Mumbai’s building rules.',
    built: 'One House Twin record drives every view: floor plan, 3D structure, services, paint, decor and bill of quantities. A FastAPI backend runs 14 calculation services and the checks, and a Next.js and Three.js front end switches views on the same house.',
    measured: 'The brief reader matches hand-checked labels on all 183 real Indian client briefs in its test set. On 500 synthetic briefs, 97.6% of layouts pass every check first time, but only 69.2% are feasible, and floors and parking match the request just 65% and 49% of the time; that is where the work is. A realism score trained on two public datasets of real plans tells real from shuffled 99.3% of the time, and generated plans score 0.31 to 0.44 against 0.57 for real homes. The pilot gate is 90% first-pass and an architect rating of 4 out of 5 on 50 designs.',
    tradeoffs: 'Rules over a model wherever a wrong number is unsafe, at the cost of flexibility. Emails and phone numbers are stripped before a brief reaches the model, and traces record timing and tokens but not the family’s words unless switched on. Without a model key the app falls back to a keyword reader instead of failing. The synthetic briefs gave fast coverage but are not real demand, so their results are marked unverified.',
    next: 'Run the 50-design architect review the pilot gate needs. Then train a ranker on which of two layouts architects prefer, and ship it only if it agrees with them more than 70% of the time.',
  },
  overtone: {
    role: 'Solo: product, design and build',
    ai: 'No model; machine translation for lyrics',
    metric: null,
    status: 'Released on GitHub, MIT licence',
    problem: null,
    user: null,
    whyAI: 'There is no model in Overtone, on purpose. The only AI-adjacent step is machine translation of lyrics to English, plus Roman-letter transliteration for Hindi songs.',
    built: 'A borderless overlay that scrolls lyrics line by line, with word-by-word highlighting where timing exists. It tries four lyric sources in your chosen order, falls back to manual search or a pasted lyrics file, and lets you nudge the sync and save an offset per song.',
    measured: null,
    tradeoffs: 'Neutralinojs with small C# helpers instead of Electron keeps the app under 2 MB, where Electron apps weigh 150 to 300 MB. The cost is Windows only.',
    next: null,
  },
  ledger: {
    role: 'Solo: product, design and build',
    ai: 'gpt-oss-120b on Groq, answering only from the family’s own rows',
    metric: null,
    status: 'In private use by my family',
    problem: 'A family’s money in India spans spending, loans (including education loans still in moratorium), budgets, goals and net worth, counted on an April-to-March year.',
    user: 'My own family. Sign-in is invite-only, by phone number and PIN.',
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
    problem: null,
    user: null,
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
    problem: null,
    user: null,
    whyAI: 'The outfit suggestions are rules, not a model: a 60-30-10 colour split and a match against your season palette. Background removal, auto-tagging and virtual try-on are designed as screens, but return sample results for now.',
    built: 'A React Native app built with Expo: a closet, an outfit calendar, a styling engine based on colour theory, and on-device storage that encrypts personal data and photo paths.',
    measured: null,
    tradeoffs: null,
    next: null,
  },
};

// The case study layout every tower uses, with the prompt shown while a section is empty.
export const SECTIONS = [
  ['problem', 'The problem', 'Who had the problem, and what it cost them.'],
  ['user', 'Who it is for', 'The one user you designed for, and how you learned what they needed.'],
  ['whyAI', 'Why AI, and what I left out', 'Where AI helps here, and what you kept rule-based on purpose.'],
  ['built', 'What I built', 'The product, the model or API behind it, and how the pieces fit.'],
  ['measured', 'How I measured it', 'Your eval set and pass rate, plus one product number such as time saved or adoption.'],
  ['tradeoffs', 'Trade-offs I made', 'The calls you made on cost, speed, accuracy and privacy.'],
  ['next', 'What I would do next', 'Your next bet, and how you would test it.'],
];

// What the lift passes on the way up, one entry a floor (at most 18 words each). The roof shows
// the case study's status, the link and the full write-up. Towers without floors open the page instead.
export const FLOORS = {
  nestora: [
    { title: 'The problem', text: 'Loose briefs must become rooms that fit and pass building codes. Mistakes surface late and get costly.', art: 'misfit' },
    { title: 'Who it is for', text: 'A Mumbai family building two storeys on a 30 by 40 ft plot, or fitting out a flat.', art: 'family' },
    { title: 'The idea', text: 'One house, one record. Floor plan, structure, services, paint and quantities all come from the same place.', art: 'layers' },
    { title: 'Where AI helps, and where it doesn’t', text: 'AI only reads the family’s words. It never sets a dimension; a solver and five rule checks do.', art: 'reader' },
    { title: 'What I built', text: 'Fourteen calculation services and the checks run behind one 3D house you can switch between views.', art: 'bench' },
    { title: 'How I checked it', text: '97.6% of layouts passed every check first time, on 500 synthetic briefs. Only 69.2% were feasible.', art: 'stack' },
  ],
};
