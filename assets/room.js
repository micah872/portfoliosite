import * as THREE from './three.module.min.js';
import { makeFilmSurface, screenHeight, screenWidth, setFilmFrame } from './film-surface.js?v=last-light';
import { sampleSpill } from './shot-motion.js';
import { roomCues, roomFields } from './room-cues.js';
import { renderQuotePrint } from './screen-lettering.js?v=art-reel-3';

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const up = new THREE.Vector3(0, 1, 0);
const screenCenter = new THREE.Vector3(0, 3.64, -6.645);
const fixtureColor = new THREE.Color(0x9e7656);
const houseCueEnd = 685;
const ignitionDelay = 288;
const closingHold = 900;
const finaleLength = 3000;
const roomBlendMs = 390;
const lightsDownMs = 880;
const matchCuts = {
  'gatsby/kubo': { kind: 1, length: 345, cutAt: 142 },
  'joi/perks': { kind: 2, length: 116, cutAt: 116 },
  'lost/didi': { kind: 3, length: 294, cutAt: 131 },
  'entergalactic/joi': { kind: 4, length: 315, cutAt: 143 },
  'titan/vinland': { kind: 5, length: 278, cutAt: 129 },
  'bebop/swan': { kind: 6, length: 282, cutAt: 124 }
};

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: .82, ...options });
}

function box(parent, mat, w, h, d, x, y, z) {
  const part = new THREE.Mesh(unitBox, mat);
  part.scale.set(w, h, d);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function roundedGeometry(width, height, depth, corner) {
  const r = corner;
  const w = width / 2;
  const h = height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: .035,
    bevelSize: .035, bevelSegments: 2, curveSegments: 7
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function part(parent, geometry, mat, x, y, z) {
  const item = new THREE.Mesh(geometry, mat);
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

function clothTexture() {
  const side = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(side, side);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const i = (y * side + x) * 4;
      const noise = Math.imul(x + 17, y + 43) ^ Math.imul(x + y, 569);
      const thread = (x + y % 2) % 3 === 0 ? 10 : 0;
      const value = 229 - thread - (noise & 15);
      pixels.data.set([value, value, value, 255], i);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.7, 1);
  return texture;
}

function aisleGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  const paint = canvas.getContext('2d');
  const falloff = paint.createRadialGradient(24, 24, 1, 24, 24, 24);
  falloff.addColorStop(0, 'rgb(255 255 255 / .75)');
  falloff.addColorStop(.42, 'rgb(255 255 255 / .29)');
  falloff.addColorStop(1, 'rgb(255 255 255 / 0)');
  paint.fillStyle = falloff;
  paint.fillRect(0, 0, 48, 48);
  return new THREE.CanvasTexture(canvas);
}

function seating(scene, mats) {
  const placements = [];
  const step = new THREE.MeshBasicMaterial({ color: 0xa07e58, toneMapped: false });
  const glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(.78, .36), new THREE.MeshBasicMaterial({
    color: 0xbd834b,
    map: aisleGlowTexture(),
    opacity: .29,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }), 27);
  const glowPosition = new THREE.Object3D();
  glowPosition.rotation.x = -Math.PI / 2;
  let glowIndex = 0;
  const pitch = 1.43;
  const aisleWidth = 1.09;
  const centerBank = Array.from({ length: 9 }, (_, index) => (index - 4) * .81).filter(x => x !== 0);
  const seatPositions = [...centerBank, -6.87, -5.99, -5.11, 5.11, 5.99, 6.87];
  for (let row = 0; row < 9; row++) {
    const z = -2.52 + row * pitch;
    const floor = .09 + row * .155;
    box(scene, mats.riser, 15.55, floor, pitch, 0, floor / 2 - .015, z);
    for (const x of [-4.20, 0, 4.20]) {
      const position = z - pitch / 2 + .061;
      box(scene, mats.carpet, aisleWidth, .032, pitch, x, floor + .005, z).receiveShadow = true;
      box(scene, mats.trim, aisleWidth, .027, .09, x, floor - .02, z - pitch / 2 + .038);
      box(scene, mats.black, .46, .008, .066, x, floor + .019, position);
      box(scene, step, .37, .006, .014, x, floor + .024, position);
      glowPosition.position.set(x, floor + .028, position + .13);
      glowPosition.updateMatrix();
      glows.setMatrixAt(glowIndex++, glowPosition.matrix);
    }
    for (const [seat, x] of seatPositions.entries()) {
      const yaw = .026 * x;
      placements.push({ x, y: floor, z: z - .20 * (x / 7) ** 2, row, seat, yaw });
    }
  }

  scene.add(glows);
  const dummy = new THREE.Object3D();
  const colors = [new THREE.Color(0xd7c5c2), new THREE.Color(0xd3c7c4), new THREE.Color(0xc5b7b7)];
  function seatMatrix(seat, x, y, z, pitch) {
    const sin = Math.sin(seat.yaw);
    const cos = Math.cos(seat.yaw);
    dummy.position.set(seat.x + cos * x + sin * z, seat.y + y, seat.z - sin * x + cos * z);
    dummy.rotation.set(pitch, seat.yaw, 0, 'YXZ');
    dummy.updateMatrix();
    return dummy.matrix;
  }
  function placeInstances(geometry, mat, y, z, pitch, flip, tint) {
    const instances = new THREE.InstancedMesh(geometry, mat, placements.length);
    for (const [index, seat] of placements.entries()) {
      instances.setMatrixAt(index, seatMatrix(seat, 0, y, z, pitch));
      if (tint) instances.setColorAt(index, colors[(seat.row + flip * seat.seat) % colors.length]);
    }
    instances.castShadow = true;
    instances.receiveShadow = true;
    scene.add(instances);
  }

  const seatBack = roundedGeometry(.71, .79, .15, .12);
  const vertices = seatBack.attributes.position;
  for (let vertex = 0; vertex < vertices.count; vertex++) {
    const x = vertices.getX(vertex);
    const y = vertices.getY(vertex);
    const shoulder = THREE.MathUtils.smoothstep(y, .18, .42);
    vertices.setX(vertex, x * (1 - .12 * shoulder));
    vertices.setZ(vertex, vertices.getZ(vertex) + .048 * (Math.abs(x) / .39) ** 2 - .033 * shoulder);
  }
  seatBack.computeVertexNormals();
  placeInstances(seatBack, mats.seatBack, .78, .22, -.15, 2, true);
  placeInstances(roundedGeometry(.56, .50, .026, .098), mats.seatPiping, .75, .322, -.15, 1, false);
  placeInstances(roundedGeometry(.51, .45, .024, .080), mats.seatCloth, .75, .337, -.15, 1, true);
  placeInstances(roundedGeometry(.60, .63, .13, .135), mats.seatCloth, .445, -.124, -Math.PI / 2, 1, true);
  placeInstances(new THREE.BoxGeometry(.16, .40, .23), mats.trim, .23, .02, 0, 0, false);
  const arm = roundedGeometry(.098, .073, .63, .034);
  const arms = new THREE.InstancedMesh(arm, mats.arm, placements.length * 2);
  const cups = new THREE.InstancedMesh(new THREE.TorusGeometry(.043, .010, 6, 16), mats.trim, placements.length);
  for (const [index, seat] of placements.entries()) {
    for (const [j, offset] of [-.378, .378].entries()) {
      arms.setMatrixAt(index * 2 + j, seatMatrix(seat, offset, .64, -.065, 0));
    }
    cups.setMatrixAt(index, seatMatrix(seat, -.378, .707, -.30, -Math.PI / 2));
  }
  arms.receiveShadow = true;
  scene.add(arms, cups);
}

