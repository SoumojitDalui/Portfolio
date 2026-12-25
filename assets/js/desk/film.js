// Plays a film round and round without a seam. Two players take turns: while one shows
// the last picture, the other already waits on the first.
const FPS = 30;

export async function openFilm(url, signal) {
  const response = await fetch(url, { signal, priority: "low" });
  if (!response.ok) throw Error("Film unavailable");
  const source = URL.createObjectURL(await response.blob());
  const player = async () => {
    const video = document.createElement("video");
    video.muted = video.defaultMuted = video.playsInline = true;
    video.preload = "auto";
    video.src = source;
    // Silent films may start by themselves. If the browser refuses, the caller keeps its still picture.
    await video.play();
    video.pause();
    video.currentTime = 0;
    if (video.seeking) await new Promise((done) => video.addEventListener("seeked", done, { once: true }));
    video.width = video.videoWidth;
    video.height = video.videoHeight;
    return video;
  };
  try {
    return alternate(await Promise.all([player(), player()]), () => URL.revokeObjectURL(source));
  } catch (error) {
    URL.revokeObjectURL(source);
    throw error;
  }
}

export function alternate([current, waiting], release = () => {}) {
  const last = Math.round(current.duration * FPS) - 1;
  let shown = -1,
    since = 0,
    running = false;
  const play = () => {
    running = true;
    current.play()?.catch?.(() => (running = false));
  };
  return {
    get picture() {
      return current;
    },
    // Call once per drawing of the page. True means there is a new picture to show.
    step(now) {
      if (!running) play();
      if (current.ended || (shown >= last && now - since > 1000 / FPS - 8)) {
        [current, waiting] = [waiting, current];
        play();
        waiting.pause();
        waiting.currentTime = 0;
        shown = 0;
        since = now;
        return true;
      }
      const picture = Math.floor(current.currentTime * FPS + 0.01);
      if (picture === shown || current.readyState < 2) return false;
      shown = picture;
      since = now;
      return true;
    },
    pause() {
      if (running) current.pause();
      running = false;
    },
    close() {
      for (const video of [current, waiting]) {
        video.pause();
        video.removeAttribute?.("src");
        video.load?.();
      }
      release();
    },
  };
}
