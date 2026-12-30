// The 35 shots of "ഒരു ചായക്കടയും ഒരു നാടും" (Part 1), as data.
// Every shot states where the camera starts and ends, who is in frame and what they are doing,
// so the film's screen direction and eyelines stay consistent from cut to cut.
//
// Set geometry: the shop sits at SHOP, its front face pointing along f. Lateral along l.
const SHOP = { x: -7.42, z: -15.5, yaw: 0.98 };
const f = { x: Math.sin(SHOP.yaw), z: Math.cos(SHOP.yaw) };   // out of the shop, toward the road
const l = { x: Math.cos(SHOP.yaw), z: -Math.sin(SHOP.yaw) };  // along the shop front, left to right
const P = (out, side = 0, y = 0) => [SHOP.x + f.x * out + l.x * side, y, SHOP.z + f.z * out + l.z * side];
const FACE_OUT = SHOP.yaw * 180 / Math.PI;      // standing at the counter, facing the road
const FACE_IN = FACE_OUT + 180;                 // standing at the counter, facing the shop
const ROADX = (z) => 1.4 * Math.sin(z * 0.017) + 0.5 * Math.sin(z * 0.052 + 1.1);

// the car waits on the road, nose toward the shop, for the whole second half of the film
const CAR = [ROADX(-13.0) + 1.2, 0, -13.0];

// Stations: the counter is at out -1.3, the front opening at out +2.8, the veranda edge at +4.85.
// Inside the shop the floor is the slab, 0.14 above the yard.
const IN = 0.14, YARD = -0.04;
const BABU = [-2.0, 0.1, IN];       // behind the counter
const CTR = [-0.30, 0.0, IN];       // a customer at the counter
const VER = [1.55, -1.25, IN];      // the bench under the veranda
const SIDE_R = [1.3, 1.55, IN];
const SIDE_R2 = [2.2, 2.35, IN];
const P2 = (st, side = 0) => P(st[0], st[1] + side, st[2]);

