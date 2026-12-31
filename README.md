# brickrig

**A plain-text, portable syntax for articulated brick models.**

![An ant](examples/ant.svg)

Three parts, drawn once, make the six legs above:

```
part coxa on thorax 1 2 3 mirror by hinge
  role leg
  swing -35..35
  =
  @#1

part femur on coxa 1 by hinge
  role leg
  lift 0..70 rest 45
  =
  @##1

part tibia on femur 1 by hinge
  role leg
  lift -140..-40 rest -100
  =
  @#####
```

`#` is a brick, `@` is where the part holds on, `1` is where the next one will. No
coordinates.

## Why

- [LDraw](https://www.ldraw.org/article/218.html) places any piece anywhere, but nobody
  draws it by hand, and it does not say what holds on to what, or what turns.
- Robot formats (URDF, [MJCF](https://mujoco.readthedocs.io/en/stable/XMLreference.html))
  know joints, not bricks.
- ASCII layers are easy to read, for people and for language models, but stop at bricks
  stacked flat.

brickrig joins the three: parts drawn in layers, held together by marks, with joints. You say
only what matters: a piece, a choice of pieces, a color, an angle. The rest is left to the
program that builds the model, and by default, what real bricks could not do is fine.

## Read on

- [SPEC.md](SPEC.md): the whole syntax, on one page.
- What repeats is drawn once: [a castle](examples/castle.brickrig), [a fir](examples/fir.brickrig),
  [a palm tree](examples/palm.brickrig), [a cactus](examples/cactus.brickrig), [a flower](examples/flower.brickrig),
  [an old tree](examples/tree.brickrig). A size makes them young, a seed makes each its own:

  ![Five plants, young and old, no two alike](examples/plants.png)

- [examples/](examples): an ant, a two-legged walker, a crab with claws and clipped feelers, a
  [chunky crab](examples/chunky-crab.brickrig) that no real brick could make,
  and two real sets.
- [docs/simpler.md](docs/simpler.md): is it really simpler than LDraw? Counted.

## Put to the test

Two official sets, redone by hand in brickrig, then compared piece by piece with their models
in the [LDraw OMR](https://library.ldraw.org/omr/sets): all 37 and all 25 pieces fall in the
same place, the same way round, in the same color. `node --test` checks it.

![The scorpion of set 7269: the original, redone exactly, redone simply; the robot of set 7910: the original, redone exactly](docs/omr.png)

From left to right: the original scorpion, [redone exactly](examples/scorpion.brickrig),
[redone simply](examples/scorpion-simple.brickrig); the original robot,
[redone exactly](examples/robot.brickrig). Original models by Merlijn Wissink [legolijntje],
CC BY 2.0.

## Try it

A reference reader, in JavaScript, without dependencies (Node 20 or later):

```
node bin/brickrig.mjs check  examples/ant.brickrig    # errors and warnings, with their line
node bin/brickrig.mjs check  examples/ant.brickrig --profile real           # could it be built?
node bin/brickrig.mjs check  examples/ant.brickrig --profile creative,game  # or a file of yours
node bin/brickrig.mjs count  examples/ant.brickrig    # what each part is worth, with its copies
node bin/brickrig.mjs svg    examples/ant.brickrig --from top   # a picture, from any side
node bin/brickrig.mjs svg    examples/tree.brickrig --size 0.4 --seed 7   # a young one of its own
node bin/brickrig.mjs ldraw  examples/ant.brickrig    # for LeoCAD, Studio, LDView…
node bin/brickrig.mjs json   examples/ant.brickrig    # placed, for a game or a tool
node --test
```

```js
import { read, toLdraw } from './src/index.js';
const { rig, warnings } = read(text);
```

## Status

Draft 0.1. The syntax may change; ideas and models that do not fit are welcome as issues.

MIT licence, but for the two original models in `test/omr` (CC BY 2.0, by Merlijn Wissink) and
what is redone from them. LEGO® is a trademark of the LEGO Group, which does not sponsor or endorse this
project. LDraw™ is a trademark of the Estate of James Jessiman.
