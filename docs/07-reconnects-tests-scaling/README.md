# Chapter 7: Reconnects, tests and scaling

A reload used to end the match for you. Now your bird waits, and you get it back with everything you may know. Then we let practice birds play in terrible weather, count how many players one server can carry, and put several servers behind one address.

![The connection is lost, and the bird waits](the-connection-is-lost.jpg)

## Play it

```sh
npm install
npm run dev
npm run birds -- GAME1 7   # in a second terminal
```

Open <http://localhost:3000/?room=GAME1>. If port 3000 is taken, put `PORT=3008` in front of both commands and open that port.

| Try this | What happens |
| --- | --- |
| Reload the page in a match | You are the same bird, in the same place, with the same role and jobs |
| Stop the server with Ctrl+Z, and continue it with `fg` | After 4 seconds the game notices the silence, and later it comes back by itself |
| Add `&lab` to the link and press **Cut the connection for 5 s** | The same, without a terminal |
| Duplicate the tab | The new tab gets the bird, and the old one says so |

## The rules

- **In a match your bird waits 60 seconds.** In the lobby and after a match it waits 10, because others want to begin.
- **It stands still and can be dragged under.** Otherwise pulling out the cable would be the best way to survive.
- **At a meeting everyone sees who has lost the connection.** On the island nobody does: a Wrecker would love to know which bird cannot run.
- **Meetings do not wait.** They have a clock, and it keeps running.

## Build it, step by step

Each step is one commit, in this order. A small commit with repairs follows step 6.

### Step 1: A seat that survives a reload

![The ticket to your seat](diagrams/01-the-ticket-to-your-seat.png)

For the server, a reload is one stranger who leaves and another who arrives. The stranger needs a proof. The id of a bird is no proof, because everyone receives it. So the server makes up a secret of 128 random bits and sends it to that one browser.

Two choices are worth explaining:

- **The secret lives in `sessionStorage`** ([`client/seat.ts`](../../client/seat.ts)). It survives a reload, and every tab has its own. A cookie would be shared by all tabs, so you could not test with two players on one computer. Browsers can also send it along when another website opens a connection to our server.
- **The newest connection wins** ([`server/room.ts`](../../server/room.ts)). After a cable is pulled, the old connection can look healthy to the server for half a minute. Its owner should not have to wait for that.

**A bug to show on camera.** In [`client/main.ts`](../../client/main.ts), replace `new OwnBird(mine, snapshot.lastStep)` with `new OwnBird(mine, 0)`, walk for a few seconds and reload. The bird no longer moves. The page counts its steps from 1 again, and the server ignores steps that it has already done.

### Step 2: Come back without a reload

![Lost and found](diagrams/02-lost-and-found.png)

A cable that is pulled out sends no goodbye, and a browser may not notice for minutes. But our server speaks 20 times a second, so 4 seconds of silence are enough to know ([`client/connection.ts`](../../client/connection.ts)).

The waits between two tries double, up to 5 seconds, and each has a random part. When a server restarts, a thousand browsers would otherwise come back in the same moment.

Codes from 4000 are the server's own words, such as "your bird is in another window". The browser does not try again after those, or two tabs would take the bird from each other forever.

### Step 3: What you get back

![What you get back](diagrams/03-what-you-get-back.png)

Most of this was already done. The status has been a complete one since chapter 5, so a new browser only needs the newest. Speech is different, because it is sent once. So the server writes down each line and **who heard it**.

**Break it on camera.** In [`server/talk.ts`](../../server/talk.ts), replace `heardBy.has(listener.id)` with `true`. It looks harmless, and a test fails: a living bird could reload to read what the Echoes said.

![The Cormorant is away](a-bird-is-away.jpg)

### Step 4: Whole matches in bad weather

```sh
npm test
```

People reload at the worst possible moment, and we cannot think of all of them. So we let chance find them:

- [`test/many-players.test.ts`](../../test/many-players.test.ts) plays eight whole matches on a pretend clock, in about three seconds. Every bird loses its connection every 25 seconds on average. Most return, some never do. The test looks at each of about 200,000 messages: no bird outside the light, no role, no Echo.
- [`test/many-online.test.ts`](../../test/many-online.test.ts) puts 50 players into five rooms over real connections, and cuts ten cables a second.
- [`test/secrets.test.ts`](../../test/secrets.test.ts) now also reloads all the time. A Keeper still receives the same bytes, whoever the Wreckers are.

