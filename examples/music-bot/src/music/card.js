import { lengthOf, progressBar, time, titleOf, volumeIcon } from "../utils/format.js";
import { COLOR, OK } from "../utils/replies.js";
import manager from "./manager.js";
import { positionOf } from "./players.js";

/** The newest card of each player, which moves while the song plays. */
const cards = new Map();

/** Sends a new card, and ends the one before it. */
export async function showCard(player, send) {
  await finishCard(player);
  try {
    const message = await send();
    if (message) cards.set(player, { message, track: player.track, shown: "" });
  } catch (error) {
    console.error("[card]", error);
  }
}

/** Turns the card into one line when its song is over. */
async function finishCard(player) {
  const card = cards.get(player);
  if (!card) return;
  cards.delete(player);
  const text = card.track ? `${OK} Played **${titleOf(card.track)}**.` : `${OK} Nothing is playing.`;
  await card.message.edit({ content: text, embeds: [] }).catch(() => {});
}

async function moveCards() {
  for (const [player, card] of cards) {
    const gone = manager.get(player.guild) !== player || !player.voiceChannel;
    if (gone || !player.track) {
      await finishCard(player);
      continue;
    }
    const next = nowPlaying(player, player.track);
    const text = JSON.stringify(next);
    if (text === card.shown) continue;
    card.shown = text;
    // Someone may have deleted the message.
    await card.message.edit(next).catch(() => {
      if (cards.get(player) === card) cards.delete(player);
    });
  }
}

/** Whether a player has a card that moves. */
export const hasCard = (player) => cards.has(player);

/** Updates the cards every 5 seconds. */
export async function keepMoving() {
  await moveCards().catch(console.error);
  // One round at a time, so that slow answers from Discord don't pile up.
  setTimeout(keepMoving, 5000).unref();
}

/** The card with the current song. */
export function nowPlaying(player, track, position = positionOf(player)) {
  const { requester, thumbnail, uri } = track;
  const repeat = player.trackRepeat ? " 🔂" : player.queueRepeat ? " 🔁" : "";
  const next = player.queue[1];
  return {
    content: `${OK} **Now Playing in <#${player.voiceChannel}>...**`,
    embeds: [
      {
        color: COLOR,
        ...(requester && {
          author: { name: requester.displayName, icon_url: requester.avatarURL },
        }),
        title: titleOf(track).slice(0, 256),
        ...(uri && { url: uri }),
        ...(thumbnail && { thumbnail: { url: thumbnail } }),
        description:
          `${player.paused ? "⏸" : "▶"} ${progressBar(position, track)} ` +
          `\`[${time(position)}/${lengthOf(track)}]\` ${volumeIcon(player.volume)}${repeat}`,
        footer: {
          text: `Source: ${track.author || track.sourceName}${next ? ` • Next: ${titleOf(next).slice(0, 100)}` : ""}`,
        },
      },
    ],
  };
}
