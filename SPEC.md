# brickrig 0.1

A plain-text syntax for **articulated brick models**: creatures, robots, machines.
You draw rigid parts, layer by layer, and say how they hold on to each other and how they
turn. There is not one coordinate to work out.

Status: draft. Anything may change before 1.0.

## 1. The file

- UTF-8 text, extension `.brickrig`. Spaces, no tabs.
- `;` starts a comment.
- A line that is not indented opens a block: `model`, `variant`, `part` or `move`. Indented lines
  belong to it.
- The first line gives the version: `brickrig 0.1`.

## 2. Frame and units

- The unit is the **stud**. A brick is 1.2 studs high (`=`), a plate 0.4 (`-`).
- **x** goes to the right *of the drawing*, **y** up, **z** to the front.
- Rows are drawn from back to front, seen from above: the front is at the bottom of the
  text, so the model looks at you.
- "Right" is always the right of the drawing. That is the creature's own left. Draw the right
  side only, and never think of the other: its angles are mirrored too.

```
          back
        .######.
  left  .######.  right       limbs go from here:  @##
        .#E##E.               from the left side, they go through it
          front               eyes on the last row
```
- Angles are in degrees.

## 3. `model`

```
model ant
  title "Ant"
  gait tripod
  color black
  E: 98138
```

| Line | Meaning |
|---|---|
| `check NAME LEVEL, …` | how loud a check is (section 9); in a part, for that part |
| `gait NAME` | how it walks, a hint: `biped`, `trot`, `tripod`, `wave`, `crawl`, `hover`… |
| `color COLOR` | of all that has no other (section 7) |
| `bricks N` or `bricks MIN..MAX` | what it is to be worth in 1x1 bricks: the reader tells when it is not |
| `gap N` | studs left between a part and its parent, for all parts that have a joint (section 4) |
| `level N` | how likely it is to be, 0 to 4 (section 9). 1 by default: **what real bricks could not do is fine** |
| `profile NAME` | what it is for: `game`, `set`, or one of the program that reads it (section 9) |
| `X: …` | legend for all parts (section 6) |
| any other word | free information, kept as text (`title`, `author`, `speed`…) |

## 4. `part`

```
part NAME [on PARENT MARK[:VARIANT…]…] [mirror] [left | right] [by HOLD]
```

- The first part is the root: it is on nothing. The others are on a part given before.
- `on thorax 1 2 3` puts one copy on each mark.
- `mirror` adds a left copy to each right one. Draw the right one only. It is mirrored about
  the middle of its parent, as that is drawn: two legs on a body, or two claws on each arm.
- A part goes on **every copy** of its parent: one `femur on coxa 1` makes six femurs if
  there are six coxas.
- `left` or `right` keeps the copies of that side only, still drawn as the right one. So a
  fiddler crab has one mirrored arm and two claws: `part big on arm 1 right` and
  `part small on arm 1 left`.
- `by HOLD` tells what holds it, and so how many ways it could turn if it were real. Only
  level 4 looks at it: leave it out below.
  `studs` 0 · `stud` 1 · `pin` 1 · `hinge` 1 · `clip` 1 (about the bar) · `ball` 3.
  Without it, the host chooses.

Lines of a part, before its drawing:

| Line | Meaning |
|---|---|
| `role NAME` | what it is for animation, a hint: `leg`, `arm`, `head`, `jaw`, `tail`, `wing`, `antenna`… |
| `color COLOR` | of all that has no other in this part (section 7) |
| `swing`, `lift`, `twist` | joints (section 5) |
| `shift DIR N [DIR N…]` | moves the part, in studs, from where its `@` puts it |
| `pivot DIR N [DIR N…]` | moves its turning point only |
| `use VARIANT…` | variants for all its copies (below) |
| `gap N` | studs left between it and its parent, rather than what the model says |
| `X: …` | legend for this part (section 6) |

### The drawing

Each layer opens with its height, `=` (brick) or `-` (plate), then its rows. Layers go from
the ground up and share their top left corner. Missing cells are empty.

| Cell | Meaning |
|---|---|
| `.` | empty |
| `#` | filled; the host chooses the bricks |
| `1` … `9` | filled, and a **mark** other parts hold on to. The same mark on several cells of a layer: their middle |
| `@` | **not** part of it: the cell of the parent it holds on to |
| `o` | **not** part of it: where it turns, when that is not against its parent |
| a letter | what the legend says (section 6) |

### Holding on

- `@` lies on the mark of the parent, middle on middle. If the part starts above or below
  its `@`, it lies against that face of the mark, whatever the heights: the `@` may be on a
  plate layer and the mark on a brick one. Seen from the side:

