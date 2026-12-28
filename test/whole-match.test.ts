// Practice birds play whole matches against each other, on a pretend clock.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Brain } from "../scripts/brain.ts";
import { act } from "../server/act.ts";
import { addPlayer, advance, createMatch, type Match, startMatch } from "../server/match.ts";
import { mayHear } from "../server/talk.ts";
import { Post } from "../server/view.ts";
import { type ClientMessage, parseClientMessage, type ServerMessage } from "../shared/protocol.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";

const LONGEST = 20 * 60 * TICKS_PER_SECOND;

type Report = { match: Match; meetings: number; strikes: number; emergencies: number; bytesPerSecond: number };

export function playWholeMatch(seed: number, count: number): Report {
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const match = createMatch();
  const birds = Array.from({ length: count }, () => ({
    player: addPlayer(match)!,
    brain: new Brain(random),
    post: new Post(),
  }));
  startMatch(match, birds[0]!.player, (limit) => Math.floor(random() * limit));

  let meetings = 0;
  let strikes = 0;
  let emergencies = 0;
  let bytes = 0;
  while (match.phase !== "over" && match.tick < LONGEST) {
    const before = { meeting: match.meeting, lanterns: match.lanterns.length, emergency: match.emergency };
    for (const { player, brain } of birds) {
      for (const wish of brain.act()) {
        // Through the same check as a real message.
        const message = parseClientMessage(JSON.stringify(wish)) as ClientMessage;
        const said = act(match, player, message);
        if (!said) continue;
        for (const listener of birds) if (mayHear(listener.player, player)) listener.brain.hear(said);
      }
    }
    if (match.lanterns.length > before.lanterns) strikes += 1;
    if (match.emergency && !before.emergency) emergencies += 1;
    advance(match);
    if (match.meeting && !before.meeting) meetings += 1;
    birds.forEach(({ player, brain, post }, i) => {
      for (const text of post.next(player, match)) {
        if (i === 0) bytes += text.length;
        brain.hear(JSON.parse(text) as ServerMessage);
      }
    });
  }
  return { match, meetings, strikes, emergencies, bytesPerSecond: (bytes / match.tick) * TICKS_PER_SECOND };
}

test("practice birds play every match to an end", (t) => {
  const reports = [4, 5, 6, 7, 8, 9, 10, 8].map((count, i) => playWholeMatch(100 + i * 7919, count));
  for (const { match } of reports) {
    assert.equal(match.phase, "over", "nobody won in 20 minutes");
    assert.ok(match.outcome);
  }
  const sum = (pick: (report: Report) => number) => reports.reduce((all, one) => all + pick(one), 0);
  assert.ok(sum((report) => report.strikes) > 0, "nobody was dragged under");
  assert.ok(sum((report) => report.meetings) > 0, "nobody called a meeting");
  assert.ok(sum((report) => report.emergencies) > 0, "nothing ever went wrong");
  // The limit from chapter 1, with ten birds in the room.
  const full = reports[6]!.bytesPerSecond;
  t.diagnostic(`ten birds: ${(full / 1000).toFixed(1)} KB/s to each player`);
  assert.ok(full < 15_000, `${full} bytes a second`);
});
