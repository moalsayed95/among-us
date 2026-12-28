# Wrecklight

An original multiplayer social deduction game set on a stormy lighthouse island, built step by step in a video series about system design and full-stack engineering.

## Chapters

1. [System design](docs/01-system-design/README.md)
2. [Two players moving online](docs/02-two-players-online/README.md)
3. [Smooth movement](docs/03-smooth-movement/README.md)
4. [Secret roles](docs/04-secret-roles/README.md)
5. [The core loop](docs/05-core-loop/README.md)
6. [Vision and sabotage](docs/06-vision-and-sabotage/README.md)
7. [Reconnects, tests and scaling](docs/07-reconnects-tests-scaling/README.md)

Between chapters: [The new look](docs/new-look/README.md), [The screens](docs/look/README.md)

## Run it

```sh
npm install
npm run dev
```

Then open <http://localhost:3000>. To play alone, fill a room with practice birds: `npm run birds -- GAME1 7`, and open <http://localhost:3000/?room=GAME1>.
