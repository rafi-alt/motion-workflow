# Claude Code ↔ Telegram bridge

Talk to Claude Code on this PC from Telegram, and get replies from linked PC chats on your phone.
Runs in the background from Windows sign-in. Python standard library only, nothing to install.

## Set up (about 3 minutes)

1. In Telegram, open **@BotFather** and get your bot's token (`/newbot`, or `/token` for an existing bot).
2. Double-click **setup.bat**. Paste the token (it stays hidden), then send the 6-digit code it shows to your bot.
3. In any Claude Code chat on this PC, type **`/claudebot-start`** (or `/claudebot-start Kite deck` to name it).

Your bot says "Your PC is online" whenever the bridge starts.

## In a Claude Code chat on the PC

| Type | What happens |
|---|---|
| `/claudebot-start` | Links this chat: what happens in it shows on Telegram, and your phone messages go into it. |
| `/claudebot-start Kite deck` | Links it (or renames it) as "Kite deck". |
| `/claudebot-end` | Unlinks it. |

Chats you never link send nothing.

## In Telegram

| Send | What happens |
|---|---|
| any message | Goes to the chat pinned at the top. |
| a message while Claude works | Joins the same task; Claude reads it next. Tap **⚡ Send now** to interrupt. |
| `/now your message` | Interrupts Claude and sends the message right away. |
| a reply to a bot message | Goes to the chat that message came from. |
| a tap on a button under a reply | Sends that answer. |
| a photo or file | Saved to `telegram-uploads` in the chat's folder and handed to Claude. |
| `/chats` | Lists your chats as buttons. Tap one to switch. |
| `/use 2` | Switches to chat 2. |
| `/new D:\path\to\folder` | Starts a chat that lives only in Telegram, in that folder. |
| `/end` (or `/claudebot-end`) | Unlinks the current chat. |
| `/unlink 2` | Removes chat 2 from the list. |
| `/status` | Shows what's running. |
| `/stop` | Stops Claude and clears the queue. |
| `/auto on` · `/auto off` | Never ask before anything · ask when the safety check flags something. |
| `/house-taste check this` | Any of Claude's own commands or skills: runs it in the current chat. |
| `/skills` · `/skills design` | Lists Claude's commands and skills by group; tap one to run it. A word finds matching ones. |
| `/tools` | The services Claude connects to (and which need signing in), and its tools. |

Type `/` to see the menu: the bridge's commands first, then Claude's, the ones you use most first (Telegram
shows up to 100; `/skills` lists all). Telegram names can't have `-` or `:`, so `/design-review` shows as
`/design_review` and `superpowers:brainstorming` as `/brainstorming`; both spellings work. The menu updates
when the bridge starts.

Claude Code's own commands, such as `/compact` or `/model`, work when the bridge runs the chat (the app is
closed, or the chat started with `/new`). For a chat open in the app, type them in the app. Skills work everywhere.

**What it looks like.**
- Every bot message starts with its chat: `💬 Kite deck`. The pinned message says where your messages go.
- While Claude works, one card shows its task list, the same as in the app (`✅` done, `▶️` now in bold,
  `◻️` next), and a `Now:` line with the current step. Without a task list it shows the last 3 steps.
  The card disappears when the answer arrives.
- A short answer shows whole. A long one shows its 2–3 line summary (or first paragraph) and folds the rest
  behind a tap. Steps left undone are listed, and the app's next-step question comes with its answers as
  buttons.
- Only answers, approvals and errors buzz your phone. Progress, notes and switches arrive silently.
- Claude stays open for 5 minutes after answering, so a follow-up continues the same task instantly.

**Approvals.** Tasks from Telegram run in Claude Code's auto mode, the same as "ask less" on the PC: its safety
check lets routine work through. When it wants a person to decide, you get **Allow** / **Deny** buttons (plus
**Allow everything in this task**); after a tap the card shrinks to one line, such as `✅ Allowed: run git push`.
No answer within 10 minutes counts as Deny.

## One chat on both ends

A linked PC chat is the same conversation in the app and on Telegram.

- **Phone → app.** Your message goes into the chat in the Claude app, and Claude's answer there starts with
  `> 📱 your message`, so the app shows what you sent. On Telegram you get the answer without that line.
- **App → phone.** What you type in the app shows on Telegram as a quiet `💻 You: …`, followed by the same
  progress card and the reply.
- **Files.** Pictures, videos, audio and documents the reply made or names (paths with spaces too) arrive as
  Telegram photos, videos and files (up to 5 per reply, 50 MB each). Bigger files, such as long renders, come as
  one quiet line with their path and size. Artifacts arrive as an **Open artifact** button. Code edits aren't sent.
- **What Claude looked at.** The pictures Claude opened or screenshotted while working (key-frame sheets, page
  checks) follow as one quiet album, the last 10 at most. Pictures from before the chat's last reply, such as
  your references, stay out.
- **Approvals.** When the chat asks permission in the app, Telegram gets the same **Allow** / **Deny** card.
  The first answer wins, on either end. It buzzes only if your last message came from the phone.
- **Busy chat.** A message sent while the chat is working goes in when the turn ends (`🕓`). Tap
  **⚡ Send now** (or send `/now your message`) and Claude stops after its current step, then gets your
  message as the next turn. A single long step, such as a render, finishes first. When the bridge runs the
  chat itself (app closed), Send now stops the step at once.
- **App closed.** The message continues the same conversation in the background, and the app shows it next
  time you open the chat.
- **Open but not listening** (`💤`). A chat starts listening after its first reply once the bridge is
  installed, and listens for 24 hours after each reply. Until then your message waits.

## Files

| File | Purpose |
|---|---|
| `setup.bat` | Set up, or change the bot token. Safe to run again. |
| `start.bat` / `stop.bat` | Start or stop the bridge by hand. |
| `uninstall.bat` | Remove the hooks, the two commands and the startup shortcut. |
| `config.json` | Bot token and pairing. **Keep it private**: anyone with the token controls the bot. |
| `bridge.log` | What the bridge did, for troubleshooting. |
| `approve_mcp.py` | Shows Claude's approval requests on Telegram (started by Claude for each task). |
| `catalog.py` | Asks Claude Code for its commands and services, without sending Claude a message (no usage). |
| `hook.py` | Claude Code hooks: forwards replies, hands phone messages to a linked chat, asks approvals on Telegram, hands over Send now messages. |

What setup changes outside this folder:
- adds two `Stop` hooks, a `PermissionRequest` hook and two `PostToolUse` hooks to `~/.claude/settings.json`
  (backup saved as `settings.json.before-telegram-bridge`); they do nothing in chats you haven't linked.
  The `PostToolUse` ones run after every step in every chat and only check for a flag file, which adds
  about 0.1 s per step.
- adds the `/claudebot-start` and `/claudebot-end` commands in `~/.claude/skills/`
- adds `Claude Telegram Bridge` to your Windows Startup folder

## Limits

- Works only while the PC is on, awake and signed in to Windows. Set sleep to "Never" when plugged in
  (Settings › System › Power).
- Telegram bot chats aren't end-to-end encrypted: replies, including code and file contents, are stored on
  Telegram's servers.
- Runs started from Telegram use the same Claude account and usage limits as the PC.

## Tests

```
python -m unittest discover -s tests
```
`tests/live_check.py` runs a few checks against the real Claude CLI (uses a little usage; Telegram stays faked).