function projectionBooth(world, mats) {
  const source = new THREE.Vector3(1.18, 5.27, 12.48);
  box(world, mats.wall, 16.5, 6.8, .22, 0, 3.4, 13.08);
  box(world, mats.trim, 2.37, .93, .23, source.x, source.y, 12.95);
  box(world, mats.black, 2.08, .72, .045, source.x, source.y, 12.825);
  const barrel = part(world, new THREE.CylinderGeometry(.115, .142, .24, 24), mats.trim,
    source.x, source.y, 12.61);
  barrel.rotation.x = Math.PI / 2;
  const lens = new THREE.MeshBasicMaterial({ color: 0x20242c, toneMapped: false, side: THREE.DoubleSide });
  part(world, new THREE.CircleGeometry(.087, 32), lens, source.x, source.y, source.z);
  return { source, lens };
}

function projectionBeam(world, source) {
  const landing = screenCenter.clone();
  landing.z += .055;
  const halfFrame = new THREE.Vector2(screenWidth / 2, screenHeight / 2);
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const corners = geometry.attributes.position;
  for (let vertex = 0; vertex < corners.count; vertex++) {
    const rear = corners.getZ(vertex) > 0;
    const end = rear ? source : landing;
    const halfWidth = rear ? .065 : halfFrame.x;
    const halfHeight = rear ? .065 : halfFrame.y;
    corners.setXYZ(vertex, end.x + 2 * corners.getX(vertex) * halfWidth,
      end.y + 2 * corners.getY(vertex) * halfHeight, end.z);
  }
  geometry.computeBoundingSphere();

  const haze = new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: new THREE.Color(0xf4e6f3) },
      strength: { value: 0 },
      source: { value: source },
      landing: { value: landing },
      halfFrame: { value: halfFrame }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 farPoint;
      void main() {
        farPoint = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(farPoint, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      uniform float strength;
      uniform vec3 source;
      uniform vec3 landing;
      uniform vec2 halfFrame;
      varying vec3 farPoint;

      void main() {
        if (strength <= 0.0) discard;
        vec3 ray = farPoint - cameraPosition;
        float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        float density = 0.0;
        for (int i = 0; i < 12; i++) {
          vec3 samplePoint = cameraPosition + ray * ((float(i) + jitter) / 12.0);
          float along = clamp((samplePoint.z - source.z) / (landing.z - source.z), 0.0, 1.0);
          vec2 center = mix(source.xy, landing.xy, along);
          vec2 spread = mix(vec2(0.065), halfFrame, along);
          vec2 edge = abs(samplePoint.xy - center) / spread;
          float inside = 1.0 - smoothstep(0.42, 1.0, length(edge));
          float travel = smoothstep(0.04, 0.20, along) * (1.0 - smoothstep(0.48, 0.87, along));
          density += inside * travel;
        }
        float scatter = 1.0 - exp(-0.32 * density * length(ray) / 12.0);
        gl_FragColor = vec4(tint, strength * scatter * (0.96 + 0.08 * jitter));
        #include <colorspace_fragment>
      }
    `
  });
  world.add(new THREE.Mesh(geometry, haze));
  return haze.uniforms;
}

function exitDoor(wing, mats) {
  const doorCenter = -1.74;
  box(wing, mats.black, 1.06, 2.28, .18, 0, doorCenter, .16);
  box(wing, mats.trim, .971, 2.19, .061, 0, doorCenter, .275);
  box(wing, mats.door, .908, 2.121, .042, 0, doorCenter, .316);
  box(wing, mats.trim, .66, .042, .061, -.04, doorCenter - .07, .349);
  for (const x of [-.35, .27]) {
    box(wing, mats.black, .053, .087, .077, x, doorCenter - .07, .349);
  }
  box(wing, mats.trim, 1.02, .025, .13, 0, doorCenter - 1.07, .335);

  const sign = document.createElement('canvas');
  sign.width = 112;
  sign.height = 44;
  const ink = sign.getContext('2d');
  ink.fillStyle = '#231815';
  ink.fillRect(0, 0, sign.width, sign.height);
  ink.fillStyle = '#b57260';
  ink.font = 'bold 27px system-ui, sans-serif';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.fillText('EXIT', sign.width / 2, sign.height / 2);
  const map = new THREE.CanvasTexture(sign);
  map.colorSpace = THREE.SRGBColorSpace;
  const signFace = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  box(wing, mats.black, .376, .166, .085, 0, -.48, .24);
  part(wing, new THREE.PlaneGeometry(.334, .131), signFace, 0, -.48, .287);
}

function screenCurtain(world, side, fabric) {
  const cloth = new THREE.PlaneGeometry(.66, 5.32, 56, 22);
  const vertices = cloth.attributes.position;
  for (let index = 0; index < vertices.count; index++) {
    const across = vertices.getX(index) / .66 + .5;
    const drop = .5 - vertices.getY(index) / 5.32;
    const hem = .012 * Math.cos(across * 27.0) * drop ** 8;
    const fold = Math.cos(across * 29 + Math.sin(drop * 4.6) * .27) * (.041 + .018 * drop);
    vertices.setXYZ(index, vertices.getX(index) * (1 - .12 * drop) + side * .078 * drop,
      vertices.getY(index) + hem, fold);
  }
  cloth.computeVertexNormals();
  const velvet = material(0x512b36, { roughness: .91, map: fabric, bumpMap: fabric, bumpScale: .014 });
  const panel = part(world, cloth, velvet, side * 6.06, 3.38, -6.44);
  panel.rotation.y = -side * .18;
}

function makeAuditorium(world) {
  const fabric = clothTexture();
  const mats = {
    trim: material(0x22242a, { roughness: .70, metalness: .10 }),
    wall: material(0x1d212a),
    acoustic: material(0x35343a, { map: fabric, bumpMap: fabric, bumpScale: .013 }),
    acousticDark: material(0x25262d, { map: fabric }),
    carpet: material(0x30282e, { roughness: .96, map: fabric, bumpMap: fabric, bumpScale: .008 }),
    riser: material(0x171920),
    seatBack: material(0x584149, { roughness: .88, map: fabric, bumpMap: fabric, bumpScale: .012 }),
    seatCloth: material(0x62474d, { roughness: .91, map: fabric, bumpMap: fabric, bumpScale: .011 }),
    seatPiping: material(0x302328, { roughness: .90, map: fabric }),
    arm: material(0x39383b, { roughness: .80, bumpMap: fabric, bumpScale: .007 }),
    door: material(0x3a302e, { roughness: .78, map: fabric }),
    black: material(0x101217)
  };
  world.background = new THREE.Color(0x08090d);
  world.fog = new THREE.Fog(0x08090d, 24, 47);
  const floor = box(world, mats.riser, 17.7, .12, 25.3, 0, -.11, 4.0);
  floor.receiveShadow = true;
  box(world, mats.wall, 17.4, .14, 25.0, 0, 6.90, 4.0);
  box(world, mats.acousticDark, 17.1, 6.8, .26, 0, 3.38, -7.31);
  box(world, mats.black, 14.4, .25, .56, 0, 6.18, -6.63);
  for (const x of [-6.12, -3.06, 0, 3.06, 6.12]) {
    box(world, mats.acousticDark, 2.86, .16, 22.65, x, 6.73, 4.6);
    box(world, mats.trim, .065, .032, 21.62, x - 1.48, 6.65, 4.25);
  }
  const fixtureLens = new THREE.MeshBasicMaterial({ color: fixtureColor, toneMapped: false });
  const houseLights = [];
  function addHouseLight(light) {
    houseLights.push({ light, level: light.intensity });
    world.add(light);
  }
  for (const side of [-1, 1]) {
    box(world, mats.wall, .26, 6.8, 25.0, side * 8.28, 3.4, 4.0);
    box(world, mats.trim, .23, .055, 22.7, side * 8.03, 1.58, 3.7);
    box(world, mats.trim, .26, .15, 22.7, side * 8.03, 6.07, 3.7);
    for (let section = 0; section < 10; section++) {
      const z = -5.75 + section * 1.86;
      box(world, section % 3 === 1 ? mats.acousticDark : mats.acoustic, .16, 4.02, 1.76, side * 8.06, 3.79, z);
      box(world, mats.trim, .25, 4.12, .038, side * 8.0, 3.77, z + .87);
    }
    for (const z of [-4.25, .90, 6.05]) {
      box(world, mats.trim, .20, .49, .23, side * 7.91, 2.36, z);
      box(world, fixtureLens, .018, .26, .036, side * 7.795, 2.34, z);
      const light = new THREE.PointLight(0xffbf8e, 2.9, 3.25, 2);
      light.position.set(side * 7.72, 2.22, z);
      addHouseLight(light);
    }
    const wing = new THREE.Group();
    wing.position.set(side * 6.65, 3.25, -6.72);
    wing.rotation.y = side * .16;
    world.add(wing);
    box(wing, mats.black, 1.73, 5.77, .21, 0, 0, 0);
    for (let slat = 0; slat < 5; slat++) {
      box(wing, slat % 2 === 0 ? mats.acoustic : mats.acousticDark,
        .295, 5.52, .12, -.645 + slat * .325, .045, .11);
    }
    if (side < 0) exitDoor(wing, mats);
    const sconceX = side < 0 ? -.66 : 0;
    box(wing, mats.trim, .138, .35, .17, sconceX, -1.36, .223);
    box(wing, fixtureLens, .086, .012, .056, sconceX, -1.535, .261);
    const endSconce = new THREE.PointLight(0xffc294, 2.25, 2.35, 2);
    endSconce.position.copy(wing.localToWorld(new THREE.Vector3(sconceX, -1.62, .36)));
    addHouseLight(endSconce);
  }
  box(world, mats.carpet, 15.5, .34, 3.06, 0, .144, -6.30).receiveShadow = true;
  box(world, mats.trim, 15.5, .028, .057, 0, .309, -4.777);
  box(world, mats.trim, screenWidth + .34, screenHeight + .3, .21, 0, screenCenter.y, -6.81);
  box(world, mats.black, screenWidth + .12, screenHeight + .12, .13, 0, screenCenter.y, -6.738);
  for (const side of [-1, 1]) {
    box(world, mats.black, .126, screenHeight + .26, .17, side * (screenWidth / 2 + .098), screenCenter.y, -6.694);
    screenCurtain(world, side, fabric);
  }
  box(world, mats.black, screenWidth + .27, .104, .17, 0, screenCenter.y + screenHeight / 2 + .059, -6.694);
  seating(world, mats);

  const roomFill = new THREE.HemisphereLight(0xc3b9c6, 0x383037, .59);
  world.add(roomFill);
  const key = new THREE.DirectionalLight(0xeedbd5, .78);
  key.position.set(-2.4, 7.6, 4.9);
  key.target.position.set(0, 1.6, -4.0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 8.5, bottom: -8, far: 29 });
  key.shadow.normalBias = .035;
  key.shadow.bias = -.0006;
  world.add(key, key.target);
  const houseFill = new THREE.PointLight(0xe7b996, 3.35, 8.5, 2);
  houseFill.position.set(-1.68, 4.35, 7.9);
  addHouseLight(houseFill);
  const screenLights = [-3.51, 0, 3.51].map(x => {
    const light = new THREE.PointLight(0xe67cda, 0, 14.5, 2);
    light.position.set(x, 3.03, -5.89);
    world.add(light);
    return light;
  });
  const curtainLights = [-1, 1].map(side => {
    const light = new THREE.SpotLight(0xffdbc2, 0, 8.2, .38, .92, 2);
    light.position.set(side * 3.81, 4.58, -4.69);
    light.target.position.set(side * 6.04, 3.14, -6.44);
    world.add(light, light.target);
    return light;
  });
  const projector = projectionBooth(world, mats);
  const { uniforms: screen, mesh: screenMesh } = makeFilmSurface();
  screenMesh.position.copy(screenCenter);
  world.add(screenMesh);
  return {
    screen,
    screenMesh,
    roomFill,
    houseLights,
    fixtureLens,
    beam: projectionBeam(world, projector.source),
    screenLights,
    curtainLights,
    projector
  };
}

function addReflectionLights(world) {
  return [6, 15].map(distance => {
    const light = new THREE.SpotLight(0xffffff, 0, distance, .35, .87, 2);
    world.add(light, light.target);
    return light;
  });
}

function sampleProjectedLight(image, scale, offset) {
  const sample = document.createElement('canvas');
  sample.width = 15;
  sample.height = 6;
  const paint = sample.getContext('2d', { willReadFrequently: true });
  paint.drawImage(image, offset.x * image.width, offset.y * image.height,
    scale.x * image.width, scale.y * image.height, 0, 0, 15, 6);
  const { data } = paint.getImageData(0, 0, 15, 6);
  return [0, 5, 10].map(start => {
    let r = 0;
    let g = 0;
    let b = 0;
    let weight = 0;
    let brightness = 0;
    for (let row = 0; row < 6; row++) {
      for (let column = start; column < start + 5; column++) {
        const index = (row * 15 + column) * 4;
        const luminance = (.2126 * data[index] + .7152 * data[index + 1] + .0722 * data[index + 2]) / 255;
        const visible = .18 + luminance * luminance * (row >= 3 ? 2.35 : 1.75);
        r += data[index] * visible;
        g += data[index + 1] * visible;
        b += data[index + 2] * visible;
        weight += visible;
        brightness += luminance;
      }
    }
    const normalization = 255 * weight;
    return {
      color: new THREE.Color().setRGB(r / normalization, g / normalization, b / normalization, THREE.SRGBColorSpace),
      gain: .8 + .64 * brightness / 30
    };
  });
}

export function buildRoom(canvas, { onSeated, onScreenPosition, onCaptionLight, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const world = new THREE.Scene();
  const { screen, screenMesh, roomFill, beam, screenLights, curtainLights, projector, houseLights, fixtureLens } = makeAuditorium(world);
  const reflectionLights = addReflectionLights(world);
  // Cache the room, screen spill, and the two directed light pools after the seat move.
  // The film and the light patterns can then move without redrawing the auditorium.
  const projectionPass = new THREE.Scene();
  const spill = new THREE.Vector2();
  const reflection = new THREE.Vector4();
  const plateUniforms = {
    auditorium: { value: null },
    litRoom: { value: null },
    reflectedRoom: { value: null },
    bounce: { value: spill },
    reflection: { value: reflection },
    previousRoom: { value: null },
    previousWeight: { value: 0 }
  };
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: plateUniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec2 plateUv;
      void main() {
        plateUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D auditorium;
      uniform sampler2D litRoom;
      uniform sampler2D reflectedRoom;
      uniform vec2 bounce;
      uniform vec4 reflection;
      uniform sampler2D previousRoom;
      uniform float previousWeight;
      varying vec2 plateUv;
      float onSeats(vec2 uv, float time, float style, float rate) {
        if (style < .5 || time < 0.0) return .74;
        float t = time * rate;
        if (style == 1.0) {
          float travel = sin(uv.y * (44.0 + 77.0 * uv.y) + t * 2.9
            + 1.32 * sin(uv.x * 38.0 - uv.y * 15.0 + t * .7));
          return .52 + .48 * smoothstep(-.70, .86, travel);
        }
        if (style == 2.0) {
          vec2 gutter = uv * vec2(83.0, 46.0);
          gutter.x += uv.y * 12.0;
          float lane = floor(gutter.x);
          float grain = fract(sin(lane * 6.735) * 723.81);
          float streak = smoothstep(.39, .86, sin(gutter.y + grain * 35.0 + t * (4.0 + grain * 3.0)));
          float edge = 1.0 - smoothstep(.22, .48, abs(fract(gutter.x) - .5));
          return .53 + .47 * streak * edge;
        }
        if (style == 3.0) {
          float pane = sin((uv.x + uv.y * .28) * 70.0 - t * 7.2 + sin(uv.y * 13.0));
          return .51 + .49 * smoothstep(-.46, .72, pane);
        }
        if (style == 4.0) {
          float leaves = sin(uv.x * 36.0 + uv.y * 19.0 - t * 1.7)
            * sin(uv.y * 34.0 - uv.x * 21.0 + t * 2.1);
          return .37 + .63 * smoothstep(-.38, .67, leaves);
        }
        if (style == 5.0) {
          float core = (uv.x + uv.y * .15 - (.45 + .14 * sin(t * 1.49))) * 10.0;
          return .38 + .62 * exp(-core * core);
        }
        vec2 beads = uv * vec2(24.0, 22.0) + vec2(.60, -.71) * t;
        float bead = 1.0 - smoothstep(.08, .48, length(fract(beads) - .5));
        return .56 + .44 * bead;
      }
      void main() {
        vec3 base = texture2D(auditorium, plateUv).rgb;
        if (bounce.x <= 0.0 && reflection.x <= 0.0 && previousWeight <= 0.0) {
          gl_FragColor = vec4(base, 1.0);
          return;
        }
        vec3 light = base * base;
        if (bounce.x > 0.0) {
          vec3 lift = texture2D(litRoom, plateUv).rgb;
          float side = 2.0 * plateUv.x - 1.0;
          float amount = bounce.x * (0.64 + 0.36 * side * bounce.y);
          light = mix(light, lift * lift, amount);
        }
        if (reflection.x > 0.0) {
          vec3 lit = texture2D(reflectedRoom, plateUv).rgb;
          float pattern = onSeats(plateUv, reflection.y, reflection.z, reflection.w);
          float distanceFalloff = .31 + .69 * smoothstep(.065, .39, plateUv.y);
          light += max(vec3(0.0), lit * lit - base * base) * reflection.x * pattern * distanceFalloff;
        }
        if (previousWeight > 0.0) {
          vec3 heldLight = texture2D(previousRoom, plateUv).rgb;
          light = mix(light, heldLight * heldLight, previousWeight);
        }
        gl_FragColor = vec4(sqrt(light), 1.0);
      }
    `
  }));
  plate.renderOrder = -1;
  plate.frustumCulled = false;
  const projectionScreen = screenMesh.clone();
  projectionPass.add(plate, projectionScreen);
  const bufferSize = new THREE.Vector2();
  let auditoriumFrame;
  let spillFrame;
  let reflectionFrame;
  let previousRoomFrame;
  let previousRoomAt = null;
  let auditoriumReady = false;
  let neutralReady = false;
  const lettering = new Map();
  const loader = new THREE.TextureLoader();
  let prepared;
  const camera = new THREE.PerspectiveCamera(36, 16 / 9, .075, 55);
  camera.position.set(0, 2.51, 7.56);
  camera.up.copy(up);
  const target = new THREE.Vector3(0, 3.0, -6.4);
  const screenBottomLeft = screenCenter.clone().add(new THREE.Vector3(-screenWidth / 2, -screenHeight / 2, 0));
  const screenBottomRight = screenCenter.clone().add(new THREE.Vector3(screenWidth / 2, -screenHeight / 2, 0));
  const screenTop = screenCenter.clone().add(new THREE.Vector3(0, screenHeight / 2, 0));
  const left = new THREE.Vector3();
  const right = new THREE.Vector3();
  const top = new THREE.Vector3();
  let revealCaption;
  let active = false;
  let frame = 0;
  let startedAt = null;
  let openingFilm = false;
  let closingFilm = false;
  let houseLevel = 0;
  let houseReturn;
  let restartedAt = null;
  let captionLight = 1;
  let ignitionAt = null;
  let duration = 0;
  let filmId;
  let roomCue;
  let shotStartedAt = null;
  let texture;
  let splice;
  let playRevision = 0;
  let availableSpill = 0;
  let screenSamples;
  let width = 0;
  let height = 0;

  function positionCaption() {
    camera.updateMatrixWorld();
    left.copy(screenBottomLeft).project(camera);
    right.copy(screenBottomRight).project(camera);
    top.copy(screenTop).project(camera);
    onScreenPosition((left.x + 1) * 50, (1 - top.y) * 50, (1 - (left.y + right.y) / 2) * 50, (right.x - left.x) * 50);
  }

  function installFilm(film) {
    const now = performance.now();
    houseReturn = houseLevel > 0 ? { at: now, from: houseLevel } : undefined;
    restartedAt = film.restart ? now : null;
    texture?.dispose();
    texture = film.texture;
    setFilmFrame(screen, texture, film.look, { tint: film.beamColor, ground: film.ground });
    const printTexture = lettering.get(film.id);
    for (const [id, previousPrint] of lettering) {
      if (id === film.id) continue;
      previousPrint.dispose();
      lettering.delete(id);
    }
    const usePrint = Boolean(film.print && printTexture);
    screen.printKind.value = usePrint ? film.print : 0;
    screen.letteringMap.value = usePrint ? printTexture : null;
    screenSamples = sampleProjectedLight(texture.image, screen.frameScale.value, screen.frameOffset.value);
    for (const [index, light] of screenLights.entries()) {
      light.color.setHex(film.colors[index]).lerp(screenSamples[index].color, .49);
    }
    beam.tint.value.setHex(film.beamColor);
    availableSpill = film.spill;
    duration = film.duration;
    filmId = film.id;
    roomCue = roomCues[filmId];
    for (const [index, light] of reflectionLights.entries()) {
      const [fromX, toX, toZ, angle, , color] = roomCue.pools[index];
      light.position.set(fromX, index === 0 ? 2.24 : 2.92, index === 0 ? -6.29 : -5.92);
      light.target.position.set(toX, index === 0 ? .33 : .55, toZ);
      light.angle = angle;
      light.color.setHex(color);
    }
    shotStartedAt = null;
    openingFilm = film.opening || film.restart;
    closingFilm = film.closing;
    ignitionAt = null;
    revealCaption = () => film.onReveal(usePrint);
    auditoriumReady = false;
  }

  function projectedExposure(now, elapsed, still) {
    if (!texture) return 0;
    if (still || !openingFilm) return 1;
    if (elapsed < ignitionDelay) return 0;
    ignitionAt ??= now;
    const time = now - ignitionAt;
    if (time >= 258) return 1;
    // The lamp catches, drops once, then reaches its working level.
    return .55 * THREE.MathUtils.smoothstep(time, 0, 76)
      - .36 * THREE.MathUtils.smoothstep(time, 74, 126)
      + .81 * THREE.MathUtils.smoothstep(time, 122, 258);
  }

  function releasePreviousRoom() {
    previousRoomFrame?.dispose();
    previousRoomFrame = undefined;
    previousRoomAt = null;
    plateUniforms.previousRoom.value = null;
    plateUniforms.previousWeight.value = 0;
  }

  function loadFilm(image, { id, print, lines }) {
    const imageLoading = loader.loadAsync(image).catch(() => loader.loadAsync(image + '?retry=1'));
    const maskLoading = print && lines?.length === 2 && !lettering.has(id)
      ? renderQuotePrint(id, lines).catch(error => {
        console.warn('Using the caption for ' + id + ' because its print could not load.', error);
        return null;
      })
      : null;
    return Promise.all([imageLoading, maskLoading]);
  }

  function dropPrepared() {
    const unplayed = prepared;
    prepared = undefined;
    unplayed?.loading.then(([unplayedTexture]) => unplayedTexture.dispose()).catch(() => {});
  }

  function holdOutgoingLight(now) {
    if (!auditoriumReady) return;
    renderer.getDrawingBufferSize(bufferSize);
    previousRoomFrame ??= new THREE.FramebufferTexture(bufferSize.x, bufferSize.y);
    projectionScreen.visible = false;
    renderer.render(projectionPass, camera);
    renderer.copyFramebufferToTexture(previousRoomFrame);
    projectionScreen.visible = true;
    previousRoomAt = now;
    plateUniforms.previousRoom.value = previousRoomFrame;
  }

  function drawMatch(now, still) {
    screen.matchKind.value = 0;
    if (!splice) return 1;
    if (still) {
      if (splice.next) installFilm(splice.next);
      splice = null;
      return 1;
    }
    splice.startedAt ??= now;
    const elapsed = now - splice.startedAt;
    if (elapsed >= splice.cutAt && splice.next) {
      holdOutgoingLight(now);
      installFilm(splice.next);
      splice.next = null;
    }
    if (elapsed >= splice.length) {
      splice = null;
      return 1;
    }
    if (elapsed < splice.artLength) {
      screen.matchKind.value = splice.kind;
      screen.matchTime.value = elapsed / splice.artLength;
    }
    const sinceCut = elapsed - splice.cutAt;
    const shutter = THREE.MathUtils.smootherstep(elapsed, 0, splice.cutAt)
      * (1 - THREE.MathUtils.smootherstep(sinceCut, 3, 78));
    const lampCatch = THREE.MathUtils.smoothstep(sinceCut, 46, 73)
      * (1 - THREE.MathUtils.smootherstep(sinceCut, 78, 145));
    return 1 - shutter * (splice.kind ? .24 : .31) - lampCatch * .085;
  }

  function renderAuditorium() {
    renderer.getDrawingBufferSize(bufferSize);
    if (!auditoriumFrame || auditoriumFrame.image.width !== bufferSize.x || auditoriumFrame.image.height !== bufferSize.y) {
      auditoriumFrame?.dispose();
      spillFrame?.dispose();
      reflectionFrame?.dispose();
      auditoriumFrame = new THREE.FramebufferTexture(bufferSize.x, bufferSize.y);
      spillFrame = new THREE.FramebufferTexture(bufferSize.x, bufferSize.y);
      reflectionFrame = new THREE.FramebufferTexture(bufferSize.x, bufferSize.y);
      plateUniforms.auditorium.value = auditoriumFrame;
      plateUniforms.litRoom.value = spillFrame;
      plateUniforms.reflectedRoom.value = reflectionFrame;
    }
    // The projected image is drawn separately, so its motion never enters the cache.
    screenMesh.visible = false;
    const originalSpill = screenLights.map(light => light.intensity);
    const originalBeam = beam.strength.value;
    for (const light of screenLights) light.intensity = 0;
    beam.strength.value = 0;
    // The seated camera and the house lights are already settled. Cache their neutral image once.
    if (!neutralReady) {
      renderer.render(world, camera);
      renderer.copyFramebufferToTexture(auditoriumFrame);
      neutralReady = true;
    }
    for (const [index, light] of reflectionLights.entries()) light.intensity = roomCue.pools[index][4];
    renderer.render(world, camera);
    renderer.copyFramebufferToTexture(reflectionFrame);
    for (const light of reflectionLights) light.intensity = 0;
    for (const [index, light] of screenLights.entries()) light.intensity = originalSpill[index] * 2.50;
    beam.strength.value = originalBeam * 1.20;
    renderer.render(world, camera);
    renderer.copyFramebufferToTexture(spillFrame);
    for (const [index, light] of screenLights.entries()) light.intensity = originalSpill[index];
    beam.strength.value = originalBeam;
    screenMesh.visible = true;
    auditoriumReady = true;
  }

  function draw(now) {
    frame = 0;
    if (!active || !width || !height) return;
    const still = reducedMotion.matches;
    const elapsed = startedAt === null ? 0 : now - startedAt;
    const shutter = drawMatch(now, still);
    if (previousRoomAt !== null) {
      const carriedFor = now - previousRoomAt;
      if (still || carriedFor >= roomBlendMs) releasePreviousRoom();
      else plateUniforms.previousWeight.value = 1 - THREE.MathUtils.smootherstep(carriedFor, 0, roomBlendMs);
    }
    const lamp = projectedExposure(now, restartedAt === null ? elapsed : now - restartedAt, still);
    if (lamp >= .95 && shotStartedAt === null) shotStartedAt = still ? now - duration : now;
    const shotElapsed = shotStartedAt === null ? 0 : now - shotStartedAt;
    const finalBeat = shotElapsed - duration - closingHold;
    const ending = closingFilm && !still && shotStartedAt !== null && finalBeat >= 0;
    const lanternOut = ending ? THREE.MathUtils.smoothstep(finalBeat, 0, 1350) : 0;
    const screenOut = ending ? THREE.MathUtils.smootherstep(finalBeat, 520, 1860) : 0;
    const houseUp = ending ? THREE.MathUtils.smoothstep(finalBeat, 1420, finaleLength) : 0;
    if (houseReturn && (still || now - houseReturn.at >= lightsDownMs)) houseReturn = undefined;
    const returningLight = houseReturn
      ? houseReturn.from * (1 - THREE.MathUtils.smoothstep(now - houseReturn.at, 0, lightsDownMs))
      : 0;
    houseLevel = Math.max(houseUp, returningLight);
    const exposure = lamp * (1 - screenOut);
    const captionLevel = lamp >= .95 || !revealCaption ? Math.sqrt(1 - screenOut) * shutter : 0;
    if (captionLevel !== captionLight) {
      captionLight = captionLevel;
      onCaptionLight(captionLight);
    }
    screen.aperture.value = texture ? 1 : 0;
    screen.exposure.value = exposure * .99 * shutter;
    screen.lanternOut.value = lanternOut;
    const animateShot = !still && duration > 0 && shotStartedAt !== null && screenOut < 1;
    screen.shotTime.value = shotElapsed / 1000;
    screen.shotMotion.value = animateShot ? THREE.MathUtils.smoothstep(shotElapsed, 0, 230)
      * (1 - .30 * THREE.MathUtils.smoothstep(shotElapsed, duration - 780, duration + 800)) : 0;
    const cacheRoom = !ending && !houseReturn && exposure === 1 && (still || elapsed >= houseCueEnd);
    if (!cacheRoom || !auditoriumReady) {
      roomFill.intensity = THREE.MathUtils.lerp(.68, 1.13, houseLevel);
      for (const { light, level } of houseLights) {
        const delay = 110 + Math.max(0, light.position.z + 6) * 14;
        const dim = still ? 1 : THREE.MathUtils.smoothstep(elapsed, delay, delay + 410);
        light.intensity = level * THREE.MathUtils.lerp(1 - .46 * dim, 1.18, houseLevel);
      }
      const fixtureDim = still ? 1 : THREE.MathUtils.smoothstep(elapsed, 135, 685);
      fixtureLens.color.copy(fixtureColor).multiplyScalar(THREE.MathUtils.lerp(1 - .36 * fixtureDim, 1.15, houseLevel));
      for (const [index, light] of screenLights.entries()) {
        light.intensity = .94 * availableSpill * exposure * (screenSamples?.[index]?.gain ?? 1) / screenLights.length;
      }
      const curtainCue = !still && openingFilm && restartedAt === null
        ? THREE.MathUtils.smoothstep(elapsed, 80, 260) * (1 - THREE.MathUtils.smoothstep(elapsed, 330, 685))
        : 0;
      for (const [index, light] of curtainLights.entries()) {
        const side = index === 0 ? -1 : 1;
        const sweep = THREE.MathUtils.smootherstep(elapsed, 90, 650);
        light.target.position.x = side * (5.63 + .67 * sweep);
        light.target.position.y = 3.88 - 1.14 * sweep;
        light.intensity = curtainCue * (index === 0 ? 13 : 9);
      }
      beam.strength.value = exposure * .052;
      projector.lens.color.setHex(exposure ? 0xe6cfe4 : 0x20242c);
    }
    if (cacheRoom) {
      if (!auditoriumReady) renderAuditorium();
      if (animateShot) {
        sampleSpill(filmId, (shotElapsed % (duration + 1400)) / 1000, spill);
        spill.x = .27 + .48 * spill.x;
      } else {
        spill.set(.27, 0);
      }
      const t = screen.shotTime.value;
      const lift = filmId === 'kubo'
        ? .56 * screen.shotMotion.value * (.58 + .23 * Math.sin(t * 4.8) + .19 * Math.sin(t * 7.1 + .95))
        : .86 * spill.x;
      const glow = still && filmId === 'kubo' ? .54 : Math.min(.50, .85 * roomCue.rest + .75 * lift);
      reflection.set(glow, still || duration === 0 ? -1 : t, roomFields[roomCue.field], roomCue.rate);
      renderer.render(projectionPass, camera);
    } else {
      if (ending) {
        const reflectionLevel = roomCue.rest * .53 * (1 - lanternOut);
        for (const [index, light] of reflectionLights.entries()) light.intensity = roomCue.pools[index][4] * reflectionLevel;
      }
      renderer.render(world, camera);
      if (ending) for (const light of reflectionLights) light.intensity = 0;
    }
    if (startedAt === null) {
      startedAt = performance.now();
      onSeated();
    }
    if (lamp >= .95 && revealCaption) {
      const onReveal = revealCaption;
      revealCaption = null;
      onReveal();
    }
    if ((!still && elapsed < houseCueEnd) || (texture && lamp < 1) || animateShot || splice || houseReturn
      || previousRoomAt !== null || (ending && finalBeat < finaleLength)) requestDraw();
  }

  function requestDraw() {
    if (!frame && active) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.round(rect.width);
    height = Math.round(rect.height);
    if (!width || !height) return;
    camera.aspect = width / height;
    const horizontal = THREE.MathUtils.lerp(49, 62, THREE.MathUtils.smoothstep(camera.aspect, .58, 1.78));
    const vertical = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(horizontal / 2)) / camera.aspect));
    camera.fov = Math.max(31, vertical);
    target.y = THREE.MathUtils.lerp(2.94, 3.26, THREE.MathUtils.smoothstep(camera.aspect, .62, 1.4));
    screen.dotCount.value = THREE.MathUtils.lerp(68, 142, THREE.MathUtils.smoothstep(width, 360, 1280));
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    positionCaption();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.55, Math.sqrt(1650000 / (width * height)));
    renderer.setDrawingBufferSize(width, height, pixelRatio);
    releasePreviousRoom();
    auditoriumReady = false;
    neutralReady = false;
    requestDraw();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  reducedMotion.addEventListener('change', () => {
    auditoriumReady = false;
    if (reducedMotion.matches && texture) shotStartedAt = performance.now() - duration;
    requestDraw();
  });

  return {
    start() {
      active = true;
      startedAt = null;
      resize();
      requestDraw();
    },
    freeze() {
      active = false;
      playRevision++;
      cancelAnimationFrame(frame);
      frame = 0;
    },
    stop() {
      active = false;
      cancelAnimationFrame(frame);
      releasePreviousRoom();
      frame = 0;
      auditoriumFrame?.dispose();
      spillFrame?.dispose();
      reflectionFrame?.dispose();
      auditoriumFrame = undefined;
      spillFrame = undefined;
      reflectionFrame = undefined;
      plateUniforms.auditorium.value = null;
      plateUniforms.litRoom.value = null;
      plateUniforms.reflectedRoom.value = null;
      auditoriumReady = false;
      neutralReady = false;
    },
    // The driver takes seconds to compile these shaders the first time. compileAsync lets it work in the
    // background; a plain first render would hold the page still until it finished.
    // pause() resolves when the page can spare a few frames.
    async warm(pause) {
      const seen = new Set();
      for (const scene of [world, projectionPass]) {
        const meshes = [];
        scene.traverse(object => { if (object.material) meshes.push(object); });
        // One material per task. Writing out a program's source is slow enough that all of them
        // in one go would stop the page for most of a second.
        for (const mesh of meshes) {
          const key = [].concat(mesh.material).map(material => material.uuid).join() + Boolean(mesh.isInstancedMesh);
          let lit = false;
          mesh.traverse(object => { lit ||= Boolean(object.isLight); });
          // A mesh that carries a light would have that light counted twice; the whole-scene pass picks it up.
          if (seen.has(key) || lit) continue;
          seen.add(key);
          await pause();
          renderer.compile(mesh, camera, scene);
        }
        await pause();
        await renderer.compileAsync(scene, camera);
      }
    },
    prepare(image, film) {
      if (prepared?.image === image) return;
      dropPrepared();
      const loading = loadFilm(image, film);
      loading.catch(() => {});
      prepared = { image, loading };
    },
    async play(image, { id, colors, beam: beamColor, spill, look, caption, duration, opening, closing, restart, onReveal, print, lines }) {
      const revision = ++playRevision;
      let loading;
      if (prepared?.image === image) {
        loading = prepared.loading;
        prepared = undefined;
      } else {
        dropPrepared();
        loading = loadFilm(image, { id, print, lines });
      }
      const [next, textMask] = await loading;
      if (revision !== playRevision) {
        next.dispose();
        return;
      }
      if (textMask) lettering.set(id, new THREE.CanvasTexture(textMask));
      next.colorSpace = THREE.SRGBColorSpace;
      next.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      // Keep the current film visible until the incoming texture is ready.
      renderer.initTexture(next);
      const film = { texture: next, id, colors, beamColor, spill, look, ground: caption?.ground, duration, opening, closing, restart, onReveal, print };
      splice?.next?.texture.dispose();
      if (texture && !restart && !reducedMotion.matches) {
        const match = matchCuts[filmId + '/' + id] ?? { kind: 0, cutAt: 108, length: 270 };
        splice = {
          ...match, artLength: match.length, length: Math.max(match.length, match.cutAt + 148),
          next: film, startedAt: null
        };
      } else {
        splice = null;
        installFilm(film);
      }
      requestDraw();
    },
    clear() {
      playRevision++;
      dropPrepared();
      screen.frameMap.value = null;
      screen.letteringMap.value = null;
      for (const print of lettering.values()) print.dispose();
      lettering.clear();
      texture?.dispose();
      texture = null;
      splice?.next?.texture.dispose();
      splice = null;
      availableSpill = 0;
      screenSamples = undefined;
      openingFilm = false;
      closingFilm = false;
      releasePreviousRoom();
      houseLevel = 0;
      houseReturn = undefined;
      restartedAt = null;
      captionLight = 1;
      ignitionAt = null;
      duration = 0;
      shotStartedAt = null;
      revealCaption = null;
      requestDraw();
    }
  };
}
