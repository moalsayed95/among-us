import assert from "node:assert/strict";
import { test } from "node:test";
import { startWork } from "../server/jobs.ts";
import { addStep, type Match, type Player, removePlayer } from "../server/match.ts";
import { readyToVote, report, ring, vote } from "../server/meeting.ts";
import { strike } from "../server/strike.ts";
import { mayHear, say } from "../server/talk.ts";
import { statusFor } from "../server/view.ts";
import { BELL } from "../shared/map.ts";
import { BELL_REST, TALK_TICKS, VERDICT_TICKS, VOTE_TICKS } from "../shared/meeting.ts";
import { parseClientMessage } from "../shared/protocol.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";
import { play, rest, wait } from "./running.ts";

const GRASS = { x: 1300, y: 1570 };
const AT_BELL = { x: BELL.x, y: BELL.y + 60 };

/** Eight birds, 1 and 2 are Wreckers, and 1 has just dragged 0 under. */
function afterStrike() {
  const { match, players } = play({ wreckers: [1, 2], count: 8 });
  rest(match);
  Object.assign(players[0]!, GRASS);
  Object.assign(players[1]!, GRASS);
  assert.ok(strike(match, players[1]!));
  return { match, players };
}

function startVote({ match, players }: { match: Match; players: Player[] }): void {
  Object.assign(players[3]!, GRASS);
  assert.ok(report(match, players[3]!));
  wait(match, TALK_TICKS);
  assert.equal(match.phase, "voting");
}

test("only a living bird next to a lantern can report it", () => {
  const { match, players } = afterStrike();
  assert.equal(report(match, players[0]!), false, "an Echo cannot");
  assert.equal(report(match, players[3]!), false, "too far away");
  Object.assign(players[3]!, GRASS);
  assert.equal(report(match, players[3]!), true);
  assert.equal(match.phase, "meeting");
  assert.deepEqual(match.lanterns, []);
});

test("everyone can ring the bell once, but not right away", () => {
  const { match, players } = play({ wreckers: [1] });
  const ringer = players[2]!;
  Object.assign(ringer, AT_BELL);
  assert.equal(ring(match, ringer), false, "the round has just begun");
  wait(match, BELL_REST);
  assert.equal(ring(match, ringer), true);
  wait(match, TALK_TICKS + VOTE_TICKS + VERDICT_TICKS + BELL_REST);
  assert.equal(match.phase, "roaming");
  Object.assign(ringer, AT_BELL);
  assert.equal(ring(match, ringer), false, "a second time");
});

test("the living learn who is missing at the roll call, not before", () => {
  const { match, players } = afterStrike();
  const missing = () => statusFor(players[4]!, match).crew.filter((member) => member.missing);
  assert.equal(missing().length, 0);
  Object.assign(players[3]!, GRASS);
  report(match, players[3]!);
  assert.deepEqual(missing().map((member) => member.id), [players[0]!.id]);
});

test("a strike that arrives after the meeting began does nothing", () => {
  const { match, players } = play({ wreckers: [1] });
  rest(match);
  for (const player of players) Object.assign(player, AT_BELL);
  // Both messages arrive in the same tick. The bell was first.
  assert.equal(ring(match, players[2]!), true);
  // The bell has moved everyone apart. Put them back, so only the phase can refuse.
  for (const player of players) Object.assign(player, AT_BELL);
  assert.equal(strike(match, players[1]!), false);
  assert.ok(players.every((player) => player.alive));
  assert.equal(startWork(match, players[0]!), false);
});

test("nobody walks during a meeting", () => {
  const { match, players } = afterStrike();
  startVote({ match, players });
  const { x, y } = players[4]!;
  addStep(players[4]!, { number: 1, keys: { up: true, down: false, left: false, right: false } });
  wait(match, 3);
  assert.deepEqual({ x: players[4]!.x, y: players[4]!.y }, { x, y });
});

