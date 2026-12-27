// Feet measured on the actual TripoSG surface. Four-beat and alternating
// tetrapod walks use a planted section and a lifted, accelerated return.
import { Vector3, Quaternion } from "three";
import { clamp } from "./geometry.js";
const { sin, cos, PI, max, min, sqrt } = Math;
const v = (...p) => new Vector3(...p);
function ease(a, b, x) {
  const f = clamp((x - a) / (b - a), 0, 1);
  return f * f * (3 - 2 * f);
}
function links(upper, lower, end, target, spider, front) {
  // Solve in the upper joint's parent space. The bind direction of each
  // knee selects the side of the bend, including rear-facing hocks.
  const a = lower.userData.rest,
    b = end;
  const A = a.length(),
    B = b.length();
  if (min(A, B) < 0.2) return;
  const D = clamp(target.length(), Math.abs(A - B) + 0.01, A + B - 0.01);
  const axis = target.clone().normalize(),
    along = (A * A - B * B + D * D) / (2 * D);
  const rest = a.clone().add(b).normalize();
  const pole = a.clone().addScaledVector(rest, -a.dot(rest));
  if (!spider && pole.length() < 5) pole.z += front ? -6 : 6;
  if (spider && pole.length() < 2) pole.y += 8;
  pole.addScaledVector(axis, -axis.dot(pole)).normalize();
  const knee = axis
    .clone()
    .multiplyScalar(along)
    .addScaledVector(pole, sqrt(max(0, A * A - along * along)));
  const shin = axis.multiplyScalar(D).sub(knee);
  upper.quaternion.setFromUnitVectors(a.clone().normalize(), knee.normalize());
  const turn = new Quaternion().setFromUnitVectors(
    b.clone().normalize(),
    shin.normalize(),
  );
  lower.quaternion.copy(upper.quaternion).invert().multiply(turn);
  return turn;
}
function stride(mesh, k, phase, moving, spring, attack, dead) {
  const j = mesh.userData.pose,
    root = j.root;
  const spider = !!j.abdomen,
    front = spider ? k >= 2 && k <= 5 : k > 1;
  const limb = j["limb" + k],
    paw = j["paw" + k],
    knee = spider ? paw : j["shin" + k];
  const joint = limb.parent;
  const inverted = root.quaternion.clone().invert();
  const origin = limb.userData.rest.clone().add(root.userData.rest);
  if (joint !== root) origin.add(joint.userData.rest);
  const pivot = origin.clone().add(knee.userData.rest);
  const end = spider
    ? v(...mesh.geometry.userData.feet[k]).sub(pivot)
    : paw.userData.rest;
  const ankle = pivot.add(end);
  const u =
    (phase +
      (spider ? [0, 0.5, 0, 0.5, 0, 0.5, 0, 0.5] : [0.055, 0.555, 0.5, 0])[k]) %
    1;
  const stance = spider ? 0.53 : 0.443;
  const swing = clamp((u - stance) / (1 - stance), 0, 1);
  const travel =
    u < stance
      ? 1 - (2 * u) / stance
      : -cos(PI * swing) - 0.27 * sin(PI * 2 * swing);
  const lift = sin(PI * swing);
  const side = spider ? (k < 4 ? -1 : 1) : k % 2 === 0 ? -1 : 1;
  ankle.z += travel * moving * (spider ? 14 : 22.6) + attack * (front ? 8 : -2);
  ankle.y +=
    moving * lift * (spider ? 10 : 14 + 5 * cos(PI * swing)) +
    spring * (front ? 9 : 2);
  if (spider) ankle.x += side * (moving * 3 * lift + attack * 5 - 19 * dead);
  else ankle.x -= side * 1.7 * moving;
  if (!dead)
    root.userData.stance?.place(
      ankle,
      lift * moving * 12 + spring * 8,
      0,
      true,
    );
  ankle.sub(root.position).applyQuaternion(inverted);
  if (joint !== root) {
    const q = joint.quaternion.clone().invert();
    ankle.sub(joint.position).applyQuaternion(q);
    inverted.premultiply(q);
  }
  const turn = links(limb, knee, end, ankle.sub(limb.position), spider, front);
  if (!spider && turn) {
    paw.quaternion.copy(turn).invert().multiply(inverted);
    paw.rotateX(moving * 0.44 * lift * cos(swing * PI) + spring * 0.27);
  }
}
export function predator(mesh, u, id, t, dead, gait) {
  const j = mesh.userData.pose,
    root = j.root,
    spider = id === 17;
  const p =
    u.attack > 0
      ? clamp(
          1 -
            u.attack /
              (u.swingDuration || (spider ? 0.9 : id === 16 ? 0.63 : 0.61)),
          0,
          1,
        )
      : 0;
  const stagger = ease(0, 0.19, u.stagger || 0),
    hit = ease(0, 0.14, u.flash || 0);
  const coil = (ease(0, 0.57, p) - ease(0.57, 0.805, p)) * (1 - stagger);
  const thrust = (ease(0.613, 0.841, p) - ease(0.855, 1, p)) * (1 - stagger);
  const rush = u.rush ? 1 : 0;
  const force = max(thrust, rush),
    spring = sin(PI * ease(0.564, 0.913, p));
  const phase = (u.walk || 0) / ((spider ? 53 : 102) * max(0.43, mesh.scale.x));
  const f = phase * 2 * PI,
    gaitPulse = cos(2 * f + 0.38) * gait;
  const breath = sin(t * (spider ? 2.3 : 3.08) + (u.seed || id));
  root.position.copy(root.userData.rest);
  root.position.x += sin(f - 0.17) * gait * (spider ? 2.5 : 1.36);
  root.position.y +=
    0.47 * breath -
    2 * gait +
    gaitPulse * (spider ? 1.72 : 3.5) -
    6.74 * coil +
    spring * 4.7 -
    8 * stagger -
    dead * (spider ? 20 : 33);
  root.position.z += -0.88 * breath - 6 * coil + 8.9 * force;
  root.rotation.set(
    (spider ? 0.16 : -0.046) * coil -
      0.108 * spring +
      0.14 * force -
      0.09 * hit,
    0.054 * sin(f) * gait,
    0.045 * cos(f) * gait - dead * (spider ? 0.18 : 1.19),
  );
  if (spider) {
    j.abdomen.rotation.set(
      0.075 * breath + 0.183 * coil - 0.27 * force + 0.13 * gaitPulse,
      0.07 * sin(f + 0.2) * gait,
      0,
    );
    j.jaw.rotation.set(
      -0.038 * breath - 0.366 * coil + 0.391 * thrust + hit * 0.124,
      0.024 * sin(t * 3),
      0.04 * breath,
    );
  } else {
    j.spine.rotation.set(
      0.071 * gaitPulse + 0.018 * breath + 0.204 * coil - 0.196 * spring,
      0.078 * sin(f + 0.41) * gait,
      0.025 * cos(f) * gait,
    );
    j.head.rotation.set(
      0.039 * breath -
        0.042 * gaitPulse -
        0.32 * coil +
        0.167 * force -
        0.19 * hit +
        0.29 * dead,
      0.083 * sin(t * 1.62 + id) - 0.14 * sin(f + 0.11) * gait,
      0.051 * breath + thrust * 0.212,
    );
    j.jaw.rotation.set(
      0.09 + 0.057 * breath + 0.194 * coil + 0.29 * spring - 0.065 * thrust,
      0,
      0,
    );
    j.tail.rotation.set(
      0.12 * breath + 0.18 * gaitPulse + 0.239 * force - 0.21 * coil,
      0.237 * sin(2.65 * t) + 0.13 * sin(f - 0.42) * gait,
      0.044 * breath,
    );
    j.tailtip.rotation.set(
      0.19 * sin(2.1 * t + 0.84) + 0.14 * gaitPulse,
      0.285 * sin(2.65 * t - 0.77),
      0.098 * breath,
    );
  }
  for (let k = 0; k < (spider ? 8 : 4); k++)
    stride(mesh, k, phase, gait, spring, force, dead);
}

