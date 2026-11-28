// A film's own page, /work/<path>/: the browser's own player and its own controls, nothing over the film.
// The page holds the stream as a plain <source> (no type) with preload="none", so every browser shows the poster
// and a play button that works, and nothing is fetched until it is pressed. Safari and iOS play the HLS ladder
// themselves (the same test as player.js). Elsewhere the vendored hls.js light build takes the stream over on that
// first press, and no rung is fetched wider than the player shows. Both start on the sharpest rung only on a large
// screen with a fast link, and on the smallest otherwise, then climb (the same rule as player.js).
// Nothing starts on its own. A film with a dead tail (data-end) stops where the picture ends.
const TYPE = 'application/vnd.apple.mpegurl';
const video = document.querySelector('.watch__video');
const error = document.querySelector('[data-error]');
const fail = () => { if (error) error.hidden = false; };
const sharpStart = () => innerWidth >= 1024 && !navigator.connection?.saveData && (navigator.connection?.downlink ?? 10) >= 8;
const hlsOptions = () => ({
  capLevelToPlayerSize: true,
  maxBufferLength: 24,
  backBufferLength: 8,
  progressive: true,
  maxDevicePixelRatio: matchMedia('(max-width: 600px)').matches ? 1.5 : Infinity,
  maxBufferSize: matchMedia('(max-width: 1023px)').matches ? 20e6 : 60e6,
});
// hls.js orders its rungs itself, so the start is picked by height, not by place in the playlist.
const startRung = (levels, sharp) => levels.reduce((b, l, i, a) => ((sharp ? l.height > a[b].height : l.height < a[b].height) ? i : b), 0);

if (video) {
  const source = video.querySelector('source');
  const end = Number(video.dataset.end) || 0;
  if (end) {
    video.addEventListener('timeupdate', () => { if (video.currentTime >= end && !video.paused) video.pause(); });
    video.addEventListener('play', () => { if (video.currentTime >= end - 0.05) video.currentTime = 0; });
  }
  // The browser's own player reports a film it can't load at the source, and one that stops partway at the video.
  const own = () => { source?.addEventListener('error', fail); video.addEventListener('error', fail); };
  const native = !!video.canPlayType(TYPE) && (!window.MediaSource || 'WebKitPlaybackTargetAvailabilityEvent' in window);
  // Safari's own player starts on the first rung its playlist lists: master-hd.m3u8 lists 1080 first.
  if (native && source && sharpStart()) {
    source.src = source.src.replace(/master\.m3u8$/, 'master-hd.m3u8');
    video.load(); // preload="none": still nothing is fetched until play is pressed
  }
  if (native || !source) own();
  else {
    const url = source.src;
    // The script comes with the page (it is no video), so it is almost always here before anyone presses play.
    const ready = window.MediaSource || window.ManagedMediaSource
      ? import('../vendor/hls.light.min.mjs').then((m) => (m.default?.isSupported() ? m.default : null), () => null)
      : Promise.resolve(null);
    // No hls.js: the browser's own player keeps the film if it can play HLS; if not, say the film can't play here.
    ready.then((Hls) => { if (!Hls) { if (video.canPlayType(TYPE)) own(); else fail(); } });
    video.addEventListener('play', async () => {
      const Hls = await ready;
      // The browser's own player got the picture going while hls.js loaded: leave the film with it.
      if (!Hls || video.readyState > 1) return own();
      const sharp = sharpStart();
      const hls = new Hls(hlsOptions());
      hls.on(Hls.Events.MANIFEST_PARSED, () => { hls.startLevel = startRung(hls.levels, sharp); });
      hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) fail(); });
      source.remove();
      hls.loadSource(url);
      hls.attachMedia(video);
      // Attaching the stream starts a new load, which pauses the video and drops that press: press it again.
      if (video.paused) video.play().catch(() => {});
    }, { once: true });
  }
}
