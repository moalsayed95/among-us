# Chapter 5: The core loop

Wrecklight is now a game you can play from start to finish. Keepers do jobs that feed the lamp, Wreckers drag them under, and everyone meets at the bell to vote. The browser still decides nothing: it sends wishes, and the server answers with what happened.

![A meeting at the storm bell](the-meeting.jpg)

## Play it

```sh
npm install
npm run dev
```

In a second terminal, fill a room with practice birds:

```sh
npm run birds -- GAME1 7
```

Open <http://localhost:3000/?room=GAME1>. The birds wait outside until you are there, then they come in. Press **Start the match**.

| Key | What it does |
| --- | --- |
| WASD or arrows | Walk |
| Hold E | Do the job in front of you |
| E | Call a meeting at a lantern, or ring the storm bell |
| F | Drag a Keeper under, if you are a Wrecker |

Practice birds listen in meetings. Write "It was the Gull" and they become suspicious of the Gull.

If port 3000 is taken, put `PORT=3003` in front of both commands and open that port.

## The rules

- **Jobs.** Everyone gets five. Some have two steps in different rooms. Wreckers get a list to pretend with.
- **Strikes.** A Wrecker must stand close, with no wall in between, and then rest. The Keeper becomes an Echo and leaves a lantern behind.
- **Echoes** finish their jobs, but the living cannot see or hear them.
- **Meetings.** Report a lantern, or ring the bell once per match. 45 seconds to talk, 30 to vote. Most votes leaves by rowboat, and a tie saves everyone.
- **The tide** turns every 90 seconds. At low tide you can walk the Drowned Path. At high tide a pontoon floats in Seal Gut.
- **Winning.** Keepers win when every job is done or every Wrecker is gone. Wreckers win when they are as many as the Keepers.

![Low tide and high tide at the Drowned Path](the-tide.jpg)

## Build it, step by step

Each step is one commit, in this order. The first commit of the branch only merges the new look with the secret roles.

### Step 1: Send slow news only when it changes

![Fast news and slow news](diagrams/02-fast-and-slow-news.png)

In chapter 1 we said we would change the message format if a player received more than 15 KB a second. With jobs, votes and lanterns in every snapshot, ten birds would need 25 KB/s. So there are now two messages:

- **Snapshot:** who is where, 20 times a second.
- **Status:** everything else, only when something in it changed.

A status is always complete. Sending only the difference would be smaller, but one lost or misread difference would stay wrong forever. The result is about 9 KB/s, measured in matches between practice birds.

### Step 2: Let the tide turn

[`shared/tide.ts`](../../shared/tide.ts) works out the tide from the tick, so it is never sent. The browser needs it to predict your steps, and the server to check them.

Two details to show on camera: whoever stands in the way of the water is washed ashore, and a test checks that every room can be reached at any tide.

### Step 3: Jobs, and a leak that is not a role

The browser says "I hold E". The server finds the job within reach and keeps the time ([`server/jobs.ts`](../../server/jobs.ts)). There is no message for "I finished", so nobody can claim it.

![The lamp waits for the tide](diagrams/03-the-lamp-waits.png)

The lamp is a number that everyone may see, and it can still give a Wrecker away. If it rose at once, a program could compare it with who has just stopped working. So it is only read when the tide turns.

**Break it on camera.** In [`server/view.ts`](../../server/view.ts), change `lamp: match.lamp` to `lamp: countJobs(match)` and import `countJobs` from `./jobs.ts`. The game looks better, because the lamp now rises at once. But `npm test` fails: a Keeper's messages now depend on who the Wreckers are. Change it back.

### Step 4: Strikes and Echoes

![Who sees an Echo](diagrams/04-who-sees-an-echo.png)

"Strike" names no victim. The server picks the nearest Keeper, using the positions it has right now. We do not rewind time for slow connections, as decided in chapter 1.

An Echo is not hidden in the browser of the living. It is never sent there. The same function decides who hears whom.

### Step 5: Meetings and votes

![The bell or the strike](diagrams/05-the-bell-or-the-strike.png)

Every message is checked against the phase of the match. That answers the classic question of what happens when a bell and a strike arrive together: the server handles one message to the end before the next, so the second one finds a different phase.

**Break it on camera.** In [`server/strike.ts`](../../server/strike.ts), delete `match.phase !== "roaming" ||`. A test shows a bird being dragged under in the middle of a meeting.

While people vote, everyone sees who has voted but not for whom. What a bird says is shown with `textContent`, so nobody can send a message that runs as code in your page.

### Step 6: Winning

[`server/winning.ts`](../../server/winning.ts) looks once per tick. The other way is to check after every strike, vote, job and lost connection, and then to forget one. It is the only moment when everyone learns every role.

### Step 7: Practice birds

[`scripts/brain.ts`](../../scripts/brain.ts) plays with the same messages as a browser, so it cannot cheat. It finds its way, works, hunts, lies and votes. The birds do two jobs for us:

- **They fill a room,** so one person can play.
- **They test the whole game.** Eight matches run in a few seconds, and each has to end with a winner.

They also balanced the game. With one fixed rest between strikes, Wreckers won 38 of 40 matches with four birds and 34 of 40 with eight. Now a small crew gets a longer rest, and in our runs of 60 matches Wreckers won between one in six and six in ten, depending on the size of the room. People play differently, so these are starting values.

### Step 8: Attack it

```sh
npm run cheat
```

The cheat from chapter 4 now also strikes, votes, rings the bell and claims a finished job.

![One door in, one door out](diagrams/01-one-door-in.png)

All of it fails at the same place. [`server/act.ts`](../../server/act.ts) is the only way in, and [`server/view.ts`](../../server/view.ts) the only way out.

## Decisions

| Decision | We chose | We give up |
| --- | --- | --- |
| Jobs | Hold a key at the right place | Small puzzles for each job. The server could not check how well you did them anyway |
| The lamp | Read every 90 seconds | Seeing your work count at once |
| Echoes | Learn no roles | Some fun for whoever is out early |
| After a vote | Nobody learns what the bird was | A moment of relief or horror. It keeps the doubt alive |
| Votes | Final, and shown at the verdict | Changing your mind |
| Talking | Text of 140 letters, one message a second | Voice. Friends can use a call |
| A bird that leaves | Its jobs no longer count | A Keeper who quits makes the lamp easier to feed |

## Not here yet

- **A bird that vanishes gives a strike away.** The server still sends every position to everyone, so a cheat notices at once when one is missing. Chapter 6 sends only what is inside your light, and then vanishing is normal.
- **Sabotage** is chapter 6, too.
- **Reloading the page** still takes you out of a match, until chapter 7. What was said in a meeting is sent once, so a returning player will need it again.

## Editing the diagrams

Open any `.excalidraw` file in [`diagrams/`](diagrams) at [excalidraw.com](https://excalidraw.com).
