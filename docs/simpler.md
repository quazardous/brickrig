# Is it simpler than LDraw?

For articulated models: yes, by a lot, where the exact bricks do not matter. Where every
piece must be the right one, a file is no shorter; it is easier to change, and there is
nothing to compute.

## Counted

Comments left out; for LDraw, only the lines that place a piece.

| Model | brickrig: lines | characters | numbers | LDraw: lines | characters | numbers |
|---|---|---|---|---|---|---|
| Scorpion 7269, every piece the same | 141 | 1926 | 60 | 37 | 2054 | 481 |
| Robot 7910, every piece the same | 132 | 1741 | 48 | 25 | 1271 | 325 |
| Scorpion, simply | 68 | 815 | 18 | 27 | 1736 | 351 |
| Ant | 65 | 851 | 20 | 41 | 2328 | 533 |
| Crab | 74 | 880 | 24 | 30 | 1900 | 390 |
| Walker | 66 | 660 | 11 | 19 | 1030 | 247 |

The numbers of LDraw are positions and matrices such as `-0.612 -0.354 -0.707`; those of
brickrig are angles and part numbers such as `30`.

## Changed

| To… | brickrig | LDraw |
|---|---|---|
| raise the scorpion's tail | 1 number | 6 lines, up to 12 numbers each |
| bend all its knees | 1 or 2 numbers | 6 lines |
| add a pair of legs to the ant | 1 mark | 6 parts, each piece placed |
| add a piece in the middle of a segment | redraw its rows, all that follows moves | that, and all that follows, by hand |

And LDraw does not say what turns, about what, and how far.

## Where it is not simpler

- **Exact sets.** One letter a piece and a legend of 20 lines: the robot takes more characters
  than its LDraw file.
- **Sideways building.** The robot's torso is drawn lying down, then lifted. It works; it takes
  some thought.
- **Hinges placed exactly** need `o` and small `pivot` and `shift` values, that come from the
  geometry of the pieces. Leave them out if a tenth of a stud does not matter.
- **Mouse in hand**, a CAD program such as LeoCAD or Studio beats any text.
- **Real connections** are not checked: LDraw does not either, but its editors can.

These counts tell the size, not how easy it is to learn. Tell us where you got stuck.
