/** MP3 files often have no title, so show the file name instead. */
export function titleOf(track) {
  if (track.title && track.title !== "Unknown title") return track.title;
  return track.uri?.split("/").pop() || "Unknown title";
}

export function time(ms) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export const lengthOf = (track) => (track.isStream ? "LIVE" : time(track.duration));

export const total = (tracks) =>
  time(tracks.reduce((sum, track) => sum + (track.isStream ? 0 : track.duration), 0));

export function volumeIcon(volume) {
  if (volume === 0) return "🔇";
  if (volume < 30) return "🔈";
  return volume < 70 ? "🔉" : "🔊";
}

export function progressBar(position, track) {
  const length = 12;
  const part = track.isStream ? 0 : position / track.duration;
  const dot = Math.min(length - 1, Math.floor(part * length));
  return "▬".repeat(dot) + "🔘" + "▬".repeat(length - 1 - dot);
}
