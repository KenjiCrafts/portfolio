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
            'Hey! My name is Kenji. I joined Roblox in November 2017 and kept coming back because I loved seeing how worlds are built.',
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
            title: 'Passion Projects',
            description: ''
        }
    ],
    footerNote: ''
};

export const projects = [
    {
        id: 'project',
        section: 'experience',
        title: '',
        year: '2026',
        description: '',
        facts: [],
        images: []
    },
    {
        id: 'obby-minigames-lobby',
        section: 'creations',
        title: 'Plantopia',
        role: 'Detailed',
        year: '2026',
        description: 'A myth game focalized on surrealism.',
        details: [
            'This kind of build is where I focus on first read: where players look first, where they walk first and which shapes help the space feel alive without becoming noisy.',
            'The goal is simple: one strong focal point, clean navigation and enough decoration to make the place memorable.'
        ],
        facts: [
            'Contributor for this myth project.',
            'The game focalizes itself on lighting based builds and eerieness, which i think i personally nailed.',
            ''
        ],
        tools: ['Roblox Studio', 'Set Dressing', 'Lighting'],
        images: ['img/hl3.png', 'img/hl3_B.png']
    },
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
        image: ['img/obby.png', 'img/lobby.png', 'img/overall.png', 'img/banner.mp4']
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
            'Mayor of Honor is a game me and @Chaelpix made as a submission for the inspire 2026 gamejam.',
            'This game is where i mostly learnt about terrain generation and lighting.',
            'Id consider this one of my proudest finished works.'
        ],
        tools: ['Level Flow', 'Iteration', 'World Building'],
        image: ['img/moh1.png', 'img/moh2.png', 'img/mayorofhonor.mp4']
    }
];
