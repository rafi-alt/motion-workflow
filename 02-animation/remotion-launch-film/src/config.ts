// Single source for timing, copy and numbers. A revision is a one-line edit here.

export const FPS = 60;
export const W = 1080;
export const H = 1920;

// Placeholder brand. Swap these two lines to re-brand the whole film.
export const BRAND = {
  name: "Acme",
  url: "example.com",
};

// [start, end) in frames @60fps, timed to a 43.13 s voiceover
export const SCENES = {
  basics: [0, 174],
  between: [174, 306],
  missed: [306, 480],
  night: [480, 636],
  meet: [636, 918],
  reception: [918, 1368],
  chat: [1368, 1791],
  updates: [1791, 1950],
  escalation: [1950, 2166],
  outro: [2166, 2610],
} as const;

export const TOTAL = SCENES.outro[1];

// Files in public/. Not shipped with the repo: add your own, or leave null to render silent.
export const AUDIO: { vo: string | null; music: string | null; musicVolume: number } = {
  vo: null, // e.g. "vo.wav"
  music: null, // e.g. "music.mp3"
  musicVolume: 0.14,
};

export const COPY = {
  basics: {
    lines: ["You’ve got a phone.", "An inbox.", "A calendar.", "An invoice app."],
    apps: [
      { label: "Phone", sub: "Calls & voicemail", icon: "phone" },
      { label: "Inbox", sub: "Email", icon: "mail" },
      { label: "Calendar", sub: "Jobs & visits", icon: "calendar" },
      { label: "Invoice App", sub: "Billing", icon: "receipt" },
    ],
  },
  between: {
    headline: ["But the work still", "falls between them."],
    job: { eyebrow: "On Site", title: "Service Call", label: "Current Job", value: 189, status: "Busy on job" },
    activity: [
      { label: "Incoming call", icon: "phone" },
      { label: "New SMS", icon: "message" },
      { label: "Website chat", icon: "globe" },
      { label: "Estimate request", icon: "file" },
      { label: "Customer email", icon: "mail" },
      { label: "Follow-up reminder", icon: "bell" },
    ],
  },
  missed: {
    headline: ["Missed jobs by day."],
    lead: { eyebrow: "New Lead", title: "Project Estimate", valueLabel: "Potential Value", lostLabel: "Potential Job Lost", value: 4200 },
    breakdown: [
      { label: "Missed call", icon: "phoneMissed" },
      { label: "Unread text", icon: "message" },
      { label: "Follow-up overdue", icon: "clock" },
    ],
    bubble: "No answer. I’ll call someone else.",
  },
  night: {
    headline: ["Admin by night."],
    sub: "The office is still waiting.",
    time: ["9", "47", "PM"],
    tasks: [
      { label: "Invoices to send", icon: "receipt" },
      { label: "Follow-ups to write", icon: "send" },
      { label: "Tomorrow’s schedule to fix", icon: "calendar" },
      { label: "Estimate still waiting", icon: "file" },
      { label: "Customer messages unread", icon: "mail" },
    ],
    ghost: [
      { label: "Family Dinner", time: "6:30 PM" },
      { label: "Bedtime", time: "8:00 PM" },
    ],
  },
  meet: {
    headline: [`Meet ${BRAND.name}`],
    sub: "The AI Office Manager for Home Services",
  },
  reception: {
    headline: ["Receptionist answers calls", "and qualifies leads"],
    from: "Incoming call",
    to: `${BRAND.name} Receptionist`,
    transcript: [
      { who: "Caller", text: "Hi, I’m looking to get an estimate for a project." },
      { who: "Receptionist", text: "Absolutely. Are you looking for repair, replacement, or maintenance today?" },
      { who: "Caller", text: "A repair inspection." },
      { who: "Receptionist", text: "Got it. I’ll grab a few details and check the next available appointment." },
    ],
    lead: [
      { label: "Name", value: "Sarah M.", icon: "user" },
      { label: "Request", value: "Repair Estimate", icon: "file" },
      { label: "Source", value: "Phone Call", icon: "phone" },
      { label: "Status", value: "New Lead", icon: "check" },
    ],
  },
  chat: {
    headlineA: ["Chat Agent books", "from your website"],
    headlineB: ["Qualified. Quoted. Scheduled."],
    from: "Website chat",
    to: "Chat Agent",
    customer: "Do you service my area?",
    agent: "Yes. Want to book the next available window?",
    cta: "Book next available window",
    ctaDone: "Booked",
    agents: [
      { label: "Lead Intake", icon: "userPlus" },
      { label: "Quoting", icon: "file" },
      { label: "Scheduling", icon: "calendar" },
    ],
    steps: ["Lead Captured", "Qualified", "Quoted", "Scheduled"],
  },
  updates: {
    headline: ["SMS and email", "sent automatically"],
    sms: "Thanks, Sarah. You’re booked for tomorrow between 10 and 12.",
    email: "Your estimate is ready to review.",
    reminder: "Reminder Sent",
  },
  escalation: {
    headline: ["Escalates what needs you"],
    message: "Nobody has arrived yet. What’s going on?",
    agent: "Escalation Agent",
    alertTitle: "Escalation Needed",
    alertBody: "Customer upset about arrival time",
    action: "Call customer now",
  },
  outro: {
    headline: ["A full AI staff for", "your service business"],
    agents: [
      { label: "AI Receptionist", icon: "bellDesk" },
      { label: "Chat Agent", icon: "chat" },
      { label: "Lead Intake", icon: "userPlus" },
      { label: "Quoting", icon: "file" },
      { label: "Scheduling", icon: "calendar" },
      { label: "Dispatch Planner", icon: "pin" },
      { label: "Payment Follow-Up", icon: "card" },
      { label: "Reputation", icon: "star" },
      { label: "Winback", icon: "heart" },
      { label: "Performance Analyst", icon: "chart" },
      { label: "Escalation Agent", icon: "alert" },
    ],
    tagline: [`${BRAND.name} runs the office`, "while you do the work."],
    sub: "The AI Office Manager for Home Services",
    url: BRAND.url,
  },
};