`npm run cheat` has one new attack: it comes back with the id of every other bird.

### Step 5: How much can one server carry?

```sh
npm run load
```

This adds rooms of ten birds, all walking, until the server falls behind.

| Rooms | Players | Fast laptop (Apple M4 Max) | Slow cloud computer (2.3 GHz) |
| --- | --- | --- | --- |
| 50 | 500 | 100% speed, processor at 40% | 100% speed, processor at 54% |
| 100 | 1,000 | 100%, at 56% | 99.5%, at 106% |
| 150 | 1,500 | 100%, at 59% | **65%**, at 108% |
| 300 | 3,000 | 100%, at 96% | |
| 400 | 4,000 | **80%**, at 107% | |

Each player receives about 3 KB a second. The players ran on the same computer, and each measurement ran once, so run it yourself. The processor can pass 100% because Node does a little work outside its one main thread.

An overloaded server does not crash. Its ticks come late, so the night runs slower for everybody. That is worse than a full server, because it spoils every match. We had guessed a limit of 100 rooms in chapter 2. The slow computer reaches 100 with nothing left to spare, so the limit is now 60.

![Where the time goes](diagrams/04-where-the-time-goes.png)

Measure before you make something faster. We expected the check for light and walls to be the problem. The biggest part is handing each message to the operating system, 20 times a second for every player. Nicer code would not change that much. More processes can, and step 6 shows when they do not.

### Step 6: Several servers behind one address

```sh
npm run harbour -- 3
```

![The harbour](diagrams/05-the-harbour.png)

[`server/harbour.ts`](../../server/harbour.ts) starts ordinary game servers and remembers which one has which room. Neither the browser nor the game server had to learn about it. That is the reward for a decision from chapter 1: a room never talks to another room.

**Break it on camera.** The harbour prints a `kill` command for every dock. Open two rooms and stop the dock of one. That match is over, and its players come back by themselves to a new lobby. The other room notices nothing.

Now the surprise. We measured again on the fast laptop:

| | 300 rooms | 400 rooms | 600 rooms |
| --- | --- | --- | --- |
| One server | 100% speed | 80% | |
| Three servers behind the harbour, `npm run load -- 3` | 100% | 81% | |
| The same three without it, `npm run load -- 3 direct` | 100% | **100%** | 65% |

Three servers behind the harbour carry no more than one alone. The harbour was at 98% of a processor, because handing messages to the network is the expensive part, and it has to do that for everybody. **A new server only helps if you put it where the bottleneck is.** What stopped the direct run at 600 rooms we do not know. The players shared the computer, so it may have been the whole machine.

![The next bottleneck](diagrams/06-the-next-bottleneck.png)

So why keep the harbour? It shows that rooms can live anywhere, it survives the death of a server, and nothing else had to change for it. To carry more players, the design from chapter 1 goes one step further: the browser asks once where its room is, and then connects there directly. `npm run load` can do that, but the game itself cannot yet. On the internet it needs a public address and a certificate for every server, and one server is already enough for thousands of players.

## Decisions

| Decision | We chose | We give up | Change our mind if |
| --- | --- | --- | --- |
| Proof of who you are | A secret per seat, no account | Coming back on another device | We add accounts |
| Two connections, one bird | The newest wins | Nothing we miss | Never |
| A bird without a player | Stays, and can be dragged under | Some bad luck for the player | Players complain about unfair losses |
| Where matches live | Only in memory | A match, when its process dies | Matches get much longer |
| Finding a room | A list in the harbour | The list, if the harbour itself dies | We need more than one harbour |
| Not chosen: a formula from room code to server | No list to keep | | Adding a server would move running rooms |

## What is still missing

- **A new version ends running matches.** With several docks, an old one could finish its matches while new rooms go to a new one.
- **A bird that leaves for good tells everyone.** After 60 seconds it is gone from the crew list, which is part of every status. The others have to learn it at some point.
- **Nothing here is on the internet yet.** Each number comes from a single computer, where the network is not a limit.

## Editing the diagrams

Open any `.excalidraw` file in [`diagrams/`](diagrams) at [excalidraw.com](https://excalidraw.com).
