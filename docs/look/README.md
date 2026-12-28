# The screens: lobby, roles, meetings and the end

The birds and the island had their own style, but the page around them did not. This step gives every screen the look of the same stormy night.

![The lobby](lobby.jpg)

## Each colour has one job

The values sit at the top of [`client/style.css`](../../client/style.css), and painted text uses the same ones from [`client/art/brush.ts`](../../client/art/brush.ts).

| Colour | Its job |
| --- | --- |
| Storm greens | Surfaces |
| Foam | Text on them |
| Lamp yellow | Light: the lamp, you, and what to do next |
| Violet | Wreckers |
| Red | Danger, such as a lantern you found |

A rule like this makes most choices for you. When a new button needs a colour, ask what it means and not what looks nice.

## The lobby is a place

- **The page puts its text into the light.** [`client/art/jetty.ts`](../../client/art/jetty.ts) paints the beam as one flat shape, because text on a soft glow is hard to read.
- **The names are part of the page, the birds are paint.** [`client/row.ts`](../../client/row.ts) asks the browser where each name is and puts the bird above it. The layout stays in the style sheet, and a screen reader can read the names.
- **The lamp gets brighter with every bird** until there are enough to start.
- **One button stands out.** While birds are missing it is "Copy invite link". Then it is "Start the match".
- **Signal flags spell the room code** ([`client/art/flags.ts`](../../client/art/flags.ts)). The letters below stay the thing to read.

Press a movement key and the island appears, with the lobby as a small bar.

![The other screens](screens.jpg)

## Colour is never the only sign

- Birds differ in shape, size, beak and name. We checked the lobby with three kinds of colour blindness and in grey.
- Votes used to be stones in the colour of a coat. Now they are the heads of the birds that cast them.
- Text has a contrast of at least 4.5 to 1. The lowest is white on red, at 4.7.
- A bird looks the same whatever its role. Only the end screen, when everyone may know, labels the Wreckers.
- People who ask their computer for less motion get still pictures.

## Fonts

Bagel Fat One for titles and Figtree for text. Both have the SIL Open Font License, and the licences are in [`client/fonts`](../../client/fonts). We serve them ourselves, so the game needs no other website.
