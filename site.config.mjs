/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  SITE CONFIGURATION — the only file you need to edit to update the website.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *  After editing, regenerate the HTML pages:
 *
 *      node build.mjs
 *
 *  That rebuilds index.html, every game page, every devlog post, the devlog
 *  index, 404.html, sitemap.xml, robots.txt and site.webmanifest.
 *
 *  Images: put your artwork in assets/img/... (see README.md for the expected
 *  sizes) or drop an SVG/PNG into src/art/ and run `npm run images`.
 */

export default {
  /* ── Site ─────────────────────────────────────────────────────────────── */

  // Public URL of the site, no trailing slash. Used for canonical URLs,
  // Open Graph tags, structured data and the sitemap.
  siteUrl: 'https://squadsubscribe0-lab.github.io/Studio-site',
  lang: 'en',
  // 'dark' or 'light' — the starting theme before a visitor picks one.
  defaultTheme: 'dark',

  /* ── You ──────────────────────────────────────────────────────────────── */

  developer: {
    // Studio / developer name: shown in the logo, page titles, footer and structured data.
    name: 'Loopkind',
    // Two-letter mark used in the logo badge and favicon text.
    monogram: 'LK',
    role: 'Solo Indie Game Developer',
    tagline: 'Better games. Brighter days.',
    // Optional, e.g. 'Based in Europe · Working worldwide'. Leave '' to hide.
    location: '',
  },

  seo: {
    title: 'Casual, Hypercasual & Idle HTML5 Games',
    description:
      'Loopkind is a one-person indie game studio making fun, polished casual, hypercasual and idle games — mostly HTML5 games you can play instantly in your browser.',
    // 1200×630 image used when the site is shared on social media.
    ogImage: 'assets/img/og-image.jpg',
    // Your X/Twitter handle including @, or '' to omit.
    twitterHandle: '',
  },

  /* ── Contact ─────────────────────────────────────────────────────────── */

  contact: {
    // Recommended: a form backend such as Formspree (https://formspree.io).
    // Paste the form endpoint, e.g. 'https://formspree.io/f/abcdwxyz'.
    formEndpoint: '',
    // Fallback / public address. If no formEndpoint is set, the form opens the
    // visitor's email app pre-filled and addressed to this email.
    email: '',
  },

  // Only platforms with a URL are shown — leave the rest empty.
  socials: {
    youtube: '',
    instagram: '',
    linkedin: '',
    x: '',
    discord: '',
    googlePlay: '',
  },

  /* ── Stats ───────────────────────────────────────────────────────────── */
  // `value` is animated as a counter. Use `display` instead for text values.
  // Keep these honest — publishers check.
  stats: [
    { value: 12, label: 'Games Created' },
    { value: 3, label: 'Genres Explored' },
    { value: 100, suffix: '%', label: 'Self Developed' },
    { display: '∞', label: 'Still Learning' },
  ],

  /* ── Skills & technologies ───────────────────────────────────────────── */
  // `icon` must be a key from src/icons.mjs. Unknown keys fall back to a
  // monogram built from `short` (or the first two letters of the name), so a
  // new tool can be added with just a name.
  skills: [
    { name: 'HTML5', icon: 'html5', note: 'Web games' },
    { name: 'JavaScript', icon: 'javascript', note: 'Game logic' },
    { name: 'Unity', icon: 'unity', note: 'Engine' },
    { name: 'C#', icon: 'csharp', note: 'Gameplay code' },
    { name: 'Blender', icon: 'blender', note: '3D assets' },
    { name: 'Photoshop', icon: 'photoshop', note: '2D art & UI' },
    { name: 'Figma', icon: 'figma', note: 'UI / UX design' },
    // { name: 'Git', short: 'Gt', note: 'Version control' },
  ],

  /* ── Games ───────────────────────────────────────────────────────────── */
  // status: 'live' | 'development' | 'testing' | 'prototype' | 'soon'
  // image: path prefix under assets/img without extension. The build expects
  //        <image>-{640,960,1280}.{avif,webp} — `npm run images` creates them.
  games: [
    {
      slug: 'ink-brick-ronin',
      title: 'Ink Brick Ronin',
      tags: ['Action', 'Hack and Slash', 'Arcade'],
      status: 'development',
      featured: true,
      image: 'assets/img/games/ink-brick-ronin',
      imageAlt:
        'Ink Brick Ronin 2.0 key art: a blocky ronin in a red headband slashing a flaming katana through a crowd of brick ninjas beneath a red torii gate',
      // Gameplay trailer (MP4, no audio): plays on the featured card and the game page.
      video: 'assets/video/ink-brick-ronin-trailer.mp4',
      description:
        'Fast, flashy ink-wash combat: slice through waves of blocky enemies with anime-style heroes, combos and ink VFX.',
      about: [
        'Ink Brick Ronin is a fast action game set in an ink-wash Japan. Blocky, Roblox-style warriors fight wave after wave of enemies, and every hit splashes anime-coloured ink across the screen.',
        'It is built for quick, satisfying sessions in the browser: chain your combos, clear the wave, earn the KO and go again. The game is still being expanded with new heroes, enemies and polish.',
      ],
      features: [
        'Ink-wash art style with anime-coloured hit VFX',
        'Heroes with their own combos, effects and sounds',
        'Wave-based combat with a Japanese-style KO after every wave',
        'Runs instantly in the browser on desktop and mobile',
      ],
      platforms: ['Web'],
      engine: 'HTML5',
      links: { play: 'https://playgama.com/game/ink-brick-ronin?clid=p_8b659f61-5d9b-4d3d-a435-bfe6058c97ad', googlePlay: '' },
    },
    {
      slug: 'cat-war',
      title: 'Cat War',
      tags: ['Runner', 'Shooter', 'Merge'],
      status: 'development',
      // nowBuilding: shown in the homepage "Now building" spotlight and the About "Currently building" chip.
      nowBuilding: true,
      image: 'assets/img/games/cat-war',
      imageAlt: 'Cat War: the merge board, the cat squad running down a road shooting zombie cats, and the Heroes screen with Cat Girl',
      // Portrait gameplay video (MP4, no audio) shown on the game page.
      video: 'assets/video/cat-war-gameplay.mp4',
      videoPortrait: true,
      videoPoster: 'assets/img/games/cat-war-poster.webp',
      screens: [
        { src: 'assets/img/games/cat-war-shot-1.webp', alt: 'Merge board with levelled cat soldiers, Cat Girl on her pedestal and the Battle, Sort and Merge buttons' },
        { src: 'assets/img/games/cat-war-shot-2.webp', alt: 'Close-up of the merge board: a MAX-level soldier cat next to Level 1 and Level 2 cats' },
        { src: 'assets/img/games/cat-war-shot-3.webp', alt: 'The cat squad running down a seaside road, firing at a horde of zombie cats' },
        { src: 'assets/img/games/cat-war-shot-4.webp', alt: 'Boss fight against the Moss King, a zombie cat king, at the end of the road' },
        { src: 'assets/img/games/cat-war-shot-5.webp', alt: 'Level 1 cleared on World 1, Zombie Street, with three stars and coin rewards' },
        { src: 'assets/img/games/cat-war-shot-6.webp', alt: 'Heroes screen showing Cat Girl, an Epic hero with HP, ATK and DEF stats' },
        { src: 'assets/img/games/cat-war-shot-7.webp', alt: 'Heroes screen: Shadow, a ninja cat hero who throws shuriken, has just been unlocked' },
        { src: 'assets/img/games/cat-war-shot-8.webp', alt: 'Cat Base: an idle base where cats work stations like the Fish Pond and Medical Corner to earn income' },
      ],
      description:
        'Merge your cat soldiers, then lead the squad down the road, blast through hordes of zombie cats and take down the Moss King, then grow your Cat Base.',
      about: [
        'Cat War is a merge + runner shooter for mobile. Before each battle you build your army on a merge board: buy cats, merge two of the same level into a stronger one and fill your slots.',
        'Then hit Battle. Your squad runs down the road firing at everything in front of it, smashing upgrade gates for more power and cutting through waves of zombie cats before facing the Moss King, a zombie cat king, at the finish.',
        'Heroes lead the squad, such as Cat Girl and the ninja cat Shadow. Each hero has a rarity and their own HP, ATK and DEF, and can be levelled up between runs. Between battles, your Cat Base earns income: upgrade stations like the Fish Pond, Medical Corner and Cat Beds to earn more every minute. The game is in active development.',
      ],
      features: [
        'Merge board: combine cat soldiers into stronger units before every battle',
        'Runner-shooter battles against huge hordes of zombie cats, with the Moss King boss at the finish',
        'Heroes with rarities, stats and upgrades, including the Epic Cat Girl and the ninja cat Shadow',
        'Cat Base: an idle base with upgradable stations that earn income while you play',
        'Slot, Cat and Income upgrades to grow your army between runs',
      ],
      platforms: ['Mobile'],
      links: { play: '', googlePlay: '' },
    },
    {
      slug: 'tiny-dungeon-keeper',
      title: 'Tiny Dungeon Keeper',
      tags: ['Strategy', 'Tower Defense', 'Casual'],
      status: 'development',
      image: 'assets/img/games/tiny-dungeon-keeper',
      imageAlt:
        'Tiny Dungeon Keeper gameplay: a crowd of tiny heroes runs at spike balls and a fire cannon while the green monster laughs on top of his castle',
      description:
        'Be the villain: build a level full of traps and stop crowds of heroes from reaching your treasure — but they learn from every trap that gets them.',
      about: [
        'Tiny Dungeon Keeper flips the platformer around. You are the monster on the castle, and every wave a crowd of heroes tries to run, jump and dash their way to your gold.',
        'Spend your coins on spikes, springs, slime, swinging axes, mid-air spike balls, fire and ice cannons, log launchers and a very hungry crocodile. Then press Start Wave and watch.',
        'The twist: the heroes share a learning brain. Every hero that falls to a trap teaches the rest how to beat it — jump it, wait it out or sprint past — so you have to keep changing your plan.',
      ],
      features: [
        '17 traps, including mid-air traps and projectile cannons',
        'Heroes that learn from every trap using a real reinforcement-learning brain',
        '7 levels across a dungeon world and a sunny overworld',
        'Crowds of up to 200 heroes, heatmap, castle health and wave reports',
        'Built for web portals: CrazyGames, GameDistribution and Playgama builds',
      ],
      platforms: ['Web'],
      engine: 'HTML5',
      links: { play: 'https://squadsubscribe0-lab.github.io/Studio-site/play/tiny-dungeon-keeper/', googlePlay: '' },
    },
    {
      slug: 'arrow-clash',
      title: 'Arrow Clash',
      tags: ['Puzzle', 'Strategy', 'Casual'],
      status: 'live',
      image: 'assets/img/games/arrow-clash',
      imageAlt:
        'Arrow Clash: the app icon of a knight with a shield and three colourful arrows, next to two in-game screens of the castle lobby',
      description:
        'Free the arrows, build your army: solve an arrow-maze puzzle, then send the troops you earned into lane battles. Out now on Google Play.',
      about: [
        'Arrow Clash mixes two ideas that fit together well: a satisfying arrow-maze puzzle and a lane-defence army battler. Clear the arrows in the right order to build your army, then watch it march into battle.',
        'Arrow Clash is out now on Google Play for Android, published under Imagine World Studios. Download it free and start building your army.',
      ],
      features: [
        'Arrow-maze puzzle boards where the order of your taps matters',
        'Build an army from the puzzle, then fight on themed battle lanes',
        'A deck of heroes and troops to collect, with a team of three you choose',
        'Several battle environments, from grassy fields to snow and lava',
        'Built in Unity for Android',
      ],
      platforms: ['Android'],
      engine: 'Unity',
      links: { play: '', googlePlay: 'https://play.google.com/store/apps/details?id=com.ArrowClash.ArrowClash' },
    },
    {
      slug: 'idle-shape-shooter',
      title: 'Idle Shape Shooter',
      tags: ['Idle', 'Shooter', 'Casual'],
      status: 'live',
      image: 'assets/img/games/idle-shape-shooter',
      imageAlt:
        'Idle Shape Shooter key art: a glowing turret firing at waves of geometric shapes',
      description:
        'Blast through endless waves of geometric enemies, upgrade your firepower and watch the numbers climb — even while you’re away.',
      about: [
        'Idle Shape Shooter is a relaxing yet satisfying idle shooter. Shapes keep coming, your turret keeps firing, and every upgrade makes the next wave feel a little more explosive.',
        'It was designed around short, rewarding sessions: jump in for a minute, spend your earnings on upgrades, and come back later to a pile of progress.',
      ],
      features: [
        'Simple one-touch upgrades with clear, satisfying feedback',
        'Idle progression that keeps earning while you’re away',
        'Clean geometric art style that stays readable on any screen',
        'Runs instantly in the browser and is optimised for smooth play on mobile',
      ],
      platforms: ['Web', 'Android'],
      engine: 'HTML5',
      // Store / play links — leave '' to hide the button.
      links: { play: '', googlePlay: '' },
    },
    {
      slug: 'casual-project',
      title: 'Casual Project',
      tags: ['Casual', 'Puzzle'],
      status: 'development',
      image: 'assets/img/games/casual-project',
      imageAlt: 'Teaser art for an unannounced casual game',
      description:
        'A cosy, easy-to-learn casual game currently in development. More details soon.',
      about: [
        'An unannounced casual project, currently in development. The focus is a relaxing core loop that’s instantly readable and pleasant to come back to.',
        'Follow the devlog for progress updates as the project takes shape.',
      ],
      features: [],
      platforms: ['Android', 'Web'],
      engine: 'Unity',
      links: {},
    },
    {
      slug: 'hypercasual-project',
      title: 'Hypercasual Project',
      tags: ['Hypercasual', 'Arcade'],
      status: 'prototype',
      image: 'assets/img/games/hypercasual-project',
      imageAlt: 'Teaser art for an unannounced hypercasual game',
      description:
        'A one-tap hypercasual prototype built around a single, satisfying mechanic. Currently being tested and iterated.',
      about: [
        'A one-tap hypercasual prototype built around a single mechanic that should feel good within the first three seconds.',
        'It’s being iterated on through quick playtests — the idea only moves forward if the core loop is fun on its own.',
      ],
      features: [],
      platforms: ['Android', 'Web'],
      engine: 'Unity',
      links: {},
    },
  ],

  /* ── Web games carousel ──────────────────────────────────────────────── */
  // Portrait (9:16) video carousel of browser games.
  //  url:    where "Play now" goes (Poki, CrazyGames, itch.io, your own host…)
  //  video:  assets/video/<slug>.mp4 — put your raw capture in src/video/<slug>.mp4
  //          and run `npm run videos` to compress it and make a poster frame.
  // The entries below are PLACEHOLDERS: replace titles, text, links and clips.
  webGames: [
    {
      slug: 'idle-shape-shooter',
      title: 'Idle Shape Shooter',
      tags: ['Idle', 'Shooter'],
      description: 'Blast waves of geometric enemies and upgrade your turret — progress keeps climbing even while you’re away.',
      url: '',
      motif: 'shooter',
    },
    { slug: 'web-game-02', title: 'Web Game 02', tags: ['Hypercasual', 'Runner'], description: 'One-tap runner: time your jumps across floating platforms and chase a new best score.', url: '', motif: 'runner' },
    { slug: 'web-game-03', title: 'Web Game 03', tags: ['Casual', 'Stacking'], description: 'Stack sliding blocks as high as you can. Perfect drops keep the tower wide.', url: '', motif: 'stack' },
    { slug: 'web-game-04', title: 'Web Game 04', tags: ['Puzzle', 'Merge'], description: 'Slide and merge number tiles to reach the highest value on the board.', url: '', motif: 'tiles' },
    { slug: 'web-game-05', title: 'Web Game 05', tags: ['Arcade', 'Timing'], description: 'Jump between orbiting rings and dodge the shapes circling the planet.', url: '', motif: 'orbit' },
    { slug: 'web-game-06', title: 'Web Game 06', tags: ['Hypercasual', 'Reflex'], description: 'Tap to bounce through spinning rings — only pass through the matching colour.', url: '', motif: 'rings' },
    { slug: 'web-game-07', title: 'Web Game 07', tags: ['Idle', 'Arcade'], description: 'Short, satisfying rounds with upgrades that make every run a little stronger.', url: '', motif: 'shooter' },
    { slug: 'web-game-08', title: 'Web Game 08', tags: ['Casual', 'Runner'], description: 'A relaxed endless hopper with collectibles and gentle difficulty ramps.', url: '', motif: 'runner' },
    { slug: 'web-game-09', title: 'Web Game 09', tags: ['Hypercasual', 'Stack'], description: 'Precision stacking with combo streaks for perfect placements.', url: '', motif: 'stack' },
    { slug: 'web-game-10', title: 'Web Game 10', tags: ['Puzzle', 'Casual'], description: 'Bite-sized puzzle boards that are easy to start and hard to put down.', url: '', motif: 'tiles' },
    { slug: 'web-game-11', title: 'Web Game 11', tags: ['Arcade', 'Space'], description: 'Hop between orbits, collect stars and survive the asteroid belt.', url: '', motif: 'orbit' },
    { slug: 'web-game-12', title: 'Web Game 12', tags: ['Hypercasual', 'Colour'], description: 'Fast colour-matching reflex game built for quick sessions on any device.', url: '', motif: 'rings' },
  ],

  /* ── Devlog ──────────────────────────────────────────────────────────── */
  // Newest first is not required — posts are sorted by date automatically.
  // The home page shows the latest 3; every post gets its own page.
  // `body` is an array of blocks: a string is a paragraph, or use
  // { h: 'Heading' } and { list: ['item', 'item'] }.
  devlog: [
    {
      slug: 'arrow-clash-is-live-on-google-play',
      date: '2026-11-21',
      title: 'Arrow Clash Is Live on Google Play',
      thumbnail: 'assets/img/games/arrow-clash',
      excerpt:
        'My first Android game is out. Here’s how an arrow puzzle and an army battler turned into one game — and what it took to get through Google Play’s release process.',
      body: [
        'Arrow Clash is now live on Google Play. It is my first game released on a mobile store, and getting it there taught me more than any tutorial could.',
        { h: 'Two ideas, one loop' },
        'The game started as a mash-up. Arrow-maze puzzles are satisfying to solve, and lane battlers are satisfying to watch — so I joined them. Every arrow you free from the board becomes a soldier (a shield, a sword or an archer), and once the board is clear your army marches on the enemy castle.',
        'The puzzle is the hook you see in the first few seconds. The bosses, kingdoms and heroes are there to give players a reason to come back.',
        { h: 'Getting through Google Play' },
        {
          list: [
            'Ran a 14-day closed test with more than 12 testers, as Google Play now requires for new developer accounts',
            'Shipped several builds to the closed track while fixing feedback from testers',
            'Applied for and received production access, then published under Imagine World Studios',
            'Made short video ad creatives to test how the game performs with real players',
          ],
        },
        { h: 'What’s next' },
        'Now the real work starts: watching how players move through the first levels, tuning the difficulty and adding more battle environments. If you try it, I’d love to hear what you think.',
      ],
    },
    {
      slug: 'building-ink-brick-ronin',
      date: '2026-11-10',
      title: 'Building Ink Brick Ronin',
      thumbnail: 'assets/img/games/ink-brick-ronin',
      excerpt:
        'Ink-wash art, anime-coloured hit effects and blocky ronin: the ideas behind my fast action game for the browser.',
      body: [
        'Ink Brick Ronin is a fast action game where blocky, Roblox-style warriors fight wave after wave of enemies in an ink-wash version of Japan.',
        { h: 'Why ink and bricks?' },
        'Ink-wash action games look beautiful, but they all tend to look the same. Mixing that style with chunky, brick-built characters gave the game its own identity — serious brush strokes, but playful heroes.',
        { h: 'Making every hit feel good' },
        {
          list: [
            'Anime-coloured ink splashes on every hit instead of plain black strokes',
            'Heroes with their own combos, effects and sound effects',
            'More enemy types so every wave asks for something different',
            'A big Japanese-style KO screen after each wave, with calm Japanese background music',
          ],
        },
        { h: 'Built for players worldwide' },
        'The look stays Japanese, but every word on screen is in English so the game is easy to pick up anywhere. The game is live on Playgama and I’m still adding heroes, enemies and polish.',
      ],
    },
    {
      slug: 'tiny-dungeon-keeper-heroes-that-learn',
      date: '2026-10-30',
      title: 'Tiny Dungeon Keeper: Heroes That Learn',
      thumbnail: 'assets/img/games/tiny-dungeon-keeper',
      excerpt:
        'What happens when the heroes in a trap game remember what killed them? A look at the learning brain behind Tiny Dungeon Keeper.',
      body: [
        'In most platformers you are the hero. In Tiny Dungeon Keeper you are the monster on the castle, building a level full of traps to stop crowds of heroes from reaching your gold.',
        { h: 'The twist' },
        'The heroes share a learning brain. Every hero that falls to a trap teaches the rest of the crowd how to beat it — jump it, wait for it, or sprint past. A trap layout that works on the first wave will not work forever, so you keep changing your plan.',
        { h: 'What’s in the game so far' },
        {
          list: [
            '17 traps, including mid-air spike balls and fire and ice cannons',
            'Crowds of up to 200 heroes at once',
            '7 levels across a dungeon world and a sunny overworld',
            'A heatmap and wave reports so you can see where heroes fall',
          ],
        },
        'Getting 200 learning heroes to run smoothly in a browser took a lot of profiling. The game is still in development, and touch controls and cloud saves are already in.',
      ],
    },
    {
      slug: 'one-game-many-web-portals',
      date: '2026-10-15',
      title: 'One Game, Many Web Portals',
      thumbnail: 'assets/img/devlog/ui-polish',
      excerpt:
        'Shipping HTML5 games to CrazyGames, GameDistribution, Playgama, Yandex and more — and why every portal needs its own build.',
      body: [
        'One of the best things about HTML5 games is that they can run anywhere. The tricky part is that every web game portal wants things done a little differently.',
        { h: 'Every portal has its own rules' },
        {
          list: [
            'Each portal has its own SDK for ads, game start and pause events',
            'Some portals handle saves and language for you, others expect the game to do it',
            'Rules about external links, loading time and file size are different on each site',
            'Ads must pause the game and mute the sound, every time',
          ],
        },
        { h: 'How I handle it' },
        'I keep one source version of each game and generate a separate build per portal — CrazyGames, GameDistribution, Playgama, Yandex, Y8, Newgrounds, a self-hosted build for this website and more. Each build only includes the SDK that portal needs.',
        { h: 'Lessons so far' },
        'Test on real phones early, keep the first load small, and read each portal’s requirements before submitting — a rejected build costs more time than a careful checklist. Every game on this site is playable in the browser, so give one a try.',
      ],
    },
    {
      slug: 'ui-polish-and-small-fixes',
      date: '2026-09-18',
      title: 'UI Polish & Small Fixes',
      thumbnail: 'assets/img/devlog/ui-polish',
      excerpt:
        'A round of small but noticeable improvements: clearer buttons, smoother transitions and a handful of bug fixes.',
      body: [
        'This update was all about the small details that make a game feel finished. None of them are big on their own, but together they make the whole experience feel smoother.',
        { h: 'What changed' },
        {
          list: [
            'Cleaner upgrade buttons with clearer affordable / not-affordable states',
            'Softer screen transitions between menus',
            'Better number formatting for large values',
            'Fixed a few layout issues on unusual screen sizes',
          ],
        },
        'Polish is never really “done”, but each pass makes the game a little nicer to play. Thanks to everyone who sent feedback.',
      ],
    },
    {
      slug: 'improved-game-performance',
      date: '2026-08-21',
      title: 'Improved Game Performance',
      thumbnail: 'assets/img/devlog/performance',
      excerpt:
        'Profiling, pooling and fewer allocations — making busy waves run smoothly on lower-end phones and in the browser.',
      body: [
        'When a lot of shapes are on screen at once, every frame counts. This round of work focused on keeping gameplay smooth on lower-end devices and in web builds.',
        { h: 'What I worked on' },
        {
          list: [
            'Object pooling for projectiles, enemies and effects instead of instantiating them every time',
            'Reducing garbage-collection spikes by removing allocations from per-frame code',
            'Combining sprites into atlases to cut down on draw calls',
            'Profiling on real devices rather than relying only on the editor',
          ],
        },
        'The game now feels noticeably steadier during busy moments. Performance work is ongoing, and I’ll keep profiling as new content is added.',
      ],
    },
    {
      slug: 'new-game-idea-idle-shooter',
      date: '2026-06-30',
      title: 'New Game Idea – Idle Shooter',
      thumbnail: 'assets/img/devlog/new-idea',
      excerpt:
        'How a tiny prototype about shapes and a turret turned into the idea for Idle Shape Shooter.',
      body: [
        'Every project starts as a small experiment. This one began with a simple question: what if an idle game felt as punchy as an arcade shooter?',
        { h: 'The first prototype' },
        'The first version was just a turret in the middle of the screen and shapes drifting towards it. No menus, no art — only the core loop. It was already fun to watch the numbers grow, which was a good sign.',
        { h: 'Next steps' },
        {
          list: [
            'Define the upgrade paths and progression pacing',
            'Find a clean visual style that stays readable when the screen gets busy',
            'Get the prototype into players’ hands as early as possible',
          ],
        },
        'Keeping the scope small is the main goal: a simple idea, executed well.',
      ],
    },
  ],
};
