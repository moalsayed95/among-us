# Chapter 3: Smooth movement

With a 150 ms round trip, your own bird now moves about 20 ms after you press a key. It took about 200 ms before. Other birds glide where they used to jump 20 times a second. The network is as slow as ever. We only hide it better.

[Watch the before and after (9 seconds)](before-and-after.mp4)

## Run it

```sh
npm install
npm run dev
```

Open <http://localhost:3000/?lab>. If port 3000 is taken, use `PORT=3001 npm run dev` and open that port. `?lab` adds a panel to the normal game:

![The lab panel above the island](the-lab.png)

| Control | What it shows |
| --- | --- |
| Round trip, Jitter | A slow or uneven network, in both directions |
| Prediction, Interpolation | Switch each one off to see the problem it solves |
| Show the server's position | A dashed ring where the server last said you were |
| Cheat: jump ahead | Moves your bird in your browser only, and the server pulls it back |

**To film it:** press **Copy invite link**, open the link in a second window, and put the windows side by side. Untick both boxes in both windows and walk around. Then tick **Prediction** and watch your own bird, tick **Interpolation** and watch the other one.

## Build it, step by step

Each step is one commit, in this order.

### Step 1: Make the network slow on purpose

You cannot fix what you cannot see, and on one laptop there is almost no delay. [`client/network.ts`](../../client/network.ts) holds every message back, in both directions. Messages stay in order, because a WebSocket never lets a later one overtake.

![Where the wait goes](diagrams/01-where-the-wait-goes.png)

### Step 2: Give the island walls, rocks and houses

[`shared/world.ts`](../../shared/world.ts) now describes everything solid, and `move` keeps birds out of it. Two ideas keep it short:

- **Grow the obstacle, shrink the bird.** Make each obstacle bigger by the size of a bird, and the bird can be a single point.
- **Move first, then push out.** Only the part of the step that goes into the wall is lost, so birds slide along walls and do not stick.

One test lets a bird wander for 200,000 steps and checks that it never ends up inside anything.

### Step 3: Number every step

![The server decides how fast time passes](diagrams/03-the-server-keeps-time.png)

In chapter 2 the browser said which keys changed, and the server guessed for how long they were held. The browser and the server could never agree exactly on where a bird was. Now the browser sends one numbered step for each 50 ms of walking, and the server does exactly those steps.

This opens a door for cheats: send more steps, walk faster. So in [`server/match.ts`](../../server/match.ts) each player has an allowance that fills by about one step per tick. A late network can catch up on half a second. Someone who sends ten times too many steps gains at most 5% over time.

Our own clock had to improve too. `setInterval` runs a little late each time and the lateness adds up, so the room now aims each tick at the time it should have happened.

### Step 4: Move your own bird at once

The browser runs the same `move` as the server, so it already knows what the answer will be. [`client/predict.ts`](../../client/predict.ts) walks the bird right away. This is why the movement code has been in `shared/` since chapter 2.

### Step 5: Let the server correct the prediction

![The server answers with old news](diagrams/02-redo-the-newer-steps.png)

A snapshot says "after step 7 you were here", but you are already at step 10. Going back to that place would pull the bird backwards 20 times a second. So the browser starts from the server's place and redoes steps 8, 9 and 10. Usually it lands exactly where the bird already is.

When it does not, the server wins, and the difference fades over about 0.1 seconds. Press **Cheat: jump ahead** to see it.

### Step 6: Glide everyone else between snapshots

![Two clocks in one picture](diagrams/04-two-clocks-in-one-picture.png)

You know your own keys, but not your friend's, so predicting friends means guessing and being wrong at every turn. [`client/interpolate.ts`](../../client/interpolate.ts) shows them 100 ms in the past, where both ends of every move are known.

### Step 7: Prove it

[`test/simulate.ts`](../../test/simulate.ts) plays two browsers and a server on a pretend clock, using the real game code. [`test/smooth.test.ts`](../../test/smooth.test.ts) then checks the promise at 150 ms.

We also measured two real Chromium windows and the real server, with 150 ms round trip and 20 ms jitter:

| | Before | After |
| --- | --- | --- |
| Key press to your bird moving | 206 ms | 20 ms |
| Frames in which a walking bird stood still | 67% | 0% |
| Biggest jump of another bird in one frame | 13.0 units | 5.2 units |

At 60 frames a second, a perfectly even walk is 4.3 units per frame. These are single runs on one machine, so expect slightly different numbers.

## Decisions

| Decision | We chose | We give up |
| --- | --- | --- |
| Your own bird | Predict, then correct | Simplicity: the movement code must be the same on both sides |
| Other birds | Show them 100 ms in the past | You see friends a little later than they are |
| A late snapshot | Birds wait at the last known place | Guessing ahead, which hides longer gaps but overshoots at every turn |
| Sending input | One message per step while walking, none while standing | About 2 KB/s up per walking player, before network overhead |
| Late steps | Catch up on at most half a second | After a longer freeze, your bird is pulled back |
| Birds meeting birds | They walk through each other | Bodies that block doors, which prediction handles badly |
| Step length | 50 ms, the same as a tick | A bird finishes its step, up to 50 ms, before it stops or turns |

The 100 ms matters again in the core loop, because "close enough to strike" is judged by the server, not by what you see. Chapter 1 chose no rewinding for this, and playtests will tell us if that feels fair.

## Editing the diagrams

Open any `.excalidraw` file in [`diagrams/`](diagrams) at [excalidraw.com](https://excalidraw.com).
