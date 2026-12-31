# brickrig 0.1

A plain-text syntax for **articulated brick models**: creatures, robots, machines, plants and buildings too.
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
| `rule NAME …` | how loud a rule is, and what it asks for (section 9); in a part, for that part |
| `vary color` | all of it takes the same one of its lists of colors (*Chance*, section 4) |
| `gait NAME` | how it walks, a hint: `biped`, `trot`, `tripod`, `wave`, `crawl`, `hover`… |
| `color COLOR` | of all that has no other (section 7) |
| `gap N` | studs left between a part and its parent, for all parts that have a joint (section 4) |
| `profile NAME…` | which rules it goes by (section 9). `creative` by default: **what real bricks could not do is fine** |
| `X: …` | legend for all parts (section 6) |
| `kind NAME A\|B\|C` | a family of pieces (section 6) |
| any other word | free information, kept as text (`title`, `author`, `speed`…) |

## 4. `part`

```
part NAME [on PARENT MARK[:VARIANT…]…] [xN] [mirror] [left | right] [by HOLD]
```

- The first part is the root: it is on nothing. The others are on a part given before.
- `on thorax 1 2 3` puts one copy on each mark.
- `on body 1 x6` puts six **end to end**: the first on that mark of the body, each other on the
  same mark of the one before. See *What repeats*.
- `mirror` adds a left copy to each right one. Draw the right one only. It is mirrored about
  the middle of its parent, as that is drawn: two legs on a body, or two claws on each arm.
- A part goes on **every copy** of its parent: one `femur on coxa 1` makes six femurs if
  there are six coxas.
- `left` or `right` keeps the copies of that side only, still drawn as the right one. So a
  fiddler crab has one mirrored arm and two claws: `part big on arm 1 right` and
  `part small on arm 1 left`.
- `by HOLD` tells what holds it, and so how many ways it could turn if it were real. Only
  the rule `hold` looks at it: leave it out where you do not go by that one.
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
| `size A..B`, `vary …`, `chance N` | what may differ from one copy to another (below) |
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

### What repeats

Draw it once, say how many times (1 to 200).

| Written | Repeats |
|---|---|
| `= x6` | that layer, one on the other |
| `repeat 2 x4`, after a layer | the last 2 layers drawn, 4 times in all. What was repeated already counts as one |
| `##..## x3` | that row, one behind the other |
| `#(##..*5)#` | what is in the brackets, side by side in the row |
| `part tail on body 1 x6` | the part, end to end |
| `1: aim 0\|90\|180\|270` | what goes on mark 1, all round it (section 6) |

```
part tower                          part wall on tower 1 x4
  = x8                                =
    ##########                          @###1
    ##......## x8                       @###1
    ##########                        = x3
  =                                     .#### x2
    (##.*3)#                          =
    #........#                          ..##. x2
```

- A mark that repeats is a place each time: a part on it goes on every one, by the height, then from
  back to front and left to right. For **one** mark of two cells, write both rows, or both layers, out.
- `@` and `o` are drawn once: a first layer with them, then `= x3` without.
- **End to end**, a part needs, on its far end, the mark it goes on. That mark holds the next one:
  what else goes on it is on the last one only (the tip of a tail, the crown of a palm). What goes on its other
  marks is on each of them. Its angles add up: `lift rest 6` on six of them bends 36 degrees.
- For a motif that goes on from one part to the next, as battlements along a wall, have it whole in
  the middle of the part, half the space on each side: `.##.`, not `#..#`. None is ever cut in two.

### Sizes

A count may go from one to another: `= x2..8`, `repeat 2 x1..5`, `(#*0..3)`, `## x1..4`, `part trunk on foot 1 x2..9`.
Which one is told by the **size** of the copy: the last at 1, the first at 0, and in between. So a
part gets longer brick by brick; its bricks do not change.

- The model is of size 1, unless who reads it asks for less: `brickrig svg fir.brickrig --size 0.3` is a
  young one. A growing plant is one text.
- A part has the size of what it is on, times that of its mark: `1: aim 0\|180 size 1..0.2` gives 1 to what is on the
  first repetition of mark 1, 0.2 to what is on the last.
- `size 0.5`, a line of a part, is once more. `size 1..0.3`, for one that goes end to end: from its first to its last.
- Where nothing of its drawing is left (`(#*0..3)` alone, at 0), there is no such part, nor what is on it.

### Chance

