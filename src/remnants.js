// Broken masonry, abandoned weaponry and windblown grasses.
// Geometry is shared between distant clusters using the district's instancing.
import { S, K } from "./geometry.js";
import { sin, cos, PI, TAU, tone } from "./mesh.js";
const iron = 0x524b45,
  shaft = 0x48352a,
  bone = 0xac9a7c;
export function remains(g, name, l, r, rock, seed = 1) {
  const grass = l === 1 ? 0x817961 : l === 2 ? 0x645e38 : 0x8a7045;
  const range = (a, b) => a + (b - a) * r();
  if (name === "heath") {
    for (let i = 0; i < 44; i++) {
      const a = TAU * r(),
        w = range(1.2, 2.4),
        h = range(11, 58),
        rad = range(0, 30);
      let x = rad * cos(a),
        z = rad * sin(a);
      const color = tone(grass, range(0.47, 1.48)),
        dx = range(-17, 19),
        dz = range(-12, 15);
      g.grid(1, 2, (u, t) =>
        g.point(
          x + (u - 0.5) * cos(a) * w * (1 - t) + dx * t * t,
          -7 + h * t,
          z + (u - 0.5) * sin(a) * w * (1 - t) + dz * t * t,
          color,
          19,
          u,
          t,
          0.3 + 0.69 * t,
        ),
      );
      if (i % 7 === 0)
        g.rod(
          [x + dx * 0.76, h * 0.86 - 7, z + dz * 0.77],
          [x + dx * 1.32, h + 3, z + dz * 1.27],
          1.12,
          0.09,
          grass,
          0,
          3,
        );
    }
  }
  if (name === "scree" || name === "pyre" || name === "fallen") {
    for (let i = 0; i < 9; i++) {
      const rad = range(4, 55),
        a = r() * TAU,
        b = range(2, 16);
      g.at(rad * sin(a), -1, rad * cos(a), a, b, () => {
        g.shell(
          0,
          0,
          [
            [-1, 1.2, 0.88],
            [0.2, 1.22, 0.89],
            [0.63, 0.91, 0.61, 0.22, 0.09],
            [0.81, 0, 0, 0.24, 0.28],
          ],
          tone(rock, 0.5 + r() * 0.81),
          l === 1 ? 11 : 7,
          5,
          0.18,
        );
      });
    }
  }
  if (name === "pyre") {
    for (let i = 0; i < 5; i++) {
      let x = r() * 53 - 26,
        z = r() * 46 - 23,
        h = range(30, 109),
        k = range(-41, 38),
        b = range(3, 6);
      g.rod([x, -9, z], [x + k, h, z], b, b * 0.84, shaft, 7, 5);
      g.rod([x + k, h, z], [x + k * 1.1, h + 19, z], b, 0, 0x9c7552, 3, 5);
      for (let j = 0; j < 3; j++)
        g.ring(
          x + k * 0.74,
          h * 0.74 + j * 2,
          z,
          b + 0.21,
          0.94,
          0x675039,
          0,
          6,
        );
    }
    g.rod([-49, 27, 11], [52, 46, 16], 5, 3.9, shaft, 7, 6);
    g.rod([-47, 67, 1], [37, 12, 6], 3.5, 3.5, shaft, 7, 6);
  }
  if (name === "fallen" && seed === 1) {
    // A split shield, a spear, an iron rim and fragments of a rib cage.
    const x = r() * 18,
      z = r() * 16;
    g.oval(x, 5, z, 25, 6, 23, 0x361f1b, 4, 12, 5);
    g.ring(x, 7, z, 22, 2.4, iron, 1, 14);
    g.oval(x, 10, z, 7, 4, 7, iron, 1, 10, 5);
    g.rod([-51, 3, 25], [57, 18, 3], 2.07, 2, shaft, 0, 7);
    g.rod([57, 18, 3], [77, 21, 0], 4, 0, iron, 1, 5);
    g.oval(-19, 9, -4, 8, 10, 9, bone, 3, 8, 6);
    for (let j of [-1, 1])
      g.oval(-19 + j * 3.4, 10, 3, 2.96, 3.12, 2, 0x161412, 0, 6, 5);
    for (let i = 0; i < 6; i++) {
      const y = -14 - i * 3;
      g.path(
        [
          [-26, 1, y, 1],
          [-25, 7, y, 1.25],
          [-18, 11, y, 1.2],
          [-11, 6, y, 0.8],
          [-8, 2, y, 0.27],
        ],
        bone,
        3,
        5,
      );
    }
  }
  if (name === "ruin") {
    for (let i = -1; i <= 1; i++) {
      const h = (i === 0 ? 5 : 2) + ((r() * 4) | 0);
      for (let k = 0; k < h; k++) {
        g.at(i * 57, -4 + 26 * k, 0, range(-0.12, 0.12), 1, () =>
          g.box(
            0,
            0,
            0,
            range(53, 60),
            27,
            range(52, 67),
            tone(rock, range(0.66, 1.21)),
            8,
            3,
          ),
        );
      }
    }
    g.box(0, -370, 0, 168, 728, 63, rock, 8, 2);
    for (let i = 0; i < 4; i++) {
      let x = r() * 117 - 62;
      g.rod(
        [x, 36, 21],
        [x + range(-15, 15), range(103, 231), 22],
        2.2,
        1.7,
        iron,
        1,
        5,
      );
    }
  }
}
export function populateEdges(put, field, b, width, depth, r) {
  const room = b.room,
    l = b.l;
  for (let i = 0; i < (room ? 245 : 24700); i++) {
    const x = r() * width,
      z = r() * depth,
      d = field.sample(x, z);
    if (d > 96 || d < -231) continue;
    let type,
      scale = 0.34 + r() * 0.76;
    if (d > 18) {
      if (r() > 0.131) continue;
      if (room || l === 2 || l === 1) continue;
      type = "ruin";
      scale = 0.68 + r() * 0.42;
    } else if (d > -84) {
      type =
        r() < 0.42 ? "scree" : r() < (l === 4 ? 0.39 : 0.15) ? "pyre" : "heath";
      if (room && type === "pyre") continue;
    } else {
      if (r() > 0.245) continue;
      type = r() < 0.64 ? "scree" : r() < 0.45 ? "fallen" : "heath";
      scale *= type === "fallen" ? 0.98 : 0.62;
    }
    put(type, x, z, scale, r() * TAU, -1);
  }
  if (!room) {
    for (let [a, b0, n] of b.cfg.packs) {
      const x = a * S,
        z = (b0 * S) / K;
      for (let j = 0; j < 5; j++) {
        const theta = r() * TAU,
          R = 101 + r() * 159,
          X = x + R * sin(theta),
          Z = z + R * cos(theta);
        if (field.sample(X, Z) > -36) continue;
        put(
          j === 0 ? "fallen" : j === 1 ? "heath" : "scree",
          X,
          Z,
          0.43 + r() * 0.55,
          theta,
          -1,
        );
      }
    }
  }
}
