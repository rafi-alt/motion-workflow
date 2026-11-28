// Open the chat whose title is CHAT, then wait for its header to show.
(async () => {
  const CHAT = "Client feedback";
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const span = [...document.querySelectorAll('#pane-side span[title]')].find((s) => s.title === CHAT);
  if (!span) return { error: "chat not in list" };
  const row = span.closest('[role="listitem"], [role="row"], [tabindex]') || span;
  for (const type of ["mousedown", "mouseup", "click"]) {
    row.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
  }
  for (let i = 0; i < 40; i++) {
    const head = document.querySelector('#main header');
    if (head && head.innerText.includes(CHAT)) return { opened: true, header: head.innerText.slice(0, 160) };
    await sleep(250);
  }
  return { opened: false, header: document.querySelector('#main header')?.innerText?.slice(0, 160) || null };
})()
