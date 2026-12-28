# Chapter 6: Vision and sabotage

The storm is now dark. You see only what your lantern reaches, and the server sends you nothing more. Wreckers can also make things go wrong: they water the oil, or light false fires that lure a ship onto the rocks.

![Two false lights are burning](false-lights.jpg)

## Play it

```sh
npm install
npm run dev
npm run birds -- GAME1 7   # in a second terminal
```

Open <http://localhost:3000/?room=GAME1>. If port 3000 is taken, put `PORT=3006` in front of both commands and open that port.

| Key | What it does |
| --- | --- |
| Hold E | Do a job, or put an emergency right |
| 1 | Water the oil, if you are a Wrecker |
| 2 | Light false fires, if you are a Wrecker |

The other keys are the same as in [chapter 5](../05-core-loop/README.md).

To watch a whole match without playing, run `npm run watch` and open the link it prints. A practice bird plays the bird in your window too, and the terminal tells the story. Reload for another match.

## The rules

- **Light.** A Keeper's lantern reaches 430 units, about a third of the screen's width to each side. A Wrecker's reaches 510. Walls stop it, open doors do not, and furniture is too low to matter.
- **Everyone together.** In the lobby and at a meeting there is no dark. Echoes need no lantern and see everything.
- **Water in the oil.** Every Keeper's light shrinks to 175 units until somebody drains the tank in the oil store. There is no deadline.
- **False lights.** Two fires burn on opposite sides of the island. Unless both are out within 45 seconds, a ship follows them onto the rocks and the Wreckers win.
- **One at a time.** After an emergency, and at the start of a round, Wreckers wait 25 seconds.
- **Meetings.** The bell cannot be rung during an emergency. Finding a lantern still calls a meeting, and that ends the emergency.

## Build it, step by step

Each step is one commit, in this order.

### Step 1: Send only what a lantern reaches

![The dark is only paint](diagrams/01-the-dark-is-only-paint.png)

The tempting way is to draw darkness on the screen. It looks finished, and anyone who can edit a web page can remove it. So we begin on the server, before anything is dark.

![May you see this bird?](diagrams/02-may-you-see-this-bird.png)

[`server/view.ts`](../../server/view.ts) has been the only way out since chapter 2, so the rule needs one new function there. [`shared/light.ts`](../../shared/light.ts) answers the question itself: it treats every wall as a line, and checks whether the way from you to the other bird crosses one.

This also closes the gap that chapter 5 left open:

![A strike in the dark](diagrams/03-a-strike-in-the-dark.png)

Dropped lanterns follow the same rule. You have to walk up to one to find it.

**Break it on camera.** In [`server/view.ts`](../../server/view.ts), delete the line with `!reaches(viewer, match, player)`. The game looks exactly the same, but `npm test` fails, and so does `npm run cheat`.

### Step 2: Draw the dark

The browser uses the same file to find the outline of your light. It sends out rays in all directions, and two extra ones past both ends of every wall, because that is where the edge jumps. A test checks that the outline ends exactly where the server's light ends.

![The dark, and the same moment without it](lift-the-dark.jpg)

Open the game with `&lab` at the end of the link and untick **Draw the dark**. The dark is gone, and no more birds appear. The panel on the right shows why: they were never sent.

One more thing had to change. The splash of a strike used to play when a lantern first appeared. Now that also happens when you walk up to an old one, so it plays only if you saw the bird a moment before.

### Step 3: Emergencies on the server

![The life of an emergency](diagrams/04-the-life-of-an-emergency.png)

[`server/sabotage.ts`](../../server/sabotage.ts) sets them off and ends them. Three details are worth showing:

- **Water in the oil is one line.** `lightReach` returns a smaller number, and both the server's messages and the picture follow.
- **Fixing is ordinary work.** You hold E and the server keeps the time, just like for a job.
- **Losing to the ship is one more line in [`server/winning.ts`](../../server/winning.ts),** the place that already decides every match.

Everyone hears about an emergency, and nobody is told who began it. A test lets each Wrecker begin one and compares what a Keeper receives.

**Break it on camera.** In [`server/jobs.ts`](../../server/jobs.ts), let Echoes help: replace `player.alive ? fixWithinReach(player, match.emergency) : -1` with `fixWithinReach(player, match.emergency)`. It sounds friendly, and a test fails. If a fire goes out with nobody near it, the living know that somebody is dead.

### Step 4: Show the emergencies

![Water in the oil](water-in-the-oil.jpg)

The warning says what is wrong, where to go and how long there is. Its ship moves with the server's clock. The fires glow through the dark, because a false light that nobody can see would lure no ships.

### Step 5: Practice birds in the dark

The birds get the same messages as you, so on the day the server stopped sending far-away lanterns, they forgot where those were. Now they remember what they have seen, like you do.

They also cause trouble and run to fix it, and they showed us that the dark helps the Wreckers. With seven birds, Wreckers won 34 of 40 matches. With a longer rest between strikes they won between 26% and 55%, depending on the size of the room, in 50 or 60 matches for each size. People play differently, so these are starting values.

### Step 6: Attack it

```sh
npm run cheat
```

The cheat now also tries to light a false fire. Then it lifts the dark and compares every place it was sent with its own light. None is outside.

## Decisions

| Decision | We chose | We give up |
| --- | --- | --- |
| Who works out the light | The server for the truth, the browser again for the picture | A little work done twice |
| The edge of the light | Exact on the server, soft on the screen | A bird at the edge can appear a moment late on a slow connection |
| Walls | Lines, checked for every pair | Speed we do not need: a full room takes less than a tenth of a millisecond |
| Wreckers see further | Yes, by about a fifth | Some fairness. A Wrecker who reacts to something far away gives themselves away |
| The island in the dark | Dim, but visible | Some mystery. The map is in every browser anyway, so hiding it would protect nothing |
| Who can fix things | Anyone alive, Wreckers too | Echoes have less to do |
| Two false lights | Always on opposite sides | One brave bird cannot always save everyone alone |

Less to see is also less to send: in the test match with ten birds, each player receives 5.8 KB a second, down from about 9 in chapter 5.

## Not here yet

- **Reloading the page** still takes you out of a match. That is chapter 7.
- **Friends on a phone call** can still tell each other what they see. No server can stop that.

## Editing the diagrams

Open any `.excalidraw` file in [`diagrams/`](diagrams) at [excalidraw.com](https://excalidraw.com).
