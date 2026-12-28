// Whole matches in bad weather: practice birds lose their connection all the time.
// Most come back, with an empty head like a page after a reload. Some never do.
// We look at every single message on the way.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Brain } from "../scripts/brain.ts";
import { act } from "../server/act.ts";
import { comeBack, goAway } from "../server/away.ts";
import { addPlayer, advance, createMatch, type Match, type Player, startMatch } from "../server/match.ts";
import { mayHear, talkFor } from "../server/talk.ts";
import { Post } from "../server/view.ts";
import { isLit, lightReach } from "../shared/light.ts";
import { type ClientMessage, parseClientMessage, type ServerMessage } from "../shared/protocol.ts";
import { TICKS_PER_SECOND } from "../shared/ticks.ts";

const LONGEST = 20 * 60 * TICKS_PER_SECOND;
/** On average, every bird loses its connection this often. */
const DROP_EVERY = 25 * TICKS_PER_SECOND;

type Bird = { player: Player; brain: Brain; post: Post; backAt: number | null };

function playInTheStorm(seed: number, count: number) {
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const match = createMatch();
  const birds: Bird[] = Array.from({ length: count }, () => ({
    player: addPlayer(match)!,
    brain: new Brain(random),
    post: new Post(),
    backAt: null,
  }));
  startMatch(match, birds[0]!.player, (limit) => Math.floor(random() * limit));
  const counted = { drops: 0, returns: 0, lost: 0, messages: 0 };
  const isHere = (bird: Bird) => bird.player.awaySince === null && match.players.has(bird.player.id);
  const tell = (bird: Bird, message: ServerMessage) => {
    counted.messages += 1;
    inspect(bird.player, match, message);
    bird.brain.hear(message);
  };

  while (match.phase !== "over" && match.tick < LONGEST) {
    for (const bird of birds) {
      const { player } = bird;
      if (isHere(bird) && random() < 1 / DROP_EVERY) {
        goAway(match, player);
        counted.drops += 1;
        // One in twenty has gone to bed.
        bird.backAt = random() < 0.05 ? null : match.tick + 1 + Math.floor(random() * 15 * TICKS_PER_SECOND);
      } else if (!isHere(bird) && bird.backAt === match.tick && match.players.has(player.id)) {
        comeBack(player);
        counted.returns += 1;
        bird.brain = new Brain(random);
        bird.post = new Post();
        for (const text of bird.post.next(player, match)) tell(bird, JSON.parse(text));
        const talk = talkFor(player, match);
        if (talk) tell(bird, talk);
      }
      if (!isHere(bird)) continue;
      for (const wish of bird.brain.act()) {
        const said = act(match, player, parseClientMessage(JSON.stringify(wish)) as ClientMessage);
        if (said) for (const other of birds) if (isHere(other) && mayHear(other.player, player)) tell(other, said);
      }
    }
    advance(match);
    for (const bird of birds) {
      if (isHere(bird)) for (const text of bird.post.next(bird.player, match)) tell(bird, JSON.parse(text));
    }
  }
  counted.lost = count - match.players.size;
  return { match, ...counted };
}

/** The rules of the secret, written a second time and without looking at view.ts. */
function inspect(viewer: Player, match: Match, message: ServerMessage): void {
  const byId = (id: string) => match.players.get(id)!;
  if (message.type === "snapshot" && viewer.alive) {
    for (const { id, echo } of message.players) {
      assert.ok(!echo && byId(id).alive, "the living never see an Echo");
      if (id === viewer.id || match.phase !== "roaming") continue;
      assert.ok(isLit(viewer, byId(id), lightReach(viewer.role, match.emergency)), "a bird outside the light");
    }
  }
  if (message.type === "status") {
    assert.equal(message.you, viewer.id);
    assert.equal(message.role, viewer.role);
    const isOver = match.phase === "over";
    assert.equal(message.outcome !== null, isOver, "the roles come out at the end, and only then");
    if (viewer.role === "keeper") {
      assert.deepEqual([message.fellowWreckers, message.strikeReadyAt, message.sabotageReadyAt], [[], null, null]);
    }
    if (match.phase === "roaming") assert.ok(!message.crew.some(({ away }) => away), "who cannot run is a secret");
  }
  if (message.type === "said" && viewer.alive) assert.ok(!message.echo, "the living never hear an Echo");
}

test("matches come to an end although everybody keeps losing the connection", (t) => {
  const counts = [4, 5, 6, 7, 8, 9, 10, 10];
  const reports = counts.map((count, i) => playInTheStorm(500 + i * 7919, count));
  for (const { match } of reports) assert.equal(match.phase, "over", "nobody won in 20 minutes");
  const sum = (key: "drops" | "returns" | "lost" | "messages") => reports.reduce((all, one) => all + one[key], 0);
  assert.ok(sum("returns") > 20 && sum("lost") > 0, "the weather was too good to prove anything");
  t.diagnostic(
    `${counts.length} matches, ${sum("messages")} messages inspected: ` +
      `${sum("drops")} lost connections, ${sum("returns")} returns, ${sum("lost")} birds gone for good`,
  );
});
