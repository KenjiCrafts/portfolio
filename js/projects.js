/*
ez editing portfolio

Simple fields:
- image: one image or looping video (.mp4, .webm, etc.)
- images: several images or videos
- video: one video
- videos: several videos
- inline links in text: 'Play here : <a href="https://...">Obby Shuffle</a>'

*/

export const portfolio = {
    siteTitle: 'Kenjicrafts Portfolio',
    metaDescription: 'Kenjicrafts Roblox Builder and Level Designer.',
    hero: {
        eyebrow: 'roblox builder and level designer',
        name: 'kenjicrafts',
        subtitle: 'Roblox Builder • World Builder',
        tagline: '',
        image: 'img/banner.mp4',
        primaryAction: null
    },
    about: {
        title: 'About Me',
        sideLabel: 'about me',
        image: 'img/profile.png',
        paragraphs: [
            "Hey! My name is Kenji. I joined Roblox in November 2017 and kept coming back because I loved seeing how worlds are built.",
            "I started building seriously in 2024 when I got my first laptop. Since then I've focused on decoration, level flow and making each scene feel clear at first glance.",
            'This portfolio keeps things simple: a few selected creations, a few progress snapshots, and space to keep growing with each new map.'
        ]
    },
    socials: [
        {
            label: 'Discord',
            href: 'https://discord.com/invite/your-discord-invite',
            icon: 'img/icons/icon_discord.png'
        }
    ],
    gamejams: [
        {
            name: 'Roblox Inspire 2026',
            image: 'img/inspire.png'
        },
        {
            name: 'RSC GameJam 2026',
            image: 'img/rscjam.png'
        }
    ],
    sections: [
        {
            id: 'experience',
            navLabel: 'My Building',
            kicker: '',
            title: 'Experience',
            description: ''
        },
        {
            id: 'creations',
            navLabel: 'creations',
            kicker: '',
            title: 'Built Spaces',
            description: ''
        }
    ],
    footerNote: ''
};

export const projects = [
    // project 1
    {
        id: 'obby-minigames-lobby',
        section: 'creations',
        title: 'Obby Minigames Lobby',
        role: 'Environment Build',
        year: '2024',
        description: 'A welcoming lobby scene focused on silhouette, readable paths and a playful first impression for players entering the game.',
        details: [
            'This kind of build is where I focus on first read: where players look first, where they walk first and which shapes help the space feel alive without becoming noisy.',
            'The goal is simple: one strong focal point, clean navigation and enough decoration to make the place memorable.'
        ],
        facts: [
            'Shop facade used as main anchor point.',
            'Large sign and framing props help guide the eye.',
            'Atmosphere comes from warm wood colors against strong green terrain.'
        ],
        tools: ['Roblox Studio', 'Set Dressing', 'Lighting'],
        images: ['img/hl3.png', 'img/hl3_B.png']
    },
    // project 2
    {
        id: 'scene-study-forest-board',
        section: 'creations',
        title: 'Scene Study: Forest Board',
        role: 'Decorating Practice',
        year: '2024',
        description: 'A smaller practice build used to explore framing, prop placement and contrast between simple geometry and rich texture.',
        details: [
            'I use small scene studies like this to test ideas quickly before putting them into a larger level.',
            'It helps me experiment with composition and understand what details actually matter on screen.'
        ],
        facts: [
            'Simple shapes keep the scene readable.',
            'Strong border frame gives the image a clear focal zone.',
            'Built to practice clean color separation.'
        ],
        tools: ['Composition', 'Color Blocking', 'Prop Work'],
        images: ['img/hobby.png'],
    },
    // project 3
    {
        id: 'builder-journey',
        section: 'experience',
        title: 'Obby Shuffle',
        role: 'GameDev Experience',
        year: '2026 - now',
        description: 'From passion projects to FrontPage.',
        details: [
            'I started by recreating simple scenes, then focused on decoration, and now I spend more time thinking about player movement and how spaces communicate direction.',
            'Each new build is a way to improve flow, detail balance and visual identity.'
        ],
        facts: [
            'In the month of May 2026, i got hired for a game named Obby Roulette (now called Obby Shuffle), that reached over 1 million visits in only a few months of its release.',
            'I heavily still value this project as one of my favorites ive been apart of as the development process was really enjoyable and during my creations release, i received an overwhelming amount of compliments from the community.',
            '<a href="https://www.roblox.com/games/111984607792299/Obby-Shuffle">Click here to play the game</a>'
        ],
        tools: ['Level Flow', 'Iteration', 'World Building'],
        image: ['img/obby.png', 'img/lobby.png', 'img/overall.png']
    },
        {
        id: 'builder-journey',
        section: 'experience',
        title: 'Mayor of Honor',
        role: 'GameDev Experience',
        year: '2026 - now',
        description: 'Made under 72H for the RDC 2026 inspire gamejam',
        details: [
            'I started by recreating simple scenes, then focused on decoration, and now I spend more time thinking about player movement and how spaces communicate direction.',
            'Each new build is a way to improve flow, detail balance and visual identity.'
        ],
        facts: [
            'Started building seriously after getting a first laptop.',
            'Main focus today: layout clarity and world atmosphere.',
            'Still learning through practice projects and iteration.'
        ],
        tools: ['Level Flow', 'Iteration', 'World Building'],
        image: ['img/tcfae.png', 'img/hobby.png', 'img/tcfae.png']
    }
];