Nothing changes without a **seed**: the model is as it is drawn, all of it, and that is what the rules
look at. With one (`--seed 7`, any number or word), each copy is a little its own, always the same for a seed:

| Line of a part | Meaning |
|---|---|
| `vary size 0.2, aim 15, lift 8` | up to so much more or less: of size, a share of it; of `aim`, `swing`, `lift`, `twist`, degrees, at rest and within its limits |
| `vary color` | each copy takes one of the colors of its list (`color green\|dark_green`), at random. As a line of the `model`: all of it alike, for all lists (a flower's petals) |
| `chance 0.8` | it is there 8 times in 10 |

The same seed at another size is the same one, younger: what it had keeps its place, its angles, its color.
On a mirrored part each side varies by itself.


[A castle](examples/castle.brickrig), [a fir](examples/fir.brickrig), [a palm tree](examples/palm.brickrig),
[a cactus](examples/cactus.brickrig), [a flower](examples/flower.brickrig) and [an old tree](examples/tree.brickrig) are
made so.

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

**Must, or rather.** `A|B|C` is one of these, the first preferred; `*` is any. So a list
without `*` is binding, and one that ends with it only suggests:

```
A: antenna                                 ; must be one of these
K: claw|*                                  ; pointed rather, any piece if need be
```

A host that has none of the pieces of a binding list refuses the model, and says which it lacks.

**Kinds.** A family of pieces goes by a name, wherever a piece number does:

| Kind | Pieces | |
|---|---|---|
| `eye` | 4070, 98138, 6141 | a brick that looks where it `points`, front unless said: a round tile goes on its side stud |
| `claw` | 15070, 49668 | a plate with a tooth: a fingertip, a toe. It looks where it `points` |
| `horn` | 53451, 13564 | |
| `antenna` | 4592c01, 3957a, 3957b | a lever, or a thin mast: it stands on the floor of its cell and goes beyond it |
| `spike` | 24482 | the same |

A claw goes on from the cell behind it, flat side against it, and tapers to where it `points`, as the part is **drawn**: joints, `aim` and variants then turn it with
the rest, and a left copy looks to the other side by itself. Pincers are drawn away from the arm, the same on both sides, and `swing`
brings them to the front:

```
K: claw points right                       ; the tips of two fingers, and a toe

part pincers on arm 1                      part leg on body 1 mirror
  swing 0..70 rest 40                        =
  =                                            @##K
    .#K
    @#.
    .#K
```

An antenna goes in a layer of its own, on top of the one with the eyes: it is seen from the front
and hides nothing. On the same layer it would take the place of an eye.

Each cell of a kind is a piece of its own: `EE` is two eyes.

`kind NAME A|B|C`, in the model, makes another, or changes one of these: `kind tail 24482|3957a`.

| Word | Meaning |
|---|---|
| NAMES | LDraw part numbers, kinds, or words the host knows |
| `color` | section 7 |
| `points DIR` | where the front of the piece looks (in LDraw, -z). Default `front` |
| `studs DIR` | where its studs look (in LDraw, -y). Default `up`. With `front` or `back`, `points` is `down` by default |
| `turn ANGLE` | turned about its studs: angles, `A..B` or `*`. Positive is clockwise, seen from its studs |
| `lean DIR ANGLE` | leans: what is on top goes that way, its middle stays. `S: 54200 points front lean front 45` |
| `shift DIR N…` | off its cells, in studs |
| `aim ANGLE` | for a mark: what holds on to it is turned about the vertical, as by `swing`. A list, `0\|120\|240`: one copy each way |
| `size A..B` | for a mark: the size of what holds on to it, from its first repetition to its last (section 4) |
| `step ANGLE` | for a mark that repeats: so much more each time. `1: aim 0\|180 step 90` crosses the boughs of a trunk |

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
- What repeats has a number more: `bough:.1`, `bough:.2` for the places of a mark, `tail:x1`, `tail:x2` end
  to end (`tail:Rx2` if it is mirrored). `tail lift 9` sets them all.
- Several marks: `leg:1R`, `leg:1L`, `leg:2R`… One mark, mirrored: `arm:R`, `arm:L`. A part that is
  there once (`on head 4 right`, or not mirrored) needs no more than its name: `antenna swing 20`.
- To look at a pose, write a move with one key (`move ready`, then `0 arm swing 30`) and ask for its
  picture: `brickrig svg crab.brickrig ready`; or a moment of any: `brickrig svg crab.brickrig attack 0.3`.
  `--from top` (`front`, `back`, `left`, `right`, `behind`) looks from elsewhere; `brickrig ldraw
  crab.brickrig > crab.ldr` opens in LeoCAD, LDView or Studio.
- `event NAME` tells the host something happens. `rest` brings all joints back.
- A joint keeps its angle until its next key. How it goes from one to the next is up to the
  host.

## 9. What a reader checks

**It cannot be read**, the reader stops: an unknown part, mark, letter or joint; no `@`, or no
telling which way the part goes from it; `rest` or a key out of its limits.

**Rules**, as a linter's: it reads, but may not be what was meant, or could not be. Each has a name, is
`off`, `warn` (it may be meant) or `error` (it is not to be: the reader still gives the model, and says it failed),
and some take a number or words:

| Rule | Tells of |
|---|---|
| `bricks N` or `bricks MIN..MAX` | a model that is not worth that many 1x1 bricks |
| `roles NAME…`, `gaits NAME…`, `events NAME…` | a word that is not among these |
| `unused-variant` | a line of a variant that changes nothing |
| `unfilled` | cells that cannot be filled with what they may be |
| `unused-mark` | a mark nothing holds on to |
| `through 0.5` | a part more than that share of which is inside the one it holds on to |
| `overlap 0.12` | parts more than so many studs into one another at rest |
| `feet 0.5` | a foot more than so many studs off the ground |
| `stand 0.1` | something other than the feet nearer to the ground than so many studs: a belly on it |
| `base` | a claw with nothing behind it, where it is flat, nor over or under it |
| `blind 2` | an eye with something before it, nearer than so many studs |
| `crossed` | a mirrored part drawn on the left half of what it holds on to: its two copies cross |
| `apart` | cells that do not touch the rest of their part |
| `no-left` | nothing on the left for a mirrored part to hold on to |
| `hold` | more joints than its `HOLD` allows |

`rule NAME [off|warn|error] [what it takes]`, for the model or, among the lines of a part, for that part;
several by commas. A rule that is named is a warning, unless said; what is left out stays as it was.

```
model crab
  profile creative tidy
  rule through off, bricks error 80..96
part leg on body 1 mirror
  rule overlap 0.5
```

`brickrig count crab.brickrig` tells what each part is worth and how many copies there are of it: where
the budget goes.

`feet` is not in `creative`: a foot half a stud up may be meant. For one that must stand level, add
`rule feet 0.2`; the message says which foot is how far off the ground.

### Profiles

A **profile** is a set of rules with a name. A model may go by several: they add up, the last one wins.

| Profile | Rules |
|---|---|
| `creative`, the default | `unused-variant`, `unfilled`, `crossed`, `stand`, `base`, `blind` |
| `tidy` | `unused-mark`, `through`, `overlap`, `feet` |
| `solid` | `apart` and `no-left`, as errors |
| `real` | those of the three above, and `hold`: it could be built. All but `feet`, `unused-…` and `unfilled` are errors |
| `game` | `roles`, `gaits` and `events`: the words of this page |

A program has its own, in a text of the same kind. `with` takes those of others first:

```
profile mygame
  with creative
  rule bricks 30..120
  rule roles body leg arm jaw
  rule unused-mark error
```

The line of a part goes before that of the model, that goes before the profiles.

### What `creative` is for

What looks alive goes before what could be clicked together.
[A chunky crab](examples/chunky-crab.brickrig) shows it:

- the body is a thick block, more than half of all the bricks;
- limbs are short, and **sunk into the body**: they are held deep inside it, and only their ends show;
- what matters is big: claws two by two, up in front;
- a small gap, 0.2, between what bends;
- limbs are not parallel: a variant opens them like a fan.

## 10. The resolved model (JSON)

What hosts read, if they would rather not parse the text. All in studs.

```
{ brickrig, name, info, gait,
  parts: [ { id, part, suffix, parent, mark, aim, flipped, role, by,
             size,           0 to 1, or a little more by chance
             variants,       the names of its own, and of those above it
             pivot,          where it turns, in the frame of its parent
             joints: [ { kind, min, max, only, step, rest, axis } ],
             cells:  [ { at, size, only, color } ],
             pieces: [ { name, kind, points, studs, turn, lean, shift, color, at, size } ],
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

Bricks of one part that go into
the next (a host may well do it), pistons and slides, closed loops, flexible parts, joints that drive one another, collision
while moving, checks of pieces against their real connection points.
