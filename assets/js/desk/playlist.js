// Who plays at the club outside the window.
//
// ---- My list --------------------------------------------------------------------------------
// Artists I really listen to. Every day the next one takes the stage; after the last it starts again.
// Add, remove or reorder names freely. The page looks up their own pictures and how many people are in the band.
export const ARTISTS = [
  "Fred again..",
  "Tame Impala",
  "Martin Garrix",
  "Linkin Park",
  "AURORA",
  "Avicii",
  "Calvin Harris",
  "Skrillex",
];

// One artist for a whole day, the same for everybody who visits on that day.
export function onToday(date = new Date(), list = ARTISTS) {
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 864e5);
  return list.length ? list[((day % list.length) + list.length) % list.length] : null;
}