export const SHOTS = {
  // ------------------------------------------------------------ scene 1: rain and tea
  1: { light: 'night', fov: 28, dur: 4.5, aperture: 0.0011, maxblur: 0.014,
       cam: { from: P(3.45, -1.80, 1.58), to: P(3.30, -1.72, 1.56), look: P(1.55, -1.22, 0.64) },
       propPos: { glass: P(1.55, -1.25, 0.615), steam: P(1.55, -1.25, 0.67) },
       props: ['bench', 'glass', 'steam'],
       autoframe: false, fit: 0.9 },

  2: { light: 'shopdusk', fov: 33, dur: 6.0, pull: 0.85, aperture: 0.0017, maxblur: 0.014, headLift: 0,
       cam: { from: P(1.28, -0.60, 1.56), to: P(1.20, -0.56, 1.54), look: P(-2.0, 0.02, 1.46) },
       // the steel kettle stood at the right edge of the counter, cropped by the frame, and read as
       // junk. This shot is a man at his counter with one glass of tea steaming on it; that is all it needs.
       props: ['steam', 'glass'],
       cast: [{ who: 'babu', at: P2(BABU), yaw: FACE_OUT - 14, look: 1,
                // hands on the counter, elbows bent: a hand target solves the arm for the pose the
                // shot wants instead of trusting an arm angle to land there by luck
                act: { handL: P(-1.18, 0.30, 1.05), handR: P(-1.18, -0.10, 1.05), over: 2.0, delay: 0.2 } }] },

  3: { light: 'day', fov: 44, dur: 11.5, pull: 0.75, fit: 0.5, rise: 0.3,
       // the lens stood 5.3 m outside the shop front, so it looked in past the eaves and the roof
       // took the top of the frame. Inside, just behind the opening at a person's height, it looks
       // along the counter with the counter edge in the foreground and both men beyond it.
       // autoframe off: it sets the distance from the cast's width, and two men a metre and a half
       // apart pushed the lens 12 m back, out through the front wall. Inside the shop the shot's own
       // camera has to be the one that is used.
       autoframe: false,
       // the lens was at 0.85 m, below the counter top, aimed at the floor, so the counter front took
       // the bottom half of the frame and cut the men at the chest. Above the counter at 1.62 m and
       // pulled back, it is the shop and the two men, with the counter as a line across the bottom.
       // NOTE: reframing this shot is unresolved. Raising the lens and pulling it back only ever
       // showed one man: the counter front is between the customer side and the two of them, and at
       // 62 degrees from 2 m back it takes the bottom half of the frame whatever the height. Left as
       // it was until it can be worked properly; the next pass should try the staff side of the
       // counter or a longer lens from further out.
       // the lens stood 1.6 m off the shop's axis, so the near man sat on the left edge and the far
       // man on the right third and the counter ran away from the camera. On the axis at 1.4 m, a
       // 40-degree lens, aimed between the two of them: both men inside the frame, the counter a
       // band across the lower third, the shelf and the pendant above them.
       cam: { from: P(5.5, 1.62, 1.40), to: P(5.4, 1.61, 1.38), look: P(-1.15, -0.55, 1.50) },
       hidePackets: 1,
       cast: [
         { who: 'soman', at: P2(CTR, -0.85), yaw: FACE_IN + 10, talk: 1, look: 1,
           act: { poseTo: { shoulderFwd: 18, elbowFwd: 34, chest: 2 }, over: 1.2, delay: 0.6 } },
         { who: 'babu', at: P2(BABU), yaw: FACE_OUT - 8, look: 1,
           // his arm was out sideways with the fingers splayed: a 46-degree shoulder swing with
           // nothing to hold. A man waiting at his own counter keeps his arms down and slightly
           // forward, so the swing comes down to 10 degrees and the elbow does the rest.
           act: { poseTo: { shoulderFwd: 10, elbowFwd: 16, chest: 4 }, over: 1.0, delay: 0.3 } },
       ],
       props: ['glass'] },

  4: { light: 'day', fov: 32, dur: 15.5, pull: 0.55,
       cam: { from: P(3.6, 1.35, 1.52), to: P(3.3, 1.2, 1.48), look: P(9.0, 2.0, 1.15) },
       cast: [
         { who: 'dasan', at: P2(CTR, 0.8), yaw: FACE_OUT + 58, look: 1 },
         { who: 'babu', at: P2(BABU, 0.6), yaw: FACE_OUT - 4, look: 1 },
         { who: 'kunhappu', at: [ROADX(-36) - 3.6, YARD, -36], yaw: 6, walk: 0.3,
           act: { from: [ROADX(-36) - 3.6, -36], to: [ROADX(-30) - 3.1, -30], over: 12.0, delay: 0.5 } },
       ],
       props: ['sack'] },

  5: { light: 'day', fov: 28, dur: 3.5, aperture: 0.0013, maxblur: 0.015,
       // measured: the glass is at world -6.83, 0.61, -13.60 on the bench, and the draft lens stood
       // inside the bench itself. From a metre back and above the rim, on the veranda side.
       cam: { from: [-7.23, 0.86, -13.94], to: [-7.23, 0.86, -13.94], look: [-6.83, 0.66, -13.60] },
       propPos: { glass: P(1.55, -1.25, 0.615), steam: P(1.55, -1.25, 0.67) },
       props: ['glass', 'steam', 'bench'] },

  6: { light: 'day', fov: 34, dur: 4.0, propPos: { car: [CAR[0], YARD, CAR[2]] },
       cam: { from: [ROADX(-7.0) - 4.6, 1.35, -6.2], to: [ROADX(-7.4) - 4.9, 1.30, -6.6], look: [CAR[0] - 0.7, 1.00, CAR[2] + 0.5] },
       props: ['car'],
       tick: (t, c) => { const car = c.props.car; if (car) { car.position.set(CAR[0], YARD, CAR[2]); car.rotation.y = 0.04; } } },

  7: { light: 'day', fov: 28, dur: 4.5, aperture: 0.0010, maxblur: 0.012, propPos: { car: [CAR[0], YARD, CAR[2]] },
       cam: { from: [-2.90, 1.30, -13.55], to: [-2.80, 1.28, -13.50], look: [CAR[0] + 0.10, 0.82, CAR[2] + 0.05] },
       props: ['car'] },

  8: { light: 'day', fov: 32, dur: 9.0, pull: 0.7,
       cam: { from: P(3.5, -0.2, 1.60), to: P(3.2, -0.35, 1.56), look: P(-1.0, -0.4, 1.20) },
       cast: [
         { who: 'soman', at: P2(CTR, -0.9), yaw: FACE_OUT + 4, talk: 1, look: 1, act: { yawFrom: FACE_OUT + 4, yawTo: FACE_OUT + 42, over: 2.6, delay: 0.6 } },
         { who: 'dasan', at: P2(CTR, 0.85), yaw: FACE_OUT - 4, talk: 1, look: 1, act: { yawFrom: FACE_OUT - 4, yawTo: FACE_OUT + 38, over: 2.4, delay: 1.0 } },
         { who: 'babu', at: P2(BABU, 0.4), yaw: FACE_OUT, look: 1 },
       ] },

  // ------------------------------------------------------------ scene 3: Philip
  9: { light: 'day', fov: 26, dur: 5.0, aperture: 0.0010, maxblur: 0.012, propPos: { car: [CAR[0], YARD, CAR[2]] },
       cam: { from: [CAR[0] + 1.35, 0.55, CAR[2] + 2.15], to: [CAR[0] + 1.5, 0.68, CAR[2] + 2.0], look: [CAR[0] + 1.15, 1.15, CAR[2] + 1.75] },
       cast: [{ who: 'philip', at: [CAR[0] + 1.15, YARD, CAR[2] + 1.75], yaw: FACE_IN - 6, look: 1 }],
       props: ['umbrella'] },

  10: { light: 'day', fov: 31, dur: 15.5, pull: 0.65,
        cam: { from: P(3.6, 0.35, 1.56), to: P(3.25, 0.25, 1.52), look: P(-1.1, 0.05, 1.20) },
        cast: [
          { who: 'philip', at: P2(CTR, 0.1), yaw: FACE_IN, talk: 1, look: 1,
            act: { poseTo: { shoulderFwd: 40, elbowFwd: 52, chest: 4 }, over: 2.0, delay: 1.2 } },
          { who: 'babu', at: P2(BABU), yaw: FACE_OUT - 6, talk: 1, look: 1,
            act: { poseTo: { shoulderFwd: 44, elbowFwd: 38, chest: 4 }, over: 1.4, delay: 0.4 } },
        ],
        props: ['glass', 'kettle'] },

  11: { light: 'day', fov: 29, dur: 15.0, pull: 0.65,
        cam: { from: P(2.9, -0.55, 1.50), to: P(2.7, -0.45, 1.48), look: P(-1.0, -0.25, 1.20) },
        cast: [
          { who: 'philip', at: P2(CTR, 0.15), yaw: FACE_IN, talk: 1, look: 1 },
          { who: 'babu', at: P2(BABU), yaw: FACE_OUT - 4, talk: 1, look: 1, act: { poseTo: { shoulderFwd: 40, elbowFwd: 46, chest: 4 }, over: 2.0, delay: 1.4 } },
          { who: 'soman', at: P2(CTR, -0.95), yaw: FACE_IN + 14, talk: 1, look: 1, act: { yawFrom: FACE_IN + 14, yawTo: FACE_IN - 22, over: 3.0, delay: 2.0 } },
        ] },

  // ------------------------------------------------------------ scene 4: the sip
  12: { light: 'day', fov: 26, dur: 5.0, aperture: 0.0009, maxblur: 0.011,
        cam: { from: P(1.6, 0.55, 1.45), to: P(1.45, 0.45, 1.42), look: P(-0.35, 0.25, 1.30) },
        cast: [{ who: 'philip', at: P2(CTR, 0.25), yaw: FACE_IN - 18, look: 1,
                 act: { poseTo: { shoulderFwd: 56, elbowFwd: 46, chest: 5 }, over: 1.6, delay: 0.4 } }],
        props: ['glass'], hidePackets: true,
        sip: { who: 'philip', from: 0.8, to: 2.4, side: 'R' } },

  13: { light: 'day', fov: 30, dur: 6.0, aperture: 0.0012, maxblur: 0.014, propPos: { car: [CAR[0], YARD, CAR[2]] },
        cam: { from: [CAR[0] - 0.50, 1.30, CAR[2] + 0.45], to: [CAR[0] - 0.46, 1.29, CAR[2] + 0.30], look: [SHOP.x + 0.6, 1.15, -14.6] },
        props: ['car'] },

  14: { light: 'day', fov: 30, dur: 4.5, aperture: 0.0015, maxblur: 0.017,
        cam: { from: P(1.16, -1.02, 0.74), to: P(1.14, -1.00, 0.735), look: P(1.45, -1.18, 0.66) },
        propPos: { coin: P(1.45, -1.18, 0.665) },
        props: ['coin'] },

  // ------------------------------------------------------------ scene 5: Kunhappu
  15: { light: 'day', fov: 30, dur: 4.0,
        cam: { from: P(4.0, 1.9, 1.15), to: P(3.7, 1.75, 1.10), look: P(2.2, 1.5, 0.85) },
        cast: [{ who: 'kunhappu', at: P(2.3, 1.75, YARD), yaw: FACE_IN + 28, look: 1,
                 act: { poseTo: { shoulderFwd: 40, elbowFwd: 26, chest: 22, hipsPitch: 8 }, over: 2.0, delay: 0.5 } }],
        props: ['sack'] },

  16: { light: 'day', fov: 30, dur: 13.0, pull: 0.7,
        cam: { from: P(3.8, 1.25, 1.50), to: P(3.5, 1.15, 1.46), look: P(0.2, 0.9, 1.25) },
        cast: [
          { who: 'babu', at: P(0.4, 0.2, IN), yaw: FACE_IN - 38, talk: 1, look: 1,
            act: { from: [P(0.4, 0.2)[0], P(0.4, 0.2)[2]], to: [P(1.0, 0.7)[0], P(1.0, 0.7)[2]], over: 2.4, delay: 0.8 } },
          { who: 'kunhappu', at: P(1.9, 1.55, YARD), yaw: FACE_OUT + 32, talk: 1, look: 1 },
        ] },

  17: { light: 'day', fov: 24, dur: 4.5, aperture: 0.0011, maxblur: 0.013, propPos: { car: [CAR[0], YARD, CAR[2]] },
        cam: { from: [CAR[0] - 0.55, 1.26, CAR[2] + 0.40], to: [CAR[0] - 0.50, 1.25, CAR[2] + 0.25], look: [SHOP.x + 0.9, 1.25, -14.4] },
        props: ['car'] },

  // ------------------------------------------------------------ scene 6: the jeep
  18: { light: 'day', fov: 34, dur: 5.0, pull: 0.8, propPos: { jeep: [ROADX(-19) - 2.0, YARD, -19.3] },
        cam: { from: [ROADX(-24) - 3.0, 1.05, -24], to: [ROADX(-24) - 2.7, 1.0, -23.4], look: [ROADX(-19) + 0.3, 0.85, -19] },
        cast: [
          { who: 'suni', at: [ROADX(-19) - 0.5, YARD, -19], yaw: 176, look: 1 },
          { who: 'mani', at: [ROADX(-19) + 0.6, YARD, -19.7], yaw: 166, look: 1 },
        ],
        props: ['jeep'],
        tick: (t, c) => { const j = c.props.jeep; if (j) { j.position.set(ROADX(-19) - 2.0, YARD, -19.3); j.rotation.y = 0.04; } } },

  19: { light: 'day', fov: 32, dur: 24.5, pull: 0.7,
        cam: { from: P(5.4, 2.1, 1.60), to: P(5.0, 1.95, 1.56), look: P(1.55, 0.7, 1.25) },
        cast: [
          { who: 'suni', at: P(3.1, 1.95, YARD), yaw: FACE_IN - 12, talk: 1, look: 1, act: { from: [P(3.1, 1.95)[0], P(3.1, 1.95)[2]], to: [P(2.35, 1.7)[0], P(2.35, 1.7)[2]], over: 3.4, delay: 1.0 } },
          { who: 'mani', at: P(2.9, 2.6, YARD), yaw: FACE_IN - 8, look: 1 },
          { who: 'kunhappu', at: P(1.7, 1.4, YARD), yaw: FACE_OUT + 28, talk: 1, look: 1 },
          { who: 'babu', at: P(1.1, 0.45, YARD), yaw: FACE_IN - 32, talk: 1, look: 1 },
        ],
        props: [] },

  20: { light: 'day', fov: 30, dur: 8.0, pull: 0.65,
        cam: { from: P(3.4, 0.85, 1.52), to: P(3.2, 0.75, 1.48), look: P(0.6, 0.35, 1.22) },
        cast: [
          { who: 'babu', at: P(0.85, 0.55, YARD), yaw: FACE_IN - 18, talk: 1, look: 1, act: { from: [P(0.85, 0.55)[0], P(0.85, 0.55)[2]], to: [P(1.45, 0.95)[0], P(1.45, 0.95)[2]], over: 2.2, delay: 0.5 } },
          { who: 'suni', at: P(2.3, 1.55, YARD), yaw: FACE_OUT + 12, talk: 1, look: 1 },
        ] },

  // ------------------------------------------------------------ scene 7: John
  21: { light: 'late', fov: 25, dur: 11.5, aperture: 0.0010, maxblur: 0.012, propPos: { car: [CAR[0], YARD, CAR[2]] },
        cam: { from: [CAR[0] + 1.55, 1.38, CAR[2] + 2.0], to: [CAR[0] + 1.65, 1.35, CAR[2] + 1.9], look: [CAR[0] + 1.15, 1.20, CAR[2] + 1.75] },
        cast: [{ who: 'philip', at: [CAR[0] + 1.15, YARD, CAR[2] + 1.75], yaw: FACE_IN + 6, talk: 1, look: 1, act: { poseTo: { shoulderFwdL: 58, elbowFwdL: 78, chest: 3, headPitch: 8 }, over: 2.2, delay: 1.0 } }],
        props: ['phone'] },

  22: { light: 'late', fov: 32, dur: 5.0,
        cam: { from: P(4.6, -0.5, 1.25), to: P(4.3, -0.6, 1.2), look: P(1.2, 0.0, 0.95) },
        cast: [{ who: 'john', at: P(3.4, -0.55, YARD), yaw: FACE_IN - 4, look: 1,
                 act: { from: [P(3.4, -0.55)[0], P(3.4, -0.55)[2]], to: [P(2.0, -0.55)[0], P(2.0, -0.55)[2]], over: 4.2, delay: 0.3, poseTo: { shoulderFwd: 40, elbowFwd: 34 } } }],
        props: ['glass'] },

  23: { light: 'late', fov: 31, dur: 12.0, pull: 0.65,
        cam: { from: P(4.8, 2.3, 1.52), to: P(4.5, 2.1, 1.48), look: P(1.0, 0.8, 1.25) },
        cast: [
          { who: 'mani', at: P(2.7, 2.0, YARD), yaw: FACE_OUT + 38, talk: 1, look: 1, act: { yawFrom: FACE_OUT + 38, yawTo: FACE_OUT - 26, over: 2.4, delay: 0.8 } },
          { who: 'suni', at: P(2.9, 1.25, YARD), yaw: FACE_OUT + 52, talk: 1, look: 1 },
          { who: 'john', at: P(2.2, 0.25, YARD), yaw: FACE_IN, look: 1 },
        ] },

  24: { light: 'late', fov: 27, dur: 4.0, pull: 0.65, aperture: 0.0010, maxblur: 0.012,
        cam: { from: P(3.0, 1.6, 1.2), to: P(2.85, 1.5, 1.18), look: P(1.9, 1.0, 1.0) },
        cast: [
          { who: 'john', at: P(2.15, 0.9, YARD), yaw: FACE_IN - 22, look: 1,
            act: { poseTo: { shoulderFwd: 44, elbowFwd: 40 }, over: 1.2, delay: 0.3 } },
          { who: 'suni', at: P(2.5, 1.95, YARD), yaw: FACE_OUT + 28, look: 1,
            act: { poseTo: { shoulderFwd: 58, elbowFwd: 48 }, over: 1.4, delay: 1.4 } },
        ],
        props: ['glass'] },

  25: { light: 'late', fov: 27, dur: 14.0,
        cam: { from: P(3.5, 1.95, 1.45), to: P(3.3, 1.8, 1.42), look: P(1.5, 1.15, 1.25) },
        cast: [
          { who: 'suni', at: P(2.5, 1.7, YARD), yaw: FACE_OUT + 18, look: 1, act: { poseTo: { shoulderFwdR: 62, elbowFwdR: 70, chest: 2 }, over: 1.8, delay: 1.2 } },
          { who: 'mani', at: P(2.8, 2.5, YARD), yaw: FACE_OUT + 4, talk: 1, look: 1 },
        ],
        props: ['phone'] },

  26: { light: 'late', fov: 25, dur: 4.0, pull: 0.65, aperture: 0.0010, maxblur: 0.012,
        cam: { from: P(2.8, 1.5, 1.25), to: P(2.7, 1.4, 1.22), look: P(1.6, 1.0, 1.05) },
        cast: [
          { who: 'suni', at: P(2.4, 1.65, YARD), yaw: FACE_OUT + 22, talk: 1, look: 1, act: { poseTo: { shoulderFwd: 50, elbowFwd: 40 }, over: 1.4, delay: 0.3 } },
          { who: 'john', at: P(2.1, 0.9, YARD), yaw: FACE_IN - 18, look: 1 },
        ] },

  // ------------------------------------------------------------ scene 8: the envelope
  27: { light: 'late', fov: 28, dur: 3.5, pull: 0.85,
        cam: { from: P(3.2, 1.05, 1.4), to: P(3.1, 1.0, 1.38), look: P(1.7, 0.65, 1.15) },
        cast: [
          { who: 'john', at: P(2.1, 0.65, YARD), yaw: FACE_IN - 28, look: 1,
            act: { poseTo: { shoulderFwd: 50, elbowFwd: 44, chest: 4 }, over: 1.6, delay: 0.3 } },
          { who: 'kunhappu', at: P(1.9, 1.35, YARD), yaw: FACE_OUT + 18, look: 1,
            act: { poseTo: { shoulderFwd: 54, elbowFwd: 46, chest: -2 }, over: 1.6, delay: 1.5 } },
        ],
        props: ['envelope'] },

  28: { light: 'late', fov: 20, dur: 3.0, aperture: 0.0012, maxblur: 0.014,
        cam: { from: P(2.15, 1.35, 1.66), to: P(2.08, 1.33, 1.64), look: P(1.95, 1.34, 1.6) },
        cast: [{ who: 'kunhappu', at: P(1.9, 1.35, YARD), yaw: FACE_IN + 8, look: 1 }] },

  // flashback: the same shop, the same rain, 25 years earlier, in daylight
  29: { light: 'day', fov: 31, dur: 16.5, pull: 0.6,
        cam: { from: P(3.6, 0.3, 1.48), to: P(3.3, 0.2, 1.44), look: P(0.2, -0.2, 1.2) },
        cast: [
          { who: 'kunhappu', at: P(1.4, 1.0, IN), yaw: FACE_IN + 22, talk: 1, look: 1, act: { poseTo: { shoulderFwd: 48, elbowFwd: 36, chest: 8 }, over: 2.6, delay: 2.0 } },
          { who: 'babu_young', at: P(-1.4, 0.15, IN), yaw: FACE_OUT, look: 1, act: { poseTo: { shoulderFwd: 44, elbowFwd: 40, chest: 10, hipsPitch: 6 }, over: 2.4, delay: 3.2 } },
        ] },

  30: { light: 'day', fov: 25, dur: 7.0, pull: 0.8, aperture: 0.0010, maxblur: 0.012,
        cam: { from: P(2.4, 1.45, 1.15), to: P(2.3, 1.4, 1.12), look: P(1.5, 1.0, 1.0) },
        cast: [
          { who: 'kunhappu', at: P(1.4, 1.1, IN), yaw: FACE_IN + 12, talk: 1, look: 1 },
          { who: 'babu_young', at: P(0.6, 1.45, IN), yaw: FACE_OUT + 18, look: 1 },
        ] },

  31: { light: 'late', fov: 18, dur: 5.0, aperture: 0.0013, maxblur: 0.015,
        cam: { from: P(2.05, 1.35, 1.60), to: P(2.0, 1.33, 1.58), look: P(1.92, 1.34, 1.55) },
        cast: [{ who: 'kunhappu', at: P(1.9, 1.35, YARD), yaw: FACE_IN + 4, talk: 1, look: 1 }] },

  // ------------------------------------------------------------ scene 9: the ledger
  32: { light: 'late', fov: 24, dur: 4.0, pull: 0.9, aperture: 0.0011, maxblur: 0.013,
        cam: { from: P(2.55, -1.05, 1.05), to: P(2.45, -1.0, 1.02), look: P(1.7, -1.3, 0.55) },
        props: ['bench', 'ledger', 'coin'],
        cast: [{ who: 'babu', at: P(1.5, -0.55, 0.14), yaw: FACE_OUT + 6, look: 1,
                 act: { poseTo: { shoulderFwd: 42, elbowFwd: 46, chest: 6 }, over: 1.6, delay: 0.5 } }] },

  33: { light: 'late', fov: 26, dur: 9.5, pull: 0.65,
        cam: { from: P(2.9, 0.4, 1.35), to: P(2.75, 0.35, 1.32), look: P(1.2, 0.35, 1.1) },
        cast: [
          { who: 'babu', at: P(1.0, 0.3, YARD), yaw: FACE_OUT + 8, talk: 1, look: 1, act: { poseTo: { shoulderFwd: 46, elbowFwd: 52, chest: 8, headPitch: 12 }, over: 2.0, delay: 1.0 } },
          { who: 'john', at: P(1.9, 0.95, YARD), yaw: FACE_IN - 14, look: 1 },
        ],
        props: ['ledger'] },

  34: { light: 'late', fov: 28, dur: 11.5, pull: 0.7, propPos: { car: [CAR[0], YARD, CAR[2]] },
        cam: { from: [CAR[0] + 2.1, 1.5, CAR[2] + 2.5], to: [CAR[0] + 1.9, 1.45, CAR[2] + 2.3], look: [CAR[0] + 1.15, 1.25, CAR[2] + 1.6] },
        cast: [
          { who: 'john', at: [CAR[0] + 1.15, YARD, CAR[2] + 1.75], yaw: FACE_IN + 148, look: 1, act: { poseTo: { shoulderFwdL: 64, elbowFwdL: 24, chest: -3 }, over: 2.0, delay: 0.8 } },
          { who: 'kunhappu', at: [CAR[0] + 2.3, YARD, CAR[2] + 2.7], yaw: FACE_OUT - 38, talk: 1, look: 1 },
        ] },

  35: { light: 'late', fov: 26, dur: 6.0, aperture: 0.0010, maxblur: 0.012, exposure: 1.45, propPos: { car: [CAR[0], YARD, CAR[2]] },
        cam: { from: [CAR[0] + 2.05, 1.50, CAR[2] + 2.65], to: [CAR[0] + 1.95, 1.48, CAR[2] + 2.55], look: [CAR[0] + 1.15, 1.35, CAR[2] + 1.75] },
        cast: [{ who: 'john', at: [CAR[0] + 1.15, YARD, CAR[2] + 1.75], yaw: FACE_IN + 172, look: 1,
                 act: { yawFrom: FACE_IN + 172, yawTo: FACE_IN + 92, over: 3.2, delay: 1.2 } }] },
};