```
  drawn:   -  @        gives:   [####]    the part, on the = layer
           =  ##                [mark]    of the parent, a brick or a plate
```

- The **way** a part goes is the side of its `@` it starts on: right, left, front, back, up or
  down. Where it touches its `@` on several sides, or not at all, it is the side most of it
  is on.
- It turns about the middle of the face between its `@` and itself; or, with an `o`, about the
  middle of that cell. `@oAA` is a hinge plate: real ones turn one cell off their end.

- Parts need not touch. With `gap 0.4`, a part starts 0.4 studs further from its parent, and
  turns about the middle of that space. Small gaps, up to half a stud, look fine, keep a model from being huddled,
  and leave room to bend. It is not drawn, and does nothing where there is an `o`, which is a
  gap of one stud already.

So a limb is drawn stretched out: `@##1` is a limb to the right, held on its left, two
bricks and a mark for the next one.

### Variants

Copies of a part are all alike, until a **variant** tells some of them apart. It is a named
block, given to a mark: legs that open like a fan are one part and two variants.

```
variant front
  aim 30
  tibia lift rest -60
variant back
  aim -30

part femur on body 1:back 2 3:front mirror
```

- `on body 1:back 3:front` gives a variant to what is on that mark; `use front`, a line of the part, to all
  its copies. Several: `1:back:long`, `use back long`. Of two that set the same thing, the last.
- A variant sets `aim N`, how much it is turned about its mark, as a `swing` would; `shift DIR N…`,
  more than its part has; and joints: `lift rest 20`, or anew: `lift -80..0 rest -60`.
- After the name of a part, a line is for what hangs on it, however far down: `tibia lift rest -60`.
- Mirrored copies take the variants of their mark, mirrored.

## 5. Joints

```
swing -35..35
lift 0..70 rest 45
lift -90..90 step 22.5
lift 0|45|90
lift 30
twist *
```

| Written | The angle may be |
|---|---|
| `MIN..MAX` | anything between |
| `MIN..MAX step N` | anything between, by clicks of N from 0 |
| `A\|B\|C` | one of these |
| `A` | this: a fixed tilt |
| `*` | anything |

`rest N` is the angle at rest: 0 if left out, or the nearest limit, or the first of the list.
A part has at most one of each joint; one without a joint is rigid.

| Joint | Turns about | Positive |
|---|---|---|
| `swing` | the vertical | clockwise as drawn: a limb on the right goes to the front |
| `lift` | the horizontal across its way | its far end goes up; for a part that goes up or down, to the front |
| `twist` | its own way | right-handed, seen along it |

- Angles are from the parent, not from the ground.
- Together: `swing` outermost, then `lift`, then `twist`.
- The left copy of a mirrored part takes the same angles, mirrored.

## 6. Legend: what may be where

Nothing has to be said: `#` is whatever the host likes. The legend is for what matters.

```
K: 15070 points front                      ; this piece
B: 3001|3003 color red|yellow              ; one of these, in one of these colors
#: 3001|3003|* color black                 ; free cells: these rather, any other if need be
R: * color red                             ; free cells, but red
S: 4070 studs right|left points front      ; sideways, either way
D: 6141 turn 0|45                          ; may be turned by half a quarter
D: 6141 turn *                             ; or any way
1: K                                       ; mark 1 is one of K's cells
2: aim 45                                  ; what goes on mark 2 is aimed 45 degrees off
```

A legend is `X: [NAMES] [WORD VALUE…]`. It stands in the `model` (all parts) or in a part (that
one). `X` is a letter but `o`, a digit, or `#`.

**Choices.** `A|B|C` is one of these, the first preferred; `*` is any. A list without `*` is
binding.

| Word | Meaning |
|---|---|
| NAMES | LDraw part numbers, or words the host knows (`eye`) |
| `color` | section 7 |
| `points DIR` | where the front of the piece looks (in LDraw, -z). Default `front` |
| `studs DIR` | where its studs look (in LDraw, -y). Default `up`. With `front` or `back`, `points` is `down` by default |
| `turn ANGLE` | turned about its studs: angles, `A..B` or `*`. Positive is clockwise, seen from its studs |
| `shift DIR N…` | off its cells, in studs |
| `aim ANGLE` | for a mark: what holds on to it is turned about the vertical, as by `swing` |

- `DIR`: `right`, `left`, `up`, `down`, `front`, `back`. `points` and `studs` must be square.
- Cells of one letter that touch are **one** piece, over several layers too. For two pieces
  side by side, use two letters. Letters that are `*` are free cells.
- The LDraw origin of the piece is put in the middle of the face its studs look out of. For
  the few that have it elsewhere (slopes, mostly), use `shift`.
