/** All page copy lives here, in Hassan's voice. */

export const headline = ["I build what", "doesn’t exist yet."] as const;

export const subtitle =
  "Creative technologist exploring artificial intelligence, immersive 3D experiences, software engineering, and the future of digital innovation.";

export const about = {
  lead: "I’m an independent technology creator. I like experimenting, solving technical problems, and turning ambitious ideas into working products.",
  areas: [
    { name: "AI development and intelligent assistants", text: "Assistants that hold a conversation, remember context, and answer out loud." },
    { name: "Software and web development", text: "From the Python behind the screen to the interface in front of it." },
    { name: "3D graphics and browser-based games", text: "Worlds that open in a tab. Nothing to install." },
    { name: "Product innovation", text: "Finding the version of an idea that people would actually use." },
    { name: "Experimental technology", text: "Picking up new tools early, mostly to find out where they break." },
  ],
};

/** Order matches the material library in three/rooms/samples.ts. */
export const tools = [
  { name: "Python", material: "Basalt", text: "The bedrock. It runs the F.R.I.D.A.Y backend." },
  { name: "JavaScript", material: "Cast concrete", text: "Poured into everything I make that runs in a browser." },
  { name: "HTML & CSS", material: "Plaster", text: "The surface people actually touch." },
  { name: "Three.js", material: "Marble", text: "Where scenes, light, and cameras get carved." },
  { name: "WebGL", material: "Mirror steel", text: "The layer underneath. Shaders, straight to the graphics card." },
  { name: "Flask", material: "Glass", text: "A thin, clear layer between Python and the web." },
  { name: "Supabase", material: "Split slate", text: "Layers of data, accounts, and live updates." },
  { name: "OpenRouter", material: "Fluted aluminium", text: "One channel in, many AI models out." },
  { name: "ChromaDB", material: "Obsidian", text: "Vector memory, for assistants that need to recall things." },
  { name: "GitHub", material: "Oak, end grain", text: "Every change leaves a ring." },
  { name: "Vercel", material: "Brushed steel", text: "The finish. Where a project meets the public." },
  { name: "Spline", material: "Carved relief", text: "3D shapes drawn by hand, straight in the browser." },
] as const;

/** Oldest message first. Shown on the slabs in the NOVA room. */
export const thread = [
  "Hello?",
  "You’re early. Nobody’s here yet.",
  "Where do old messages go?",
  "Further down the room. Keep walking.",
  "So I can see the whole conversation?",
  "All the way back to hello.",
  "Your turn.",
];

export const projects = {
  friday: {
    name: "F.R.I.D.A.Y",
    kind: "AI assistant",
    status: "In development",
    text: "A personal AI assistant you can talk to. It holds a conversation, experiments with long-term memory, listens and speaks, and runs on a Python backend.",
    hint: "Sweep across the spheres. They remember where you’ve been, then slowly forget.",
  },
  nova: {
    name: "LetsChat — NOVA",
    kind: "3D messaging platform",
    status: "In development",
    text: "An ambitious messaging platform where conversations take up space. NOVA explores modern communication, authentication, and real-time delivery.",
    hint: "Write something. It lands at the front of the room and everything older steps back.",
  },
  drive: {
    name: "Open-World Driving Game",
    kind: "Browser game",
    status: "Prototype",
    text: "A driving game that opens in a browser tab. It explores realistic vehicles, procedural terrain and roads, vegetation, traffic, and advanced rendering.",
    hint: "Move left and right to steer. Press and hold to accelerate.",
  },
  court: {
    name: "Immersive 3D Portfolio",
    kind: "Interactive experience",
    status: "Live. You’re inside it.",
    text: "A digital experience that combines architecture, 3D objects, cinematic storytelling, and animation that responds to whoever is visiting.",
    hint: "Move your pointer. You’re holding the sun.",
  },
  arena: {
    name: "Roblox Game Concepts",
    kind: "Game design",
    status: "Concept",
    text: "Original gameplay ideas, worked out as worlds: how you progress, what you can do, how you fight, and where it all happens.",
    hint: "",
  },
} as const;

export const concepts = [
  { name: "Progression", text: "One path, always climbing. You can see where you’re going from the first step." },
  { name: "Abilities", text: "Powers that move the ground itself, so using one changes the map for everyone." },
  { name: "Combat", text: "An arena with four gates and no corners to hide in." },
  { name: "World", text: "An island small enough to learn and tall enough to get lost on." },
];

export const stages = [
  { name: "Early experiments", text: "Loose pieces. A script, a shader, one moving cube. Nothing fits together yet, and that’s fine." },
  { name: "Failed prototypes", text: "The first version that looks right usually snaps the moment someone uses it. I keep the pieces." },
  { name: "Technical challenges", text: "Frame rate, memory, state, sync. This is where an idea gets clamped down until it holds." },
  { name: "Improvements and iterations", text: "Cut, compare, smooth, repeat. Every slice comes out a little cleaner than the last." },
  { name: "Final results", text: "One solid piece. You can’t see the breaks any more, but they’re the reason it holds." },
];

export const services = [
  { name: "AI-powered application development", text: "Assistants, chat, and tools built on language models, with memory and voice where they help." },
  { name: "Interactive web experiences", text: "Sites that respond to the person using them: scroll, pointer, time." },
  { name: "3D browser experiences", text: "Game worlds, product views, and walkable spaces that open from a link." },
  { name: "Software prototypes", text: "A working version of an idea, small enough to test and real enough to judge." },
  { name: "API integrations", text: "Connecting the services you already use to the thing you’re building." },
  { name: "Creative technical experiments", text: "For ideas that don’t have a category yet. If you’re not sure where yours fits, start here." },
];

export const inquiries = [
  { name: "Project inquiry", text: "You have a product or feature in mind and need someone to build it.", action: "Start an inquiry", opener: "I have a project in mind: " },
  { name: "Custom development", text: "You need something that off-the-shelf tools can’t do.", action: "Describe the build", opener: "I need something custom built: " },
  { name: "Collaboration", text: "You’re making something ambitious and want another builder on it.", action: "Propose a collaboration", opener: "I’d like to work on something together: " },
];

export const contacts = {
  email: "itxhassan2012@gmail.com",
  emailHref: "mailto:itxhassan2012@gmail.com",
  instagram: "h4554n.fx",
  instagramHref: "https://www.instagram.com/h4554n.fx/",
  whatsapp: "+92 336 8915606",
  whatsappHref: "https://wa.me/923368915606",
} as const;
