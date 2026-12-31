# brickrig 0.1

A plain-text syntax for **articulated brick models**: creatures, robots, machines.
You draw rigid parts, layer by layer, and say how they hold on to each other and how they
turn. There is not one coordinate to work out.

Status: draft. Anything may change before 1.0.

## 1. The file

- UTF-8 text, extension `.brickrig`. Spaces, no tabs.
- `;` starts a comment.
- A line that is not indented opens a block: `model`, `part` or `move`. Indented lines
  belong to it.
- The first line gives the version: `brickrig 0.1`.

## 2. Frame and units

- The unit is the **stud**. A brick is 1.2 studs high (`=`), a plate 0.4 (`-`).
- **x** goes to the right *of the drawing*, **y** up, **z** to the front.
- Rows are drawn from back to front, seen from above: the front is at the bottom of the
  text, so the model looks at you.
- "Right" is always the right of the drawing. That is the creature's own left.
- Angles are in degrees.

## 3. `model`

```
model ant
  title "Ant"
  gait tripod
  E: 98138
```

| Line | Meaning |
|---|---|
| `gait NAME` | how it walks, a hint: `biped`, `trot`, `tripod`, `wave`, `crawl`, `hover`… |
| `X: PIECE …` | legend for all parts (section 6) |
| any other word | free information, kept as text (`title`, `author`, `speed`…) |

## 4. `part`

```
part NAME [on PARENT MARK…] [mirror] [by HOLD]
```

- The first part is the root: it is on nothing. The others are on a part given before.
- `on thorax 1 2 3` puts one copy on each mark.
- `mirror` adds a left copy to each right one. Draw the right one only. The parent must lie
  in the middle of the model.
- A part goes on **every copy** of its parent: one `femur on coxa 1` makes six femurs if
  there are six coxas.
- `by HOLD` tells what holds it, and so how many ways it can turn:
  `studs` 0 · `stud` 1 · `pin` 1 · `hinge` 1 · `clip` 1 (about the bar) · `ball` 3.
  Without it, the host chooses.

Lines of a part, before its drawing:

| Line | Meaning |
|---|---|
| `role NAME` | what it is for animation, a hint: `leg`, `arm`, `head`, `jaw`, `tail`, `wing`, `antenna`… |
| `color N` | LDraw colour code |
| `swing`, `lift`, `twist` | joints (section 5) |

### The drawing

Each layer opens with its height, `=` (brick) or `-` (plate), then its rows. Layers go from
the ground up and share their top left corner. Missing cells are empty.

| Cell | Meaning |
|---|---|
| `.` | empty |
| `#` | filled; the host chooses the bricks |
| `1` … `9` | filled, and a **mark** other parts hold on to. The same mark on several cells of a layer: their middle |
| `@` | **not** part of it: the cell of the parent it holds on to |
| a letter | a given piece (section 6) |

### Holding on

- `@` lies on the mark of the parent, middle on middle. If the part starts above or below
  its `@`, it lies against that face of the mark, whatever the heights.
- The part must start on one side of its `@` only. That side is the **way** it goes: right,
  left, front, back, up or down.
- It turns about the middle of the face between its `@` and itself.

So a limb is drawn stretched out: `@##1` is a limb to the right, held on its left, two
bricks and a mark for the next one.

## 5. Joints

```
swing -35..35
lift 0..70 rest 45
lift 30
```

`MIN..MAX`, and `rest`, the angle at rest (0 if left out, or the nearest limit). A single
angle is a fixed tilt. A part has at most one of each; one without a joint is rigid.

| Joint | Turns about | Positive |
|---|---|---|
| `swing` | the vertical | clockwise as drawn: a limb on the right goes to the front |
| `lift` | the horizontal across its way | its far end goes up; for a part that goes up or down, to the front |
| `twist` | its own way | right-handed, seen along it |

- Angles are from the parent, not from the ground.
- Together: `swing` outermost, then `lift`, then `twist`.
- The left copy of a mirrored part takes the same angles, mirrored.

## 6. Pieces

```
K: 15070 points front
S: 4070 studs up points right color 4
```

- A legend stands in the `model` (all parts) or in a part (that one).
- The name is an **LDraw part number**, or a word the host knows (`eye`).
- `points DIR`: where the front of the piece looks (in LDraw, -z). Default `front`.
- `studs DIR`: where its studs look (in LDraw, -y). Default `up`. This is how a piece is
  built sideways. With `studs front` or `back`, `points` is `down` by default.
- `DIR`: `right`, `left`, `up`, `down`, `front`, `back`. The two must be square.
- Cells of one letter that touch are **one** piece. For two pieces side by side, use two
  letters.
- The origin of the piece is in the middle of the face its studs look out of.
- A mark can have a legend too: `7: 2555` is a mark on a tile with a clip.
- On the left copy of a mirrored part, the piece is turned to mirror its place, never
  mirrored itself.

## 7. `move`

```
move bite 0.8s
  0     jaw swing 0
  0.4   jaw swing 40, head lift 20
  0.5   event hit
  1     rest
```

- Keys go from 0 to 1, over that many seconds (1 if left out).
- `PART JOINT ANGLE` sets a joint of every copy; `PART:COPY` of one: `coxa:1R`. A copy is
  named after its marks, where there are several, then `R` or `L`.
- `event NAME` tells the host something happens. `rest` brings all joints back.
- A joint keeps its angle until its next key. How it goes from one to the next is up to the
  host.

## 8. What a reader checks

**Errors** — the model cannot be placed: unknown part, mark, letter or joint; no `@`, or one
that touches nothing or several sides; `rest` or a key out of its limits; `mirror` on
a part that is not in the middle.

**Warnings** — it can, but look: a mark nothing holds on to; cells that do not touch the
rest of their part; more free joints than its `HOLD` allows; nothing on the left for a
mirrored part to hold on to; parts into one another at rest; feet that do not reach the
ground, or something lower than the feet.

## 9. The resolved model (JSON)

What hosts read, if they would rather not parse the text. All in studs.

```
{ brickrig, name, info, gait,
  parts: [ { id, part, suffix, parent, mark, flipped, role, by, color,
             pivot,          where it turns, in the frame of its parent
             joints: [ { kind, min, max, rest, axis } ],
             cells:  [ { at, size } ],
             pieces: [ { name, points, studs, color, at, size } ],
             frame, matrix } ],
  moves: [ { name, seconds, keys: [ { at, set, rest, events } ] } ] }
```

- Parents come before their children. The frame of a part is its turning point, with the
  axes of the drawing; that of the root, the middle of its base.
- `matrix` places the part at rest in the model, its lowest point on the ground; `frame` is
  the same before its joints turn. Three rows of four numbers. They mirror (determinant -1)
  where `flipped`.
- To pose a part: `matrix = parent.matrix × move(pivot) × [mirror if this copy is an L one]
  × swing × lift × twist`, each a turn about its `axis`, right-handed.

## 10. Not in 0.1

Pistons and slides, closed loops, flexible parts, joints that drive one another, collision
while moving, checks of pieces against their real connection points.
