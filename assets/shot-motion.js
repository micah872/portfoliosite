// Screen-space motion authored against the approved crops. Y runs from the bottom up.
export const shotDurations = {
  joi: 5200, silent: 5100, didi: 5400, lost: 5700, everything: 4400,
  perks: 4800, jujutsu: 5100, titan: 5200, vinland: 5700, entergalactic: 6200,
  kubo: 6200, bebop: 5100, swan: 5400, gatsby: 6500
};

// Time in seconds, light lift, and direction from audience left (-1) to right (+1).
const spillCues = {
  lost: [[0, 0, -.78], [.85, .78, -.61], [1.9, .29, .32], [3.04, .69, .60], [4.32, .22, -.52], [5.7, 0, -.52]],
  joi: [[0, 0, -.78], [.69, .39, -.78], [1.56, .16, -.86], [2.06, .45, -.74], [3.12, .14, -.94], [3.85, .37, -.75], [5.2, 0, -.75]],
  silent: [[0, 0, -.59], [1.15, .31, -.57], [2.26, .12, -.44], [3.43, .26, -.67], [5.1, 0, -.46]],
  didi: [[0, 0, -.93], [1.1, .16, -.66], [2.39, .56, -.10], [3.15, .49, .53], [4.25, .06, .98], [5.4, 0, 1]],
  everything: [[0, 0, 0], [.88, .08, -.55], [1.16, .42, -.44], [1.62, .05, .26], [2.97, .32, .59], [4.4, 0, 0]],
  perks: [[0, 0, 1], [.79, .17, .95], [1.87, .61, .73], [2.46, .54, .84], [3.42, .12, .54], [4.7, 0, .40]],
  jujutsu: [[0, 0, -.75], [.83, .25, -.65], [2.0, .11, .08], [3.18, .34, .55], [4.17, .12, .81], [5.1, 0, .82]],
  titan: [[0, 0, -.79], [.99, .29, -.80], [2.52, .15, -.76], [3.84, .33, -.62], [5.2, 0, -.56]],
  vinland: [[0, 0, -.88], [1.31, .15, -.55], [2.65, .24, .60], [4.08, .08, .78], [5.7, 0, .84]],
  entergalactic: [[0, 0, -.55], [1.12, .58, -.54], [2.56, .21, -.21], [3.83, .57, .58], [5.14, .24, .43], [6.2, 0, .55]],
  kubo: [[0, 0, -.64], [.85, .55, -.66], [1.58, .32, -.63], [2.46, .62, -.51], [3.21, .35, -.54], [4.10, .44, -.50], [6.2, 0, -.62]],
  bebop: [[0, 0, -.82], [1.34, .26, -.61], [2.86, .18, -.20], [4.04, .28, .30], [5.1, 0, .55]],
  swan: [[0, 0, -.80], [.82, .31, -.68], [2.13, .62, -.06], [3.49, .54, .63], [4.60, .11, .87], [5.4, 0, .95]],
  gatsby: [[0, 0, .74], [1.35, .29, .72], [2.40, .11, .68], [4.21, .33, .70], [5.56, .12, .74], [6.5, 0, .74]]
};

export function sampleSpill(id, time, target) {
  const cues = spillCues[id];
  const next = cues?.findIndex(cue => cue[0] > time) ?? -1;
  if (next < 1) {
    target.set(0, 0);
    return;
  }
  const [start, level, side] = cues[next - 1];
  const [end, nextLevel, nextSide] = cues[next];
  const t = (time - start) / (end - start);
  const ease = t * t * (3 - 2 * t);
  target.set(level + (nextLevel - level) * ease, side + (nextSide - side) * ease);
}

