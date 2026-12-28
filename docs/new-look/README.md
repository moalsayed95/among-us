# The new look: birds and island

You now look down on Merrow Rock from above, and the camera follows your bird. The island has six rooms, a storm bell, tide pools and a signal mast. Everything is drawn by code, so there are no image files to load.

![The whole island](island.jpg)

## One file describes the island

[`shared/map.ts`](../../shared/map.ts) holds the footprint of every wall, rock and barrel. The server uses it for collisions and the browser uses it for drawing, so what you see is what you bump into.

- **A room is a floor plus doors.** `wallsOf` turns that into walls, so moving a door means changing one number.
- **The lighthouse is a new shape:** a round wall with doors, handled in [`shared/world.ts`](../../shared/world.ts).
- **The tests walk the island.** They check that every room can be reached, every door can be walked through, no bird gets stuck, and no step ends up behind a wall.

## How one frame is drawn

[`client/draw.ts`](../../client/draw.ts) paints in this order:

1. **The ground.** It never changes, so it is painted once into one big picture. Each frame only copies the visible part.
2. **Birds and everything that stands up,** from the furthest to the nearest. That is why you can walk behind a barrel.
3. **The night.** A small dark picture with bright spots is multiplied with the scene. Light has soft edges, so a sixth of the size is enough.
4. **Rain and names.** Names come last, so darkness and walls never hide them.

![The lamp room](lamp-room.jpg)

## Ten birds, one drawing

![All ten birds, seen from five sides](birds.jpg)

A bird is a few points in 3D: beak, eyes, feet and wings. We turn the points and then flatten them. One description therefore covers every direction, and birds turn smoothly. The code is in [`client/art/bird.ts`](../../client/art/bird.ts).

Coat, body and beak all differ, so players do not have to rely on colour alone. Steps follow the distance walked and not the time, so feet do not slide.

## Decisions

| Decision | We chose | We give up |
| --- | --- | --- |
| Pictures | Drawn by code | The detail a hand-painted image could have |
| Walls | Cut open: tall at the back, low elsewhere | Buildings with roofs |
| Big screens | Everyone sees at most 1360 by 765 units | A wider view on a wide monitor, which would be unfair |
| Sharpness | The ground is painted at 16 million pixels, about the most an iPhone allows for one canvas | Some sharpness on very large screens |

## Not here yet

- Objects such as the lamp and the oil pump are places for jobs, but the jobs arrive in chapter 5.
- The light is only a mood. Every player's position is still sent to everyone, and chapter 6 limits what you can see.
- There is no sound yet.