test("the vote starts early when everyone living is ready", () => {
  const { match, players } = afterStrike();
  Object.assign(players[3]!, GRASS);
  report(match, players[3]!);
  assert.equal(readyToVote(match, players[0]!), false, "Echoes are not asked");
  for (const player of players.slice(1, 7)) readyToVote(match, player);
  assert.equal(match.phase, "meeting");
  readyToVote(match, players[7]!);
  assert.equal(match.phase, "voting");
});

test("most votes leaves the island, and a tie saves everyone", () => {
  const outcome = (targets: (number | null)[]) => {
    const { match, players } = afterStrike();
    startVote({ match, players });
    targets.forEach((target, i) =>
      assert.ok(vote(match, players[i + 1]!, target === null ? null : players[target]!.id)),
    );
    if (match.phase === "voting") wait(match, VOTE_TICKS);
    assert.equal(match.phase, "verdict");
    const { rowed } = match.meeting!.verdict!;
    return rowed && players.findIndex((player) => player.id === rowed);
  };
  assert.equal(outcome([4, 4, 4, 1, 1, 1, 1]), 1);
  assert.equal(outcome([4, 4, 4, 1, 1, 1, null]), null, "a tie");
  assert.equal(outcome([4, 4, null, null, null, 1, 1]), null, "nobody has the most votes");
  assert.equal(outcome([4]), 4, "one vote is enough if the others stay silent");
  assert.equal(outcome([]), null);
});

test("a vote counts once, from the living, for the living", () => {
  const { match, players } = afterStrike();
  assert.equal(vote(match, players[3]!, null), false, "there is no vote yet");
  startVote({ match, players });
  assert.equal(vote(match, players[0]!, null), false, "an Echo");
  assert.equal(vote(match, players[3]!, players[0]!.id), false, "for an Echo");
  assert.equal(vote(match, players[3]!, "p99"), false, "for nobody we know");
  assert.equal(vote(match, players[3]!, players[4]!.id), true);
  assert.equal(vote(match, players[3]!, players[5]!.id), false, "a second time");
});

test("who voted for whom stays secret until the verdict", () => {
  const messages = (target: number) => {
    const { match, players } = afterStrike();
    startVote({ match, players });
    vote(match, players[4]!, players[target]!.id);
    return JSON.stringify(statusFor(players[5]!, match));
  };
  assert.equal(messages(1), messages(6));
});

test("when a player leaves, nobody waits for their vote", () => {
  const { match, players } = afterStrike();
  startVote({ match, players });
  for (const player of players.slice(1, 7)) vote(match, player, players[7]!.id);
  assert.equal(match.phase, "voting");
  removePlayer(match, players[7]!);
  assert.equal(match.phase, "verdict");
  assert.equal(match.meeting!.verdict!.rowed, null, "and nobody can row them away");
});

test("the living do not hear Echoes, and nobody can flood the talk", () => {
  const { match, players } = afterStrike();
  const [echo, , , living] = players as [Player, Player, Player, Player];
  assert.equal(say(match, living, "hello"), null, "no talking outside a meeting");
  startVote({ match, players });
  assert.deepEqual(say(match, living, "hello"), { type: "said", from: living.id, text: "hello" });
  assert.equal(say(match, living, "hello"), null, "too soon");
  wait(match, TICKS_PER_SECOND);
  assert.ok(say(match, living, "hello"));
  assert.ok(say(match, echo, "boo")!.echo);
  assert.equal(mayHear(living, echo), false);
  assert.equal(mayHear(echo, living), true);
});

test("text from a browser is cut and cleaned", () => {
  const said = (text: unknown) => parseClientMessage(JSON.stringify({ type: "say", text }));
  assert.deepEqual(said("  it was\n\tthe Gull "), { type: "say", text: "it was the Gull" });
  assert.equal(said("   "), null);
  assert.equal(said(5), null);
  const long = said("a".repeat(500));
  assert.ok(long?.type === "say" && long.text.length === 140);
});
