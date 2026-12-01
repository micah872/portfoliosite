import * as THREE from './three.module.min.js';
import { shotMotionShader } from './shot-motion.js';

export const screenWidth = 11.06;
export const screenHeight = 4.82;
const lookModes = {
  neon: 1, wash: 2, memory: 3, karaoke: 4, multiverse: 5, headlights: 6,
  ink: 7, charcoal: 8, weathered: 9, bloom: 10, lantern: 11, cel: 12, stage: 13, water: 14
};

export function makeFilmSurface({ interactive = false } = {}) {
  const uniforms = {
    frameMap: { value: null },
    letteringMap: { value: null },
    printKind: { value: 0 },
    frameScale: { value: new THREE.Vector2(1, 1) },
    frameOffset: { value: new THREE.Vector2() },
    aperture: { value: 0 },
    exposure: { value: 0 },
    look: { value: 0 },
    revealProgress: { value: 1 },
    registration: { value: 0 },
    shotTime: { value: 0 },
    shotMotion: { value: 0 },
    lanternOut: { value: 0 },
    matchKind: { value: 0 },
    matchTime: { value: 0 },
    dotCount: { value: 120 },
    sceneTint: { value: new THREE.Color(0xffffff) },
    grounded: { value: 0 }
  };
  if (interactive) {
    uniforms.lightSpot = { value: new THREE.Vector2(.50, .43) };
    uniforms.lightStrength = { value: .18 };
    uniforms.paper = { value: new THREE.Color(0x0c0c0d) };
  }
  const surface = new THREE.ShaderMaterial({
    uniforms,
    defines: interactive ? { INTERACTIVE_PRINT: 1 } : {},
    toneMapped: false,
    vertexShader: `
      varying vec2 screenUv;
      void main() {
        screenUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D frameMap;
      uniform sampler2D letteringMap;
      uniform float printKind;
      uniform vec2 frameScale;
      uniform vec2 frameOffset;
      uniform float aperture;
      uniform float exposure;
      uniform float look;
      uniform float revealProgress;
      uniform float registration;
      uniform float shotTime;
      uniform float shotMotion;
      uniform float lanternOut;
      uniform float matchKind;
      uniform float matchTime;
      uniform float dotCount;
      uniform vec3 sceneTint;
      uniform float grounded;
      varying vec2 screenUv;

      #ifdef INTERACTIVE_PRINT
      uniform vec2 lightSpot;
      uniform float lightStrength;
      uniform vec3 paper;

      vec3 inkBleed(vec3 pigment) {
        vec2 tile = floor(screenUv * vec2(516.0, 225.0));
        float speckle = fract(sin(dot(tile, vec2(43.981, 97.117))) * 14523.847);
        float variation = (speckle - 0.5) * 0.038;
        float leftEdge = smoothstep(0.0, 0.13, screenUv.x + variation);
        float rightEdge = 1.0 - smoothstep(0.78, 0.99, screenUv.x + variation);
        float topEdge = 1.0 - smoothstep(0.82, 1.0, screenUv.y + variation);
        float bottomEdge = smoothstep(0.0, 0.18, screenUv.y + variation);
        vec2 bounds = min(screenUv, 1.0 - screenUv);
        float bleed = leftEdge * rightEdge * topEdge * bottomEdge;
        bleed *= smoothstep(0.001, 0.038, min(bounds.x, bounds.y));

        vec2 delta = screenUv - lightSpot;
        vec2 streak = vec2(delta.x, (delta.y - 0.53 * delta.x) * 0.73);
        float nearLight = exp(-16.0 * dot(streak, streak));
        float light = nearLight * nearLight * lightStrength * bleed;
        float grit = mix(0.17, 1.0, smoothstep(0.55, 0.99, speckle));
        vec3 liftedInk = pigment * (1.0 + 0.39 * light);
        liftedInk += vec3(0.094, 0.007, 0.043) * (0.6 * light + 0.6 * light * grit);
        return mix(paper, liftedInk, bleed);
      }
      #endif

      vec3 neonPrint(vec3 linearColor, vec2 filmUv) {
        vec3 source = sqrt(max(linearColor, vec3(0.0)));
        float value = dot(source, vec3(0.26, 0.51, 0.23));
        float cyan = smoothstep(0.015, 0.24, source.b - source.r);
        float pencil = value * 7.0;
        float tone = (floor(pencil) + smoothstep(0.28, 0.72, fract(pencil))) / 7.0;
        vec3 ink = vec3(0.041, 0.035, 0.092);
        vec3 middle = mix(vec3(0.76, 0.11, 0.48), vec3(0.14, 0.40, 0.74), cyan);
        vec3 bright = mix(vec3(1.0, 0.50, 0.78), vec3(0.52, 0.86, 1.0), cyan);
        vec3 plate = mix(ink, middle, smoothstep(0.085, 0.51, tone));
        plate = mix(plate, bright, smoothstep(0.33, 0.79, tone));

        vec2 paper = vec2(screenUv.x, screenUv.y * 0.436);
        vec2 grid = mat2(0.92, -0.39, 0.39, 0.92) * paper * dotCount;
        float distanceToDot = length(fract(grid) - 0.5);
        float radius = 0.17 + 0.33 * tone;
        float softEdge = min(0.16, max(0.03, fwidth(distanceToDot) * 0.65));
        float dots = 1.0 - smoothstep(radius - softEdge, radius + softEdge, distanceToDot);
        float neon = smoothstep(0.16, 0.57, value);
        plate = mix(plate * (1.0 - 0.36 * neon), plate * (1.0 + 0.13 * neon), dots);

        // Catch the existing diagonal light trails on the left plate.
        vec2 smear = vec2(0.004, 0.0014);
        vec3 trail = sqrt(max(texture2D(frameMap, filmUv - smear).rgb, vec3(0.0)));
        float ridge = max(trail.b - source.b, 0.0);
        float leftLight = cyan * (1.0 - smoothstep(0.24, 0.65, screenUv.x));
        plate += vec3(0.03, 0.33, 0.56) * smoothstep(0.015, 0.24, ridge) * leftLight;

        float face = smoothstep(0.02, 0.2, source.r - source.b) * smoothstep(0.27, 0.75, value);
        vec3 printColor = mix(plate, source, 0.23 + face * 0.56);
        if (registration > 0.001) {
          // Sample the two ink passes on opposite sides of the aligned print.
          vec2 offset = vec2(0.014, 0.005) * registration;
          vec3 pinkPlate = sqrt(max(texture2D(frameMap, filmUv - offset).rgb, vec3(0.0)));
          vec3 bluePlate = sqrt(max(texture2D(frameMap, filmUv + offset).rgb, vec3(0.0)));
          float pinkInk = max(pinkPlate.r - source.r, 0.0);
          float blueInk = max(bluePlate.b - source.b, 0.0);
          float split = registration * (0.47 + 0.53 * dots);
          printColor += split * (pinkInk * vec3(1.25, 0.16, 0.69)
            + blueInk * vec3(0.13, 0.91, 1.27));
          printColor *= 1.0 - split * 0.22 * max(source.r - pinkPlate.r, 0.0);
        }
        return printColor * printColor;
      }

      float grainAt(vec2 cell) {
        return fract(sin(dot(cell, vec2(119.17, 53.21))) * 43758.5453);
      }

      float rainStrokes(vec2 uv, vec2 cells, float speed, float seed) {
        vec2 grid = vec2((uv.x + uv.y * .115) * cells.x, uv.y * cells.y);
        float lane = floor(grid.x);
        grid.y += grainAt(vec2(lane, seed)) * 14.7
          + shotTime * speed * (.73 + .54 * grainAt(vec2(lane, seed * 2.8)));
        vec2 cell = floor(grid);
        vec2 offset = fract(grid);
        float scatter = grainAt(cell + seed);
        float center = .23 + .54 * grainAt(cell + 2.7 * seed);
        float length = .18 + .44 * scatter;
        float across = abs(offset.x - center);
        float feather = clamp(fwidth(grid.x) * .48, .035, .118);
        float stroke = 1.0 - smoothstep(.026, .074 + feather, across);
        float tail = smoothstep(.06, .18, offset.y) * (1.0 - smoothstep(length, length + .11, offset.y));
        return stroke * tail * smoothstep(.63, .98, scatter);
      }

      vec3 animateJoiShot(vec3 film) {
        vec2 uv = screenUv;
        float sky = smoothstep(.50, .69, uv.x) * (1.0 - .59 * smoothstep(.64, .92, uv.y));
        vec2 aroundK = (uv - vec2(.686, .255)) * vec2(24.0, 4.5);
        float distanceFromK = smoothstep(.32, 1.12, length(aroundK));
        float rain = .32 * rainStrokes(uv, vec2(174.0, 25.0), 6.7, 13.0)
          + .79 * rainStrokes(uv, vec2(108.0, 15.0), 5.9, 41.0)
          + .20 * rainStrokes(uv, vec2(61.0, 13.0), 7.2, 61.0);

        // Confine the light change to the hologram; its outline and perspective stay fixed.
        float plate = smoothstep(.035, .17, uv.x) * (1.0 - smoothstep(.42, .53, uv.x));
        float luminous = smoothstep(.095, .52, max(film.b, film.r));
        float scanLine = abs(fract(uv.y * 1.31 + shotTime * .41) - .5);
        float scan = 1.0 - smoothstep(.015, .112, scanLine);
        float scanPhase = uv.y * 735.0;
        float fineLines = .76 + .24 * sin(scanPhase) * (1.0 - smoothstep(.72, 3.14, fwidth(scanPhase)));
        vec3 shimmer = vec3(.031, .041, .077) * plate * luminous * scan * fineLines;
        vec3 rainLight = mix(vec3(.067, .032, .073), vec3(.040, .068, .113), smoothstep(.61, .94, uv.x));
        vec3 droplets = rainLight * rain * sky * distanceFromK;
        return film + shotMotion * (shimmer + droplets);
      }

      vec3 pigmentWash(vec3 linearColor) {
        vec3 pigment = sqrt(max(linearColor, vec3(0.0)));
        float luminance = dot(pigment, vec3(0.24, 0.62, 0.14));
        float sky = smoothstep(0.51, 0.84, luminance) * smoothstep(-0.07, 0.26, pigment.b - pigment.r);
        vec3 stock = vec3(0.94, 0.96, 0.89);
        pigment = mix(pigment, stock, 0.19 * sky);
        float fibre = grainAt(floor(screenUv * vec2(650.0, 284.0)));
        float paperBite = grainAt(floor(screenUv * vec2(190.0, 82.0)));
        pigment *= 0.965 + 0.048 * fibre + 0.036 * paperBite;

        // The wash travels diagonally along the pennants on the source frame.
        float along = 0.57 * screenUv.x + 0.43 * (1.0 - screenUv.y);
        along += 0.038 * sin(screenUv.y * 17.0) + (paperBite - 0.5) * 0.039;
        float wet = smoothstep(-0.17, 0.08, revealProgress * 1.15 - along);
        vec3 underpainting = mix(vec3(0.083, 0.14, 0.17), pigment * 0.71, min(0.77, revealProgress + 0.09));
        vec3 result = mix(underpainting, pigment, wet);
        return result * result;
      }

      vec3 archivalPrint(vec3 linearColor, vec2 filmUv) {
        vec3 pigment = sqrt(max(linearColor, vec3(0.0)));
        float luma = dot(pigment, vec3(0.26, 0.59, 0.15));
        float warmth = 1.0 - smoothstep(0.21, 0.82, luma);
        pigment = pigment * vec3(1.027, 0.994, 0.943) + vec3(0.036, 0.021, 0.012) * warmth;
        float developed = smoothstep(.09, .84, revealProgress);
        pigment = mix(vec3(luma) * vec3(.96, .84, .68), pigment, .57 + .43 * developed);
        vec2 offset = vec2(0.006, 0.009);
        vec3 spill = texture2D(frameMap, filmUv + offset).rgb
          + texture2D(frameMap, filmUv - offset).rgb
          + texture2D(frameMap, filmUv + vec2(offset.x, -offset.y)).rgb
          + texture2D(frameMap, filmUv + vec2(-offset.x, offset.y)).rgb;
        float halo = smoothstep(0.18, 0.87, dot(spill * 0.25, vec3(0.27, 0.60, 0.13)));
        pigment += halo * warmth * vec3(0.15, 0.078, 0.038);
        float grain = grainAt(floor(screenUv * vec2(620.0, 270.0))) - 0.5;
        pigment += grain * (0.032 + luma * 0.019);

        // Keep the brightest window reflections readable behind the two lines.
        vec2 window = (screenUv - vec2(0.5, 0.74)) * vec2(5.1, 4.4);
        pigment *= 1.0 - 0.32 * exp(-dot(window, window));
        return max(pigment, vec3(0.0)) * max(pigment, vec3(0.0));
      }

      float lightPool(vec2 point, vec2 stretch) {
        vec2 distance = (screenUv - point) * stretch;
        return exp(-dot(distance, distance));
      }

      vec3 printSample(vec2 uv) {
        return sqrt(max(texture2D(frameMap, uv).rgb, vec3(0.0)));
      }

      vec3 directedPrint(vec3 linearColor, vec2 filmUv) {
        vec3 pigment = sqrt(max(linearColor, vec3(0.0)));
        float light = dot(pigment, vec3(.25, .58, .17));
        vec3 ink = sqrt(max(sceneTint, vec3(0.0)));
        float p = revealProgress;
        float pulse = sin(3.14159 * p);
        float fine = grainAt(floor(screenUv * vec2(650.0, 278.0))) - .5;
        float coarse = grainAt(floor(screenUv * vec2(235.0, 127.0))) - .5;
        vec3 toned = pigment;

        if (look == 4.0) {
          // The blue karaoke lights scatter into a soft halo across the left field.
          float blue = smoothstep(.02, .29, pigment.b - pigment.r);
          float roomGlow = lightPool(vec2(mix(.17, .40, p), .62), vec2(2.3, 1.75));
          toned = mix(pigment, pigment * vec3(.88, .97, 1.06) + vec3(.012, .026, .045), blue * .62);
          toned += vec3(.037, .076, .124) * blue * roomGlow * (.25 + pulse * .62);
        } else if (look == 5.0) {
          // Split the doorway light into offset color passes, then bring Evelyn into register.
          float slip = pulse * (1.0 - smoothstep(.60, .92, p)) * .018;
          vec3 warm = printSample(filmUv - vec2(slip, .12 * slip));
          vec3 cool = printSample(filmUv + vec2(slip, -.12 * slip));
          vec3 channels = vec3(warm.r * 1.05, cool.g, cool.b * .91);
          toned = mix(pigment, channels, .46 + .32 * pulse);
          toned += .043 * vec3(.80, .56, .26) * lightPool(vec2(.73, .46), vec2(2.3, 2.7));
        } else if (look == 6.0) {
          // A single passing headlight follows the road through the still.
          float beam = lightPool(vec2(mix(.24, 1.14, p), mix(.21, .48, p)), vec2(6.6, 3.25));
          float road = smoothstep(.04, .49, 1.0 - screenUv.y);
          toned = pigment * vec3(.85, .95, 1.08);
          toned += beam * pulse * road * (vec3(.34, .27, .16) + pigment * .27);
        } else if (look == 7.0) {
          // Broken ink bands gather into still cobalt shadows.
          float band = grainAt(vec2(floor(screenUv.y * 66.0), 5.0)) - .5;
          float shift = .029 * band * pulse * (1.0 - smoothstep(.69, .92, p));
          vec3 stroke = printSample(filmUv + vec2(shift, 0.0));
          float eye = lightPool(vec2(.52, .59), vec2(3.8, 3.05));
          toned = mix(stroke * vec3(.93, .96, 1.10), vec3(.30, .42, .69), .14 * eye);
          toned += .062 * coarse * smoothstep(.08, .50, light);
        } else if (look == 8.0) {
          float dust = fine * .09 + coarse * .05;
          float edge = min(1.0, fwidth(light) * 9.0);
          vec3 earth = mix(vec3(.105, .090, .058), vec3(.87, .71, .45), smoothstep(.03, .91, light));
          float rubbed = smoothstep(-.08, .20, p - (screenUv.y * .43 + screenUv.x * .21 + dust));
          toned = mix(pigment, earth - .12 * edge + dust, .22 + .27 * rubbed);
        } else if (look == 9.0) {
          float edge = 1.0 - lightPool(vec2(.49, .50), vec2(2.0, 1.25));
          float lift = pulse * edge;
          vec3 faded = mix(vec3(light), pigment, .66) * vec3(1.06, .99, .83);
          toned = faded * (1.0 - .25 * edge - .22 * lift) + vec3(.026, .019, .010);
          toned += .055 * coarse * (1.0 - smoothstep(.49, .95, light));
        } else if (look == 10.0) {
          float bloom = lightPool(vec2(.53, .53), vec2(mix(5.0, 1.75, p), mix(4.3, 1.35, p)));
          vec3 saturated = vec3(light) + (pigment - vec3(light)) * (1.13 + pulse * .28);
          vec3 glow = mix(vec3(.38, .10, .45), vec3(.48, .22, .092), smoothstep(.48, .91, screenUv.x));
          toned = saturated + bloom * glow * (.10 + .21 * pulse);
        } else if (look == 11.0) {
          float lantern = lightPool(vec2(.27, .26), vec2(mix(4.0, 1.85, p), mix(3.7, 1.58, p)));
          float fibres = grainAt(floor(screenUv * vec2(463.0, 105.0))) - .5;
          toned = pigment * vec3(1.05, .99, .94) + lantern * vec3(.21, .106, .027) * (.27 + pulse * .70);
          toned += fibres * .059 * smoothstep(.08, .70, light);
        } else if (look == 12.0) {
          float step = light * 8.0;
          float plate = (floor(step) + smoothstep(.36, .70, fract(step))) / 8.0;
          vec3 washed = pigment * vec3(.92, 1.025, .98);
          toned = mix(washed, washed * (plate / max(light, .085)), .24);
          float firstBeat = smoothstep(.04, .16, p) - smoothstep(.25, .43, p);
          toned += vec3(.052, .094, .065) * firstBeat * lightPool(vec2(.27, .63), vec2(3.6, 3.0));
        } else if (look == 13.0) {
          float stageLight = lightPool(vec2(mix(.17, .62, p), .55), vec2(4.65, 1.63));
          vec3 silver = mix(vec3(light) * vec3(.97, .925, .955), pigment, .45);
          toned = silver * (.78 + .22 * smoothstep(.07, .73, light));
          toned += vec3(.23, .178, .167) * stageLight * pulse * (.17 + .83 * light);
        } else if (look == 14.0) {
          float wave = screenUv.y - .60 + .018 * sin(screenUv.x * 58.0 - p * 6.5);
          float shimmer = exp(-820.0 * wave * wave) * smoothstep(.34, .76, screenUv.x);
          float distance = lightPool(vec2(mix(.42, .83, p), .60), vec2(4.4, 1.19));
          toned = pigment * vec3(.83, 1.045, 1.07);
          toned += vec3(.028, .154, .128) * shimmer * distance * (.20 + pulse * .68);
        }

        toned = max(toned + fine * .020 + ink * .012 * (1.0 - light), vec3(0.0));
        return toned * toned;
      }

      ${shotMotionShader}

      vec3 printQuote(vec3 film) {
        vec2 uv = screenUv;
        vec2 mask = texture2D(letteringMap, uv).rg;
        float letter = max(mask.r, mask.g);
        float echo = texture2D(letteringMap, uv - vec2(.0025, -.004)).r * (1.0 - letter);
        if (letter + echo < .01) return film;
        float grain = grainAt(floor(uv * vec2(1060.0, 460.0)));
        if (printKind == 1.0) {
          vec2 passing = vec2(-.15 + mod(shotTime, 10.2) * .235, .48);
          float headlight = shotMask(uv, passing, vec2(10.5, 2.6)) * shotMotion;
          float pane = smoothstep(.002, .009, min(abs(uv.x - .378), abs(uv.x - .575)));
          vec3 ink = mix(vec3(.62, .52, .36), vec3(.93, .72, .43), headlight);
          vec3 ground = film + vec3(.044, .053, .041) * echo;
          return mix(ground, ink, letter * mix(.55, .88, pane) * (.89 + .11 * grain));
        }
        if (printKind == 2.0) {
          // Leave the paper texture inside the dark, water-based ink.
          vec3 ink = vec3(.011, .054, .069) * (.84 + .44 * grain);
          return mix(film, ink + film * .055, letter * (.93 + .06 * grain));
        }
        if (printKind == 3.0) {
          // Fixed phosphor lettering with a trace of the hologram's scan light.
          float scan = softBeat((fract(uv.y * 1.31 + shotTime * .41) - .5) * 13.0) * shotMotion;
          vec3 ink = mix(vec3(.86, .79, .84), vec3(.75, .34, .63), mask.g / max(.01, letter));
          vec3 ground = film + vec3(.033, .008, .068) * echo;
          return mix(ground, ink + scan * vec3(.07, .08, .13), letter * (.93 + .06 * grain));
        }
        float t = shotTime;
        float accent = mask.g / max(.01, letter);
        vec3 ink;
        vec3 base = film;
        float coverage = .93 + .06 * grain;
        if (printKind == 4.0) {
          // Silver print picks up the stage's moving light.
          float spot = shotMask(vec2(uv.x + .22 * (uv.y - .50), uv.y),
            vec2(.49 + .29 * sin(t * .71 - 1.2), .75), vec2(8.7, 1.16)) * shotMotion;
          ink = mix(vec3(.73, .63, .62), vec3(.98, .93, .91), spot);
        } else if (printKind == 5.0) {
          // Matte enamel along the road. The frame and its lettering both hold.
          ink = mix(vec3(.77, .68, .53), vec3(.94, .80, .60), accent);
          ink *= .91 + .16 * grain;
          base *= 1.0 - .24 * echo;
        } else if (printKind == 6.0) {
          // Fine ink edges and a thread of cobalt reflected through them.
          float wave = pow(max(0.0, sin(uv.x * 11.0 + uv.y * 5.0 - t * 2.15)), 5.0) * shotMotion;
          ink = mix(vec3(.67, .78, .85), vec3(.22, .53, .90), accent) + vec3(.081, .14, .25) * wave;
          base += vec3(.014, .028, .077) * echo;
        } else if (printKind == 7.0) {
          // A warm charcoal rub with uneven grain where the tree light catches.
          float timber = smoothstep(.28, .84, sin((uv.x + .29 * uv.y) * 28.0 - t * .71)) * shotMotion;
          float dust = grainAt(floor(uv * vec2(614.0, 248.0)));
          ink = mix(vec3(.92, .78, .58), vec3(.96, .81, .52), accent) + vec3(.054, .034, .015) * timber;
          coverage *= .89 + .11 * smoothstep(.09, .77, dust);
          base *= 1.0 - .20 * echo;
        } else if (printKind == 8.0) {
          // The coarse, worn finish comes from the ground in the shot.
          float scuff = grainAt(floor(vec2(uv.x + uv.y * .07, uv.y) * vec2(693.0, 216.0)));
          float shadow = .52 + .48 * sin(uv.x * 12.0 - uv.y * 8.0 + t * 1.18);
          ink = mix(vec3(.76, .56, .39), vec3(.83, .68, .47), accent) * (1.0 - .20 * shadow * shotMotion);
          coverage *= .78 + .22 * smoothstep(.11, .61, scuff);
        } else if (printKind == 9.0) {
          // Offset graphite in the staircase print, angled with the treads.
          float floor = shotMask(vec2(uv.x + .16 * (1.0 - uv.y), uv.y),
            vec2(.029 + (mod(t + 2.0, 14.0) - 2.0) * .112, .45), vec2(24.0, 1.95)) * shotMotion;
          ink = mix(vec3(.018, .066, .055), vec3(.032, .105, .082), accent);
          ink += film * (.11 - .045 * floor);
        } else if (printKind == 10.0) {
          // A reflection from the bay passes through the pale sea-green ink.
          float ripple = pow(max(0.0, sin(uv.y * 96.0 + t * 3.1 + sin(uv.x * 16.0))), 4.0) * shotMotion;
          ink = mix(vec3(.57, .76, .68), vec3(.45, .79, .66), accent) + vec3(.035, .13, .102) * ripple;
          base += vec3(.012, .043, .039) * echo;
        } else if (printKind == 11.0) {
          // Light from the paper lantern brings out the grain in the lettering.
          float breath = (.55 + .24 * sin(t * 4.8) + .21 * sin(t * 7.1 + .95)) * shotMotion;
          ink = mix(vec3(.85, .68, .43), vec3(.96, .74, .46), accent) + vec3(.13, .073, .020) * breath;
          base += vec3(.034, .011, .006) * echo;
        } else if (printKind == 12.0) {
          // Dark blue type takes on the scattered light of the karaoke wall.
          float beam = .5 + .5 * sin(uv.x * 25.0 + uv.y * 15.0 - t * 2.15);
          ink = mix(vec3(.013, .047, .102), vec3(.022, .065, .144), accent)
            + vec3(.025, .030, .042) * beam * shotMotion;
          coverage *= .90 + .10 * grain;
        } else if (printKind == 13.0) {
          // A pair of printed color passes stays on opposite sides of Evelyn.
          float slip = .0025 + .0016 * sin(uv.y * 21.0 - t * 4.0) * shotMotion;
          vec2 twin = texture2D(letteringMap, uv + vec2(slip, -.002)).rg;
          float edge = max(twin.r, twin.g) * (1.0 - letter);
          ink = mix(vec3(.84, .65, .33), vec3(.91, .53, .26), accent);
          base += vec3(.115, .035, .061) * edge;
        } else {
          // The colors of the sky tint the lettering while stars move across it.
          float dust = mote(uv, vec2(43.0, 17.0), vec2(.38, .33), 21.0) * shotMotion;
          ink = mix(vec3(.81, .53, .76), vec3(.97, .62, .36), accent) + vec3(.12, .16, .18) * dust;
          base += vec3(.067, .022, .056) * echo;
        }
        return mix(base, ink, letter * coverage);
      }

      void main() {
        vec3 black = vec3(0.004, 0.0045, 0.006);
        #ifndef INTERACTIVE_PRINT
        if (exposure <= 0.0) {
          gl_FragColor = vec4(black, 1.0);
          #include <colorspace_fragment>
          return;
        }
        #endif
        vec2 filmUv = screenUv * frameScale + frameOffset;
        vec3 frameColor = texture2D(frameMap, filmUv).rgb;
        if (look == 1.0) frameColor = neonPrint(frameColor, filmUv);
        if (look == 2.0) frameColor = pigmentWash(frameColor);
        if (look == 3.0) frameColor = archivalPrint(frameColor, filmUv);
        if (look >= 4.0) frameColor = directedPrint(frameColor, filmUv);
        if (shotMotion > 0.0) frameColor = animateShot(frameColor, filmUv);
        if (matchKind > 0.0) frameColor = carryAcrossCut(frameColor, filmUv);
        frameColor *= 1.0 - grounded * .53 * (1.0 - smoothstep(0.02, 0.56, screenUv.y));
        if (lanternOut > 0.0) {
          // Lower the light along the lantern and its reflection before losing the rest of the print.
          float lantern = shotMask(screenUv, vec2(.28, .28), vec2(6.5, 2.9));
          float ember = shotMask(screenUv, vec2(.28, .24), vec2(12.5, 4.7));
          frameColor *= 1.0 - lanternOut * (.43 * lantern + .38 * ember);
        }
        if (printKind > .5) frameColor = printQuote(frameColor);
        vec2 centered = screenUv - 0.5;
        float opening = smoothstep(-0.08, 0.055, aperture * 1.13 - abs(centered.y) * 2.0);
        vec2 lens = (screenUv - vec2(.49, .54)) * vec2(1.1, .85);
        float falloff = 1.025 - .23 * dot(lens, lens);
        float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
        vec3 phosphor = frameColor * exposure * falloff * (.983 + .035 * grain);
        vec3 projected = mix(black, phosphor + black * 0.45, opening * min(exposure * 4.0, 1.0));
        #ifdef INTERACTIVE_PRINT
        projected = inkBleed(projected);
        #endif
        gl_FragColor = vec4(projected, 1.0);
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(screenWidth, screenHeight), surface);
  return { mesh, uniforms };
}

export function setFilmFrame(uniforms, texture, look, { tint = 0xffffff, ground = false } = {}) {
  const imageRatio = texture.image.width / texture.image.height;
  const screenRatio = screenWidth / screenHeight;
  const x = Math.min(1, screenRatio / imageRatio);
  const y = Math.min(1, imageRatio / screenRatio);
  uniforms.frameScale.value.set(x, y);
  uniforms.frameOffset.value.set((1 - x) / 2, (1 - y) / 2);
  uniforms.frameMap.value = texture;
  uniforms.look.value = lookModes[look] ?? 0;
  uniforms.sceneTint.value.setHex(tint);
  uniforms.grounded.value = ground ? 1 : 0;
}