// The small gaps below the eyes close during neural reconstruction. The
// articulated points, grooved fang sheaths and bristles follow the jaw.
export function mandibles(g) {
  const jaw = g.bones.findIndex((b) => b.name === "jaw");
  g.use(jaw);
  for (const s of [-1, 1]) {
    const base = [5.43 * s, 33.2, 49.7];
    g.oval(...base, 4.55, 5.37, 4.56, 0x32211e, 2, 11, 8);
    for (let j = -3; j <= 3; j++) {
      const phi = j * 0.394;
      const spine = [
        s * (5.4 + 4.27 * sin(phi)),
        33.25,
        49.73 + 4.38 * cos(phi),
      ];
      g.path(
        [
          [base[0] + s * j * 0.61, 37.83, 49.5, 0.07],
          [spine[0], 35.65, spine[2] - 0.17, 0.63],
          [...spine, 0.78],
          [spine[0] * 0.964, 30.03, spine[2] - 0.65, 0.49],
          [5.15 * s, 28.9, 51.4, 0.12],
        ],
        j === 0 ? 0x675336 : 0x473632,
        3,
        6,
      );
      for (let k = 0; k < 4; k++) {
        const phase = j * 7 + k * 5;
        const start = [spine[0], 35.12 - k * 1.44, spine[2] + 0.18];
        const length = 2.3 + sin(phase) * 0.94;
        g.rod(
          start,
          [
            start[0] + s * length * 0.53 * sin(phi + 0.37),
            start[1] - length,
            start[2] + 1.09 * cos(phi),
          ],
          0.121,
          0,
          k % 2 ? 0x837359 : 0x251613,
          2,
          3,
        );
      }
    }
    const d = [5.5, 32.6, 50.8, 2.55],
      e = [8.41, 26.02, 57.5, 2.53],
      b = [5.12, 22.7, 56.17, 1.33],
      a = [1.76, 20.82, 55.9, 0.027];
    const nodes = Array.from({ length: 16 }, (_, i) => {
      const t = i / 15,
        f = 1 - t;
      const q = d.map(
        (n, j) =>
          n * f * f * f +
          e[j] * 3 * t * f * f +
          b[j] * 3 * f * t * t +
          a[j] * t * t * t,
      );
      q[0] *= s;
      return q;
    });
    g.grid(12, 15, (u, t, h, k) => {
      const [x, y, z, r] = nodes[k];
      const theta = PI * 2 * u;
      const axis = nodes[min(15, k + 1)].map(
        (a, i) => a - nodes[max(0, k - 1)][i],
      );
      const forward = v(...axis.slice(0, 3)).normalize();
      const right = forward
        .clone()
        .cross(v(1, 0, 0))
        .normalize();
      const up = right.clone().cross(forward);
      const high = 0.93 + 0.057 * cos(5 * theta + t);
      const p = v(x, y, z)
        .addScaledVector(right, r * high * cos(theta) * 0.88)
        .addScaledVector(up, r * high * sin(theta));
      g.point(
        ...p.toArray(),
        0x958567,
        1,
        u,
        t,
        (0.79 - 0.28 * t + 0.073 * cos(theta * 4)) *
          (1 - 0.39 * ease(0.65, 1, t)),
      );
    });
  }
}