- On a left copy, a piece is never mirrored: it is turned to look mirrored, and one that comes
  in two hands (wedges) is changed for the other.

## 7. Colors

An LDraw code (`4`), its name in small letters (`red`, `dark_bluish_grey`, `trans_red`),
`#c91a09`, or a word the host knows (`team`). Lists and `*` as above.
The color of a cell is that of its legend, or of its part, or of the model, or the host's.

## 8. `move`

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
- To look at a pose, write a move with one key (`move ready`, then `0 arm swing 30`) and ask for its
  picture: `brickrig svg crab.brickrig ready`; or a moment of any: `brickrig svg crab.brickrig attack 0.3`.
- `event NAME` tells the host something happens. `rest` brings all joints back.
- A joint keeps its angle until its next key. How it goes from one to the next is up to the
  host.

## 9. What a reader checks

**Errors**, the model cannot be placed: unknown part, mark, letter or joint; no `@`, or no
telling which way the part goes from it; `rest` or a key out of its limits.

**Checks**, as a linter's rules: it reads, but may not be what was meant, or could not be. Each has a
name, and is `off`, `warn` or `error` (the reader then fails).

### Levels

How likely the model is asked to be. Each level adds its checks to those below, as warnings.

| Level | The model | Check | Tells of |
|---|---|---|---|
| 0 | reads | | |
| 1 | is a creature, **the default** | `unused-variant` | a line of a variant that changes nothing |
| | | `unfilled` | cells that cannot be filled with what they may be |
| | | `bricks` | a model that is not worth its `bricks` |
| | | `word` | a role, a gait or an event the profile does not know |
| | | `profile` | a profile the reader does not have |
| 2 | is tidy | `unused-mark` | a mark nothing holds on to |
| | | `through` | a part that goes, for more than half of it, through the one it holds on to |
| | | `overlap` | parts into one another at rest |
| | | `feet` | feet off the ground, or something lower than the feet |
| 3 | holds in one piece | `apart` | cells that do not touch the rest of their part |
| | | `no-left` | nothing on the left for a mirrored part to hold on to |
| 4 | could be built | `hold` | more joints than its `HOLD` allows |

Level 1 is for creative rigs: what looks alive goes before what could be clicked together.
[A chunky crab](examples/chunky-crab.brickrig) is what it is made for:

- the body is a thick block, more than half of all the bricks;
- limbs are short, and **sunk into the body**: they are held deep inside it, and only their ends show;
- what matters is big: claws two by two, up in front;
- a small gap, 0.2, between what bends;
- limbs are not parallel: a variant opens them like a fan.

### One by one

`check` sets some apart from the level, for the model or, among the lines of a part, for that part:

```
model robot
  level 2
  check through off, unused-mark error
part leg on body 1 mirror
  check overlap off
```

### Profiles

What a kind of program asks of models, and the words it knows. Two come with the reader:

- `game`: level 1, a gap of 0.2; the roles and gaits of this page.
- `set`: level 4, no gap: a model for real bricks.

A program has its own, in a text of the same kind:

```
profile mygame
  level 2
  gap 0.3
  bricks 30..120
  check through off
  knows role body leg arm jaw
  knows gait trot crawl
  knows event hit
```

The line of a part goes before that of the model, that goes before the profile, that goes before the level.

## 10. The resolved model (JSON)

What hosts read, if they would rather not parse the text. All in studs.

```
{ brickrig, name, info, gait, level, profile, bricks,
  parts: [ { id, part, suffix, parent, mark, aim, flipped, role, by,
             variants,       the names of its own, and of those above it
             pivot,          where it turns, in the frame of its parent
             joints: [ { kind, min, max, only, step, rest, axis } ],
             cells:  [ { at, size, only, color } ],
             pieces: [ { name, points, studs, turn, shift, color, at, size } ],
             frame, matrix } ],
  moves: [ { name, seconds, keys: [ { at, set, rest, events } ] } ] }
```

- Parents come before their children. The frame of a part is its turning point, with the
  axes of the drawing; that of the root, the middle of its base.
- `matrix` places the part at rest in the model, its lowest point on the ground; `frame` is
  the same before its joints turn. Three rows of four numbers. They mirror (determinant -1)
  where `flipped`.
- To pose a part: `frame = parent.matrix × [mirror if this copy is an L one] × move(pivot) ×
  aim`, `matrix = frame × swing × lift × twist`, each a turn about its `axis`, right-handed.
- `only`, `name`, `points`, `studs`, `turn` and `color` are lists, the first preferred.

## 11. Not in 0.1

Pistons and slides, closed loops, flexible parts, joints that drive one another, collision
while moving, checks of pieces against their real connection points.
