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

brickrig joins the three: parts drawn in layers, held together by marks, with joints. It
can name exact pieces, sideways ones included, and leaves the rest to the program that
builds the model.

## Read on

- [SPEC.md](SPEC.md): the whole syntax, on one page.
- [examples/](examples): an ant, a two-legged walker, a crab with claws and clipped feelers.

## Try it

A reference reader, in JavaScript, without dependencies (Node 20 or later):

```
node bin/brickrig.mjs check  examples/ant.brickrig    # errors and warnings, with their line
node bin/brickrig.mjs svg    examples/ant.brickrig    # a picture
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

MIT licence. LEGO® is a trademark of the LEGO Group, which does not sponsor or endorse this
project. LDraw™ is a trademark of the Estate of James Jessiman.
