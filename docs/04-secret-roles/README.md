# Chapter 4: Secret roles

The host starts a match, and the server secretly deals the roles. Each browser learns its own role and nothing more. A cheat who reads every message still has to guess who the Wreckers are, and this chapter proves it.

![A Keeper and a Wrecker see different screens](the-reveal.png)

## Run it

```sh
npm install
npm run dev
```

A match needs four birds. Open <http://localhost:3000/?lab>, copy the room code from the page, and let some birds join from a second terminal:

```sh
npm run birds -- ROOMCODE 6
```

Then press **Start the match**. If port 3000 is taken, put `PORT=3002` in front of both commands and open that port.

**To film it:** open the room in two windows and add five birds. Press **End the match** and start again until one window is a Keeper and the other a Wrecker. The panel on the right lists every role that browser knows:

![A Keeper's browser knows one role, its own](what-a-keeper-knows.png)

## The demonstration: can a cheat find the Wreckers?

```sh
npm run cheat
```

This plays a real match of eight birds in about 8 seconds. One Keeper is a cheat who talks to the server directly, keeps every byte, and sends whatever they like.

```
8 birds are playing. The cheat is the Heron, a Keeper.
Only we can see this: the Wreckers are the Gull and the Tern.

Stopped  Claim to be a Wrecker, ask for a role, end the match
Stopped  Join again in a second tab
Stopped  Search all 153 messages, 72 KB

The cheat can only guess: 2 of the other 7 birds are Wreckers.
```

**Now break it on camera.** In [`server/view.ts`](../../server/view.ts), change `id: player.id,` to `...player,`. It is an easy mistake, and `npm run check` finds nothing wrong with it. Run `npm run cheat` again:

```
WORKED!  Search all 153 messages, 146 KB
          Cormorant: role is wrecker, waiting, lastStep, allowance
          Tern: role is wrecker, waiting, lastStep, allowance
          ...
```

The game itself looks exactly the same, which is why this kind of leak survives for so long. `npm test` fails too. Change the line back.

## Build it, step by step

Each step is one commit, in this order.

### Step 1: Let the host start a match

A match now has a phase, and the server checks every message against it:

| Phase | Who can join | Walking | Moves on when |
| --- | --- | --- | --- |
| Lobby | Anyone with the link | Yes | The host starts, with at least 4 birds |
| Dealing | Nobody | No | 5 seconds have passed |
| Roaming | Nobody | Yes | The host ends the match (chapter 5 adds winning) |

The host is whoever has been in the room longest, so a new one takes over when the host leaves. The page hides the start button from everyone else, but that is only polite. The check that counts is in `startMatch`, in [`server/match.ts`](../../server/match.ts).

### Step 2: Deal the roles

![Draw the Wreckers from a hat](diagrams/01-names-from-a-hat.png)

[`server/roles.ts`](../../server/roles.ts) draws names from a hat. Two details matter:

- **Fair.** Every bird must be a Wrecker equally often. Sorting the players with a random comparison looks clever and is not fair. A test deals 20,000 times and counts.
- **Unpredictable.** `Math.random` is made to be fast, not secret. `randomInt` from Node's crypto module is made for secrets and costs us nothing here.

### Step 3: Let your own role through the gate

![One state, different messages](diagrams/02-one-state-two-messages.png)

The gate from chapter 2, `viewFor(player)`, gets two new fields: `role` and `fellowWreckers`. Both are about the person receiving the message. `PlayerView`, which describes the other birds, has no role at all.

So how do you test that nothing leaks? Searching for the word "wrecker" is not enough, because a secret can hide in an order, a number or a missing field.

![Two matches, the same bytes](diagrams/03-two-matches-same-bytes.png)

[`test/secrets.test.ts`](../../test/secrets.test.ts) plays the same match again and again and changes only who the Wreckers are. A Keeper must receive exactly the same bytes every time. If the message does not depend on the secret, nobody can work the secret out from the message.

### Step 4: Show it to the player

[`client/roles.ts`](../../client/roles.ts) shows a lantern: burning for a Keeper, blown out for a Wrecker. Then a small badge stays in the header, and a Wrecker sees their partner's name in violet.

A bird's body never changes with its role. Somebody may be looking at your screen, and every difference is one more thing to get wrong.

### Step 5: Look inside the browser

`npm run birds` adds ordinary players that wander around, so one person can try a match. The `?lab` panel shows which roles this browser has received, and the whole message under it.

### Step 6: Attack it

![What a cheat can try](diagrams/04-what-a-cheat-can-try.png)

[`scripts/cheat.ts`](../../scripts/cheat.ts) is the demonstration above. The test proves the rule for the code. The script shows the same thing over a real connection, in a way you can film.

## What this does not stop

- **Friends who tell each other.** No server can hear a phone call.
- **One person who joins twice before the start.** They get two birds and learn two roles. Without accounts we cannot tell, but everyone can see how many birds are in the lobby.
- **Someone listening on your network.** `wss` encrypts the messages but not their length, and a Wrecker's messages are a few bytes longer. A bigger game would make them all the same length.

## Decisions

| Decision | We chose | We give up |
| --- | --- | --- |
| Sending the role | In every snapshot | About 20 bytes each time. In return, any single snapshot is complete, which reconnecting needs in chapter 7 |
| Who starts | The player who has been here longest | Choosing a host yourself |
| Joining late | Not allowed once a match runs | Reloading the page takes you out of the match until chapter 7 |
| Number of Wreckers | One for 4 to 6 birds, two for 7 to 10 | A setting for the host. We can add one after playtests |
| The deal | The server's own randomness | Proof for players that the deal was fair: they have to trust the server |
| Ending | The host presses a button | A real ending, which is chapter 5 |

## Editing the diagrams

Open any `.excalidraw` file in [`diagrams/`](diagrams) at [excalidraw.com](https://excalidraw.com).