export const shotMotionShader = `
  float shotMask(vec2 uv, vec2 center, vec2 axes) {
    vec2 q = (uv - center) * axes;
    return exp(-dot(q, q));
  }

  float softBeat(float delta) {
    return exp(-delta * delta);
  }

  vec3 carryAcrossCut(vec3 film, vec2 filmUv) {
    vec2 uv = screenUv;
    float t = matchTime;
    float envelope = smoothstep(0.0, .32, t) * (1.0 - smoothstep(.56, 1.0, t));
    // One way out of this function. (Returning from inside the branches makes Direct3D warn that the result may be unset.)
    vec3 result = film;
    if (matchKind == 1.0) {
      // Take the movement of the bay across the cut, into the lantern's reflection.
      float settle = smoothstep(0.0, .26, t) * (1.0 - smoothstep(.54, 1.0, t));
      float travel = smoothstep(.12, .86, t);
      vec2 heart = mix(vec2(.79, .29), vec2(.29, .16), travel);
      float water = (1.0 - smoothstep(.22, .40, uv.y)) * smoothstep(.025, .08, uv.y);
      if (look == 14.0) water *= smoothstep(.56, .66, uv.x);
      if (look == 11.0) water *= 1.0 - smoothstep(.18, .28, uv.y);
      float band = shotMask(uv, heart, vec2(3.2, 7.6)) * water;
      float wave = sin((uv.y - heart.y) * 122.0 + uv.x * 24.0 + t * 18.0
        + .87 * sin(uv.x * 29.0 - t * 5.5));
      float broken = .14 + .86 * smoothstep(-.15, .82, sin(uv.x * 67.0 - t * 3.3 + uv.y * 24.0)
        * sin(uv.x * 32.0 + t * 4.8 - uv.y * 48.0));
      vec2 bend = vec2(wave * .017, .0021 * cos(uv.x * 36.0 - t * 7.2));
      vec3 shifted = texture2D(frameMap, filmUv + frameScale * bend * band * settle).rgb;
      vec3 source = texture2D(frameMap, filmUv).rgb;
      vec3 reflection = mix(vec3(.014, .21, .13), vec3(.29, .12, .019), travel);
      result = max(film + (shifted - source) * band * .74
        + reflection * band * settle * broken * pow(max(wave, 0.0), 5.0), vec3(0.0));
    } else if (matchKind == 2.0) {
      // Let the rail catch a passing glint. The bridge lands in stillness.
      float rail = uv.y - (1.53 * (uv.x - .451) + .010);
      float edge = softBeat(rail * 133.0);
      float glint = shotMask(uv, vec2(.463 + t * .132, .03 + t * .204), vec2(23.0, 6.2));
      float railGrain = .51 + .49 * smoothstep(-.2, .79, sin(uv.x * 166.0 + uv.y * 15.0));
      result = film + vec3(.084, .035, .082) * edge * glint * railGrain * smoothstep(.02, .48, t);
    } else if (matchKind == 3.0) {
      // The karaoke wall leaves a colored reflection that resolves into the diner glass.
      float side = mix(.23, .55, smoothstep(.12, .83, t));
      float room = shotMask(uv, vec2(side, .64), vec2(11.8, 3.1));
      float glimmer = shotMask(uv, vec2(side + .018, .665), vec2(35.0, 13.0));
      float contained = look == 4.0
        ? smoothstep(.03, .38, film.b - film.r) * (1.0 - smoothstep(.32, .47, uv.x))
        : smoothstep(.24, .43, uv.x) * (1.0 - smoothstep(.63, .78, uv.x))
          * smoothstep(.38, .56, uv.y);
      vec3 color = mix(vec3(.019, .103, .189), vec3(.097, .15, .096), smoothstep(.20, .76, t));
      result = film + color * contained * envelope * (.60 * room + .57 * glimmer);
    } else if (matchKind == 4.0) {
      // Violet between the two faces carries into the haze in front of Joi.
      float handoff = smoothstep(.22, .78, t);
      vec2 center = mix(vec2(.525, .49), vec2(.465, .52), handoff);
      float glow = shotMask(uv, center, vec2(9.2, 2.7));
      float violet = smoothstep(.025, .30, max(film.r, film.b) - film.g);
      float grain = .67 + .33 * sin(uv.y * 82.0 - t * 4.7);
      vec3 ink = mix(vec3(.13, .026, .102), vec3(.078, .031, .145), handoff);
      result = film + ink * glow * violet * envelope * grain;
    } else if (matchKind == 5.0) {
      // A broken shadow on the tree continues across the ground in the next shot.
      float side = mix(.58, .83, smoothstep(.08, .83, t));
      float above = look == 8.0 ? .72 : .76;
      float gap = shotMask(uv, vec2(side, above), vec2(9.8, 2.55));
      float leaves = smoothstep(-.20, .60, sin(uv.x * 63.0 + uv.y * 17.0 - t * 3.3)
        * sin(uv.y * 28.0 - uv.x * 19.0 + t * 4.9));
      float chink = softBeat((uv.x + .084 * uv.y - side - .065) * 39.0);
      result = film * (1.0 - .31 * gap * leaves * envelope)
        + vec3(.071, .044, .019) * gap * envelope * chink * (1.0 - leaves);
    } else {
    // The sloping light on the stairs tips into the stage follow spot.
    float side = mix(.16, .37, t);
    vec2 beam = vec2(uv.x + .22 * (uv.y - .48), uv.y);
    float column = shotMask(beam, vec2(side, .62), vec2(13.0, 2.1));
    float dust = .81 + .19 * sin(uv.y * 35.0 + t * 6.1 + sin(uv.x * 54.0));
    float surface = look == 12.0 ? smoothstep(.12, .69, film.g) : smoothstep(.018, .25, film.r);
    vec3 silver = mix(vec3(.10, .13, .116), vec3(.14, .111, .126), smoothstep(.17, .85, t));
    result = film + silver * column * envelope * dust * surface;
    }
    return result;
  }

  float mote(vec2 uv, vec2 cells, vec2 flow, float seed) {
    vec2 grid = uv * cells - shotTime * flow;
    vec2 tile = floor(grid);
    float r = grainAt(tile + seed);
    vec2 offset = vec2(grainAt(tile + seed * 2.3), grainAt(tile + seed * 4.7));
    vec2 q = (fract(grid) - .5 - .40 * (offset - .5));
    float sway = sin(shotTime * 1.6 + r * 23.0) * .11;
    q.x += sway;
    float size = mix(.045, .17, offset.y);
    float edge = min(.035, .28 * max(fwidth(grid.x), fwidth(grid.y)));
    return (1.0 - smoothstep(size * .45, size + edge, length(q))) * smoothstep(.61, .97, r);
  }

  // Two drifting strands cross the festival sky, behind the silhouette.
  vec3 festival(vec3 film, vec2 uv) {
    float sky = (1.0 - smoothstep(.33, .56, uv.x)) * smoothstep(.26, .55, uv.y);
    float flutter = 0.0;
    vec3 paper = vec3(0.0);
    for (int i = 0; i < 9; i++) {
      float n = float(i);
      float wave = fract(n * .37);
      float age = mod(shotTime - n * .57 + .39, 10.8);
      vec2 at = vec2(.04 + .34 * wave + .026 * age + .020 * sin(age * 2.1 + n),
                     1.02 - wave * .16 - age * (.18 + .073 * wave));
      vec2 q = (uv - at) * vec2(2.3, 1.0);
      float lean = sin(age * 3.0 + n * 2.1);
      q.x += q.y * lean;
      float width = .004 + .017 * abs(lean);
      float height = .017 + .019 * wave;
      float edge = max(abs(q.x + q.y * .18) / width, abs(q.y) / height);
      float softness = max(.17, min(.56, fwidth(edge) * .45));
      float piece = (1.0 - smoothstep(.83 - softness, .83 + softness, edge)) * sky * smoothstep(0.0, .32, age);
      vec3 dye = mix(vec3(.95, .63, .18), vec3(.97, .45, .71), step(.43, wave));
      dye = mix(dye, vec3(.41, .77, .60), smoothstep(.75, .90, wave));
      paper += piece * dye * (.65 + .22 * lean + .12 * step(q.x, 0.0));
      flutter += piece;
    }
    float air = .024 * sky * mote(uv, vec2(33.0, 16.0), vec2(.83, -1.32), 17.0);
    float shadow = sky * shotMask(uv, vec2(.243 + .13 * sin(shotTime * 1.17), .64), vec2(5.1, 3.3));
    return mix(film, paper / max(flutter, .01), min(.85, .85 * flutter))
      + vec3(.85, .94, 1.0) * air - film * .059 * shadow;
  }

  vec3 animateShot(vec3 film, vec2 filmUv) {
    vec2 uv = screenUv;
    float t = shotTime;
    vec3 delta = vec3(0.0);

    // One way out of this function. (Returning from inside the branches makes Direct3D warn that the result may be unset.)
    vec3 whole = film;
    float settled = 0.0;
    if (look == 1.0) { whole = animateJoiShot(film); settled = 1.0; }
    else if (look == 2.0) { whole = mix(film, festival(film, uv), shotMotion); settled = 1.0; }
    else if (look == 3.0) {
      // A passing car crosses only the panes between the two diners.
      float passTime = mod(t, 10.2);
      vec2 point = vec2(-.15 + passTime * .235, .32 + .046 * sin(passTime * .8));
      float glass = smoothstep(.17, .29, uv.x) * (1.0 - smoothstep(.73, .84, uv.x))
        * smoothstep(.30, .42, uv.y);
      float bars = smoothstep(.019, .068, abs(fract(uv.x * 5.42 + .10) - .5));
      float headlamp = shotMask(uv, point, vec2(17.0, 7.3))
        + .77 * shotMask(uv, point + vec2(.053, .013), vec2(17.0, 8.8));
      float column = shotMask(uv, point + vec2(.01, .22), vec2(12.0, 2.9));
      float tabletop = shotMask(uv, vec2(.51, .10), vec2(4.6, 13.0));
      delta = vec3(.17, .093, .040) * glass * bars * (.67 * headlamp + .25 * column)
        + vec3(.066, .038, .011) * tabletop * shotMask(point, vec2(.52, .37), vec2(5.1, 4.2));
      float paneLight = .5 + .5 * sin(uv.x * 19.0 + .6 * sin(t * .65));
      delta += vec3(.019, .012, .008) * glass * bars * paneLight;
    } else if (look == 4.0) {
      // Ripple the existing karaoke wall through a slow rotating light wheel.
      float blue = smoothstep(.05, .32, film.b - film.r);
      float wall = blue * (1.0 - shotMask(uv, vec2(.56, .55), vec2(4.4, 1.5)));
      vec2 q = (uv - vec2(.10, .78)) * vec2(2.3, 1.0);
      float angle = atan(q.y, q.x + .0001);
      float wheel = sin(angle * 5.0 + length(q) * 8.1 - t * 2.15);
      float second = sin(angle * 8.0 - length(q) * 11.0 - t * 1.65);
      float spread = wall * smoothstep(.016, .13, length(q));
      delta = vec3(.011, .070, .14) * spread * (.48 * wheel + .20 * second);
      delta += vec3(.090, .019, .037) * spread * pow(max(wheel, 0.0), 7.0);
    } else if (look == 5.0) {
      // The parallel image briefly falls out of register around Evelyn.
      float edge = 1.0 - shotMask(uv, vec2(.51, .55), vec2(3.65, 1.05));
      float phase = mod(t, 12.0);
      float pulse = .075 + .055 * sin(t * 1.57)
        + softBeat((phase - 1.16) * 2.4) + .69 * softBeat((phase - 2.97) * 2.6);
      float rolling = .4 + .6 * sin(uv.y * 35.0 - t * 6.1);
      vec2 slip = vec2(.028, -.011) * pulse * edge * rolling * frameScale;
      vec3 red = texture2D(frameMap, filmUv - slip).rgb;
      vec3 blue = texture2D(frameMap, filmUv + slip).rgb;
      vec3 current = texture2D(frameMap, filmUv).rgb;
      delta = vec3(red.r - current.r, 0.0, blue.b - current.b) * pulse * edge * .71;
      float eye = shotMask(uv, vec2(.495, .845), vec2(86.0, 58.0));
      delta += vec3(.18, .15, .074) * eye * pulse;
    } else if (look == 6.0) {
      // Coordinates follow the original photograph, including when the screen crops it.
      float phase = mod(t + .34, 9.6);
      float run = smoothstep(.44, 2.84, phase);
      vec2 truss = mix(vec2(.742, .667), vec2(.963, .812), run);
      vec3 source = texture2D(frameMap, filmUv).rgb;
      float steel = smoothstep(.012, .103, source.r - source.b) * smoothstep(.033, .22, source.r);
      float passLight = smoothstep(.39, .89, phase) * (1.0 - smoothstep(2.47, 3.19, phase));
      float rails = shotMask(filmUv, truss, vec2(18.0, 12.2)) * passLight * steel;

      float catchTime = smoothstep(1.86, 3.72, phase);
      vec2 lane = mix(vec2(.852, .386), vec2(.761, .145), catchTime);
      float lanePaint = smoothstep(.004, .05, source.b - source.r) * smoothstep(.018, .13, source.b);
      float laneGlow = shotMask(filmUv, lane, vec2(34.0, 15.0)) * lanePaint
        * smoothstep(1.8, 2.28, phase) * (1.0 - smoothstep(3.15, 3.83, phase));
      float streetLight = shotMask(filmUv, vec2(.928, .731), vec2(27.0, 23.0));
      float halo = streetLight * (.45 + .55 * sin(t * .91) * sin(t * .91));
      delta = vec3(.24, .142, .061) * rails + vec3(.105, .082, .048) * laneGlow
        + vec3(.024, .017, .010) * halo;
    } else if (look == 7.0) {
      // Fine ash and three slow bands of reflected cobalt, around Yuji's face.
      float edge = 1.0 - shotMask(uv, vec2(.50, .53), vec2(4.05, 1.65));
      float field = .92 * mote(uv, vec2(27.0, 12.0), vec2(.28, .63), 11.0)
        + .55 * mote(uv, vec2(45.0, 22.0), vec2(.18, .38), 43.0);
      float trace = uv.x * 11.0 + uv.y * 5.0 - .48 * sin(uv.y * 9.0) - t * 2.15;
      float wave = pow(max(0.0, sin(trace)), 5.0);
      delta = vec3(.028, .061, .134) * edge * (.95 * field + .55 * wave)
        * (.45 + smoothstep(.02, .25, film.b));
    } else if (look == 8.0) {
      // Backlit threads of dust and leaf shadow in the tree line.
      float canopy = shotMask(uv, vec2(.07, .90), vec2(4.2, 2.1))
        + .85 * shotMask(uv, vec2(.62, .76), vec2(9.0, 2.15));
      float shaft = uv.x + .29 * uv.y + .019 * sin(uv.y * 10.0);
      float light = pow(max(0.0, sin(shaft * 28.0 - t * .71) * (.78 + .22 * sin(uv.y * 9.0))), 4.0);
      float dust = mote(uv, vec2(35.0, 19.0), vec2(.47, -.44), 24.0)
        + .43 * mote(uv, vec2(18.0, 9.0), vec2(.35, -.14), 37.0);
      float leaves = smoothstep(.22, .77, sin(uv.x * 37.0 + uv.y * 9.0 + t * .86) * sin(uv.y * 16.7 - t * 1.18));
      delta = canopy * (vec3(.22, .132, .062) * (.72 * light + 2.5 * dust)
        * smoothstep(.032, .32, film.r) - film * .19 * leaves);
    } else if (look == 9.0) {
      // A shadow crosses the open ground, carrying a few flakes of grit.
      float ground = max(shotMask(uv, vec2(.86, .59), vec2(4.0, 1.45)),
        shotMask(uv, vec2(.17, .77), vec2(5.4, 2.9)));
      float bank = sin(uv.x * 12.0 - uv.y * 8.0 + t * 1.18 + .82 * sin(uv.y * 11.0 + .38 * t));
      float shadow = smoothstep(-.20, .62, bank) * ground;
      float sand = mote(uv, vec2(28.0, 15.0), vec2(.95, .20), 29.0);
      delta = -film * .27 * shadow + vec3(.098, .075, .046) * sand * ground;
    } else if (look == 10.0) {
      // A long-exposure star field, divided into three layers behind the couple.
      float subjects = 1.0 - max(shotMask(uv, vec2(.36, .52), vec2(5.1, .98)),
        shotMask(uv, vec2(.65, .49), vec2(5.5, .98)));
      float sky = subjects * (.6 + .4 * smoothstep(.1, .8, uv.y));
      float near = mote(uv, vec2(23.0, 12.0), vec2(.44, .42), 18.0);
      float far = mote(uv, vec2(61.0, 28.0), vec2(.19, .22), 37.0);
      float wave = uv.y - .67 - .082 * sin(uv.x * 11.0 - t * .78);
      float haze = softBeat(wave * 7.0) * (.57 + .43 * sin(uv.x * 6.0 + t * 1.42));
      vec3 gas = mix(vec3(.114, .037, .23), vec3(.25, .074, .038), smoothstep(.58, .96, uv.x));
      delta = sky * (gas * .66 * haze + vec3(.52, .33, .66) * (.53 * near + .29 * far));
    } else if (look == 11.0) {
      // Flame, far-bank embers, and refraction in the water beneath the lantern.
      float shore = .008 * sin(uv.x * 13.1);
      float water = 1.0 - smoothstep(.135 + shore, .285 + shore, uv.y);
      float lantern = shotMask(uv, vec2(.28, .30), vec2(8.9, 4.4));
      float breath = .55 + .24 * sin(t * 4.8) + .21 * sin(t * 7.1 + .95);
      float current = sin(uv.y * 97.0 + t * 2.9 + .72 * sin(uv.x * 24.0));
      vec2 bend = vec2(.010 * current, .002 * cos(uv.x * 19.0 + t * 2.2)) * water;
      vec3 refracted = texture2D(frameMap, filmUv + bend * frameScale).rgb;
      float ember = mote(uv, vec2(30.0, 14.0), vec2(.23, .43), 51.0);
      delta = (refracted - texture2D(frameMap, filmUv).rgb) * water * .72
        + vec3(.24, .112, .032) * lantern * (.31 * breath + .23 * current * water)
        + vec3(.24, .115, .044) * ember * .81 * shotMask(uv, vec2(.34, .40), vec2(4.2, 2.8));
    } else if (look == 12.0) {
      // Stretched silhouettes move along the lit stairs while Spike holds position.
      float floorLight = smoothstep(.11, .51, film.g);
      float floorEdge = 1.0 - shotMask(uv, vec2(.55, .30), vec2(4.45, 1.38));
      vec2 path = vec2(uv.x + .16 * (1.0 - uv.y), uv.y);
      float crossing = mod(t + 2.0, 14.0) - 2.0;
      float passer = shotMask(path, vec2(.029 + crossing * .112, .45), vec2(31.0, 1.95));
      float follower = shotMask(path, vec2(-.18 + crossing * .142, .59), vec2(43.0, 2.55));
      float flake = mote(uv, vec2(37.0, 16.0), vec2(.62, .42), 14.0);
      delta = floorLight * floorEdge * (-film * (.32 * passer + .22 * follower)
        + vec3(.34, .46, .38) * flake * .25);
    } else if (look == 13.0) {
      // A quiet follow spot catches the stage haze and loose vanes.
      float sides = 1.0 - shotMask(uv, vec2(.61, .32), vec2(4.7, 1.35));
      float spotlight = shotMask(vec2(uv.x + .22 * (uv.y - .50), uv.y),
        vec2(.49 + .29 * sin(t * .71 - 1.2), .75), vec2(8.7, 1.16));
      float lit = smoothstep(.075, .42, film.r);
      delta = vec3(.129, .115, .125) * spotlight * (.31 + .69 * lit) * sides;
      for (int i = 0; i < 5; i++) {
        float n = float(i);
        float fall = mod(t + 1.63 * n, 14.5) * (.093 + .014 * n);
        vec2 anchor = vec2(.70 + .063 * n + .027 * sin(t * 1.25 + n), 1.05 + .028 * n - fall);
        vec2 q = (uv - anchor) * vec2(2.3, 1.0);
        float angle = .95 * sin(t * 2.6 + n) + .53;
        q = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * q;
        q.x += q.y * q.y * 19.0;
        float edge = length(q * vec2(143.0, 48.0));
        float softness = clamp(fwidth(edge) * .31, .20, .46);
        float vane = 1.0 - smoothstep(.79 - softness, .79 + softness, edge);
        float rim = (1.0 - smoothstep(.52, 1.1, length((q - vec2(.004, .004)) * vec2(187.0, 53.0)))) * .42;
        delta += sides * (vec3(.099, .081, .096) * rim - film * .48 * vane);
      }
    } else if (look == 14.0) {
      // A far-off green signal reflects in separate bands of moving water.
      float bay = smoothstep(.52, .68, uv.x) * (1.0 - smoothstep(.49, .64, uv.y));
      float slender = shotMask(uv, vec2(.82, .46), vec2(mix(4.1, 10.5, uv.y), 1.7));
      float tide = sin(uv.y * (112.0 + 38.0 * uv.y) + t * 2.3 + 1.25 * sin(uv.x * 31.0 - t * 1.6));
      float swell = sin(uv.y * 62.0 - t * 1.9 + uv.x * 18.0);
      float green = .40 + .32 * sin(t * 1.12);
      float beacon = shotMask(uv, vec2(.82, .645), vec2(69.0, 47.0));
      float halo = shotMask(uv, vec2(.82, .645), vec2(29.0, 18.0));
      vec3 current = texture2D(frameMap, filmUv + frameScale * vec2(.012 * tide * bay, .0015 * swell * bay)).rgb;
      float glitter = pow(max(0.0, tide * .62 + swell * .38), 5.0);
      float broken = smoothstep(-.16, .88, sin(uv.x * 62.0 + uv.y * 21.0 + t * 1.09)
        * sin(uv.x * 38.0 - uv.y * 41.0 - t * .86));
      delta = (current - texture2D(frameMap, filmUv).rgb) * bay * .62
        + vec3(.014, .19, .115) * (glitter * bay * slender * green * (.13 + .87 * broken)
          + (beacon + .16 * halo) * green * .69);
    }
    return settled > 0.5 ? whole : max(film + delta * shotMotion, vec3(0.0));
  }
`;

