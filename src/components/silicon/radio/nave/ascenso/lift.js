// Adaptado del vuelo de B2Bytes Originals · 4a93553, con autorización del proyecto.
import { crearTraje } from '../traje-orbital';
import { orbital } from './orbital';
import { itinerary, flightSeconds, transferAt, calidadVuelo } from './boardingIntent';
import * as T from 'three';

// Puerto → Océano → apuntar a la esclusa. Los metros son escénicos.
const tau = 2 * Math.PI;
const ease = (n, a, b) => T.MathUtils.smootherstep(n, a, b);
const point = (...a) => new T.Vector3(...a);
function outside(scene) {
  const ocean = new T.Mesh(
    new T.PlaneGeometry(17000, 17000),
    new T.ShaderMaterial({
      vertexShader:
        'varying vec3 v; void main(){vec4 p=modelMatrix*vec4(position,1.);v=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `
 varying vec3 v;
 float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
 void main(){
  vec3 d=normalize(v-cameraPosition);float t=length(v-cameraPosition);
  float r=hash(floor(vec2(v.x*.08,v.z*.85)));
  float l=exp(-abs(d.x+.46)*10.)*pow(r,2.);
  vec3 col=mix(vec3(.03,.1,.16),vec3(.99,.53,.28),l);
  float ripple=.02*sin(v.z*1.8+sin(v.x*.1))+.035*r;
  gl_FragColor=vec4(mix(col+ripple,vec3(.98,.5,.26),.65*pow(1.-abs(d.y),12.)*smoothstep(1000.,7200.,t)),1.);
 }`,
    }),
  );
  ocean.rotation.x = -Math.PI / 2;
  scene.add(ocean);
  const sky = new T.Mesh(
    new T.SphereGeometry(11500, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { transit: { value: 0 } },
      depthWrite: false,
      vertexShader:
        'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
 varying vec3 v;
 uniform float transit;
 void main(){
  vec3 d=normalize(v);
  float h=clamp(d.y+.018,0.,1.);
  vec3 c=mix(vec3(.99,.46,.22),vec3(.20,.31,.43),smoothstep(0.,.22,h));
  c=mix(c,vec3(.015,.04,.095),smoothstep(.14,.8,h));
  float sun=length(d-normalize(vec3(-.52,.07,-1.)));
  c+=vec3(1.,.62,.28)*(.55*exp(-sun*4.)+.97*exp(-sun*33.)+1.-smoothstep(.031,.034,sun));
  vec2 q=floor(d.xy*680.);
  float star=fract(sin(dot(q,vec2(135.537,67.13)))*12211.);
  float edge=abs(d.y+.14+d.x*d.x*.28);
  vec3 space=vec3(.008,.019,.044)+vec3(.3,.63,.95)*exp(-edge*38.)+vec3(step(.998,star)*.74);
  gl_FragColor=vec4(mix(c,space,transit),1.);
 }`,
    }),
  );
  scene.add(sky);
  return sky;
}
export function flight(canvas, route, onFailure) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const camera = new T.PerspectiveCamera(62, 1, 0.6, 14000);
  const scene = new T.Scene(),
    sky = outside(scene),
    fast = route === 'blue';
  const mark = fast ? 0x67cbff : 0xff6646;
  scene.fog = new T.FogExp2(0x675867, 0.00032);
  const objects = [];
  const surface = (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.37, metalness: 0.45 });
  const lit = (color) => new T.MeshBasicMaterial({ color, fog: false });
  const boxGeo = new T.BoxGeometry(),
    ringGeo = new T.TorusGeometry(1, 0.015, 8, 72);
  const white = surface(0xe7dac9),
    bronze = surface(0xb57b4e),
    steel = surface(0x27313f),
    ink = surface(0x0a1421),
    amber = lit(0xffca80),
    light = lit(mark),
    ice = lit(0xc7fbff);
  const around = new T.HemisphereLight(0xffeee2, 0x6382ad, 2.3);
  scene.add(around);
  const sun = new T.DirectionalLight(0xffb35a, 3.1);
  sun.position.set(-0.72, 0.31, -0.15);
  scene.add(sun);
  const fill = new T.DirectionalLight(0xadccff, 1.75);
  fill.position.set(0.76, 0.42, 0.46);
  scene.add(fill);
  function add(parent, geom, m, xyz, size = [1, 1, 1]) {
    const mesh = new T.Mesh(geom, m);
    mesh.scale.set(...size);
    mesh.position.set(...xyz);
    parent.add(mesh);
    return mesh;
  }
  function inst(geometry, mat, items) {
    const group = new T.InstancedMesh(geometry, mat, items.length);
    items.forEach((dummy, i) => {
      group.setMatrixAt(i, dummy.matrix);
      if (dummy.color) group.setColorAt(i, new T.Color(dummy.color));
    });
    objects.push(group);
    scene.add(group);
    return group;
  }
  let seed = 627;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const temp = new T.Object3D();
  function record(arr, x, y, z, w, h, d, c, yaw = 0) {
    temp.position.set(x, y, z);
    temp.scale.set(w, h, d);
    temp.rotation.set(0, yaw, 0);
    temp.updateMatrix();
    arr.push({ matrix: temp.matrix.clone(), color: c && new T.Color(c) });
  }
  const buildings = [],
    windows = [],
    rocks = [],
    docks = [];
  for (let i = 0; i < 1500; i++) {
    const z = 600 - rand() * 3550;
    const shore = 195 - Math.min(1, Math.max(0, z) / 320) * 510 + Math.sin(z / 385) * 126;
    const depth = rand() ** 1.65 * 1550;
    const x = shore + depth,
      y = depth * 0.125 * (1 + 0.68 * Math.sin(z * 0.013));
    const h = 15 + rand() ** 3 * 66 + y,
      w = 23 + rand() * 44;
    record(buildings, x, h / 2, z, w, h, w, [0x574646, 0x27303c, 0x664343, 0x404756][i % 4]);
    for (let j = 1; j < 5; j++)
      record(
        windows,
        x - w * 0.51,
        h - j * 4,
        z,
        1.05,
        1.25,
        w * (rand() * 0.68 + 0.18),
        j % 2 === 0 ? 0xffbe77 : 0xffdfab,
      );
  }
  for (let i = 0; i < 130; i++) {
    const z = 1000 - rand() * 6000;
    record(
      rocks,
      1350 + rand() * 1350,
      0,
      z,
      430 + rand() * 430,
      160 + rand() * 620,
      350 + rand() * 450,
      0x483e50,
    );
  }
  inst(boxGeo, surface(0xffffff), buildings);
  inst(boxGeo, lit(0xffffff), windows);
  inst(new T.IcosahedronGeometry(1, 1), surface(0xffffff), rocks);
  for (let i = 0; i < 43; i++) {
    const x = 120 + rand() * 380,
      z = 40 + rand() * 110;
    record(docks, x, 1, z, 7, 2, 110, 0x111c31);
    record(docks, x, 12, z, 2, 24, 2, 0xdb7649);
    record(docks, x - 9, 23, z, 36, 2, 2, 0xb25332);
  }
  inst(boxGeo, surface(0xffffff), docks);
  const ship = new T.Group();
  ship.position.set(0, 1000, -1450);
  scene.add(ship);
  const oval = new T.SphereGeometry(1, 56, 24);
  // Layered pressure hull, panoramic galleries, dining dome and circular engine nacelles.
  for (const [m, x, y, z, l, h, w] of [
    [steel, 0, 7, 0, 365, 73, 158],
    [white, -12, 18, 0, 354, 64, 154],
    [ink, 0, 23, 5, 353, 44, 160],
    [white, -20, 42, 0, 322, 42, 146],
    [bronze, 0, -25, 0, 328, 40, 140],
    [steel, 0, -36, 0, 305, 36, 113],
    [ink, -83, 74, -12, 175, 56, 112],
    [white, 112, 79, 0, 111, 37, 86],
    [ink, 112, 92, 2, 96, 30, 79],
  ])
    add(ship, oval, m, [x, y, z], [l, h, w]);
  const bright = [],
    ribs = [];
  for (let i = 0; i < 86; i++) {
    const a = (tau * i) / 86;
    for (const [rx, rz, y, c] of [
      [330, 151, 26, 0xfabc72],
      [293, 134, 52, 0xe6a06c],
      [164, 104, 87, 0xffca82],
    ]) {
      const x = Math.cos(a) * rx - (y === 87 ? 83 : 0),
        z = Math.sin(a) * rz + (y === 87 ? -12 : 5);
      record(bright, x, 1000 + y, -1450 + z, 3, rand() * 3 + 1.2, 7, c, -a);
    }
  }
  // Lighted passenger concourses. A curved screen of bronze mullions follows each glass deck.
  for (const [cx, cy, cz, rx, rz, num] of [
    [-6, 21, 4, 356, 162, 116],
    [-83, 81, -10, 178, 113, 66],
    [108, 96, 4, 101, 82, 36],
  ]) {
    for (let i = 0; i < num; i++) {
      const a = ((i + 0.5) * Math.PI) / num;
      const x = cx + Math.cos(a) * rx,
        z = cz + Math.sin(a) * rz;
      const yAngle = Math.atan2(Math.cos(a) * rz, Math.sin(a) * rx);
      const size = (Math.hypot(rx * Math.sin(a), rz * Math.cos(a)) * Math.PI) / num;
      record(bright, x, 1000 + cy, -1450 + z, size * 0.93, 16, 3, 0x101a29, yAngle);
      record(bright, x, 1000 + cy + 9, -1450 + z, size, 1.45, 4, 0xffbb7e, yAngle);
      record(bright, x, 1000 + cy - 9, -1450 + z, size, 1, 4, 0x85cddf, yAngle);
      if (i % 9 !== 0)
        record(
          bright,
          x,
          1000 + cy,
          -1450 + z,
          size * 0.65,
          7 + rand() * 3,
          4,
          i % 7 === 0 ? 0x83cbdb : i % 5 === 0 ? 0x92562e : 0xffcd8a,
          yAngle,
        );
    }
  }
  inst(boxGeo, lit(0xffffff), bright);
  const panel = document.createElement('canvas');
  panel.width = 1024;
  panel.height = 192;
  const paint = panel.getContext('2d');
  paint.fillStyle = '#111d2a';
  paint.fillRect(0, 0, 1024, 192);
  paint.fillStyle = '#ffab61';
  paint.fillRect(0, 0, 12, 192);
  paint.font = 'bold 117px system-ui';
  paint.fillStyle = '#fff0db';
  paint.fillText('B2Bytes', 60, 138);
  paint.font = 'bold 64px monospace';
  paint.fillStyle = '#8dd3e4';
  paint.fillText('CL  /  01', 608, 125);
  const sign = new T.CanvasTexture(panel);
  sign.colorSpace = T.SRGBColorSpace;
  const plaque = add(
    ship,
    new T.PlaneGeometry(116, 22),
    new T.MeshBasicMaterial({ map: sign }),
    [-145, -10, 151],
  );
  plaque.rotation.y = -0.17;
  for (const x of [-175, 179, 220]) {
    const loop = add(ship, ringGeo, x === 220 ? bronze : white, [x, 6, 0], [118, 118, 118]);
    loop.rotation.y = Math.PI / 2;
    loop.scale.set(115, 151, 121);
    loop.rotation.z = -0.37;
    const inner = add(ship, ringGeo, ice, [x - 4, 6, 0], [110, 144, 110]);
    inner.rotation.copy(loop.rotation);
  }
  for (const s of [-1, 1]) {
    add(ship, boxGeo, steel, [215, 5, s * 99], [133, 21, 45]).rotation.z = 0.08;
    add(ship, boxGeo, ice, [228, 6, s * 121.6], [84, 2, 1]);
  }
  // Port at z=185. The camera crosses this opening on the last beat.
  const hull = new T.CylinderGeometry(68, 68, 79, 64, 1, true);
  const collar = add(ship, hull, steel, [0, 0, 149]);
  collar.rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++)
    add(
      ship,
      ringGeo,
      [bronze, light, ink, amber, steel, ice][i],
      [0, 0, 170 + i * 4],
      [71 - i, 71 - i, 71 - i],
    );
  for (let i = 0; i < 28; i++) {
    const a = (i * tau) / 28;
    add(
      ship,
      boxGeo,
      i % 4 === 0 ? ice : bronze,
      [Math.cos(a) * 65, Math.sin(a) * 65, 190],
      [7, 2, 5],
    ).rotation.z = a;
  }
  // A recessed gate gives the camera room to follow the passenger through the lip.
  add(ship, new T.CircleGeometry(67, 64), ink, [0, 0, 167]);
  for (let i = 0; i < 5; i++) {
    const r = 60 - i * 8.5;
    add(ship, ringGeo, i % 2 ? ice : light, [0, 0, 188 - i * 4], [r, r, r]);
  }
  const port = add(ship, new T.CircleGeometry(21, 40), ice, [0, 0, 168]);
  const halo = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { tint: { value: new T.Color(mark) }, reach: { value: 0 } },
    vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 q; uniform vec3 tint; uniform float reach;
      void main(){
        float radius=length(q);
        float aura=exp(-5.*radius)+.4*exp(-18.*abs(q.y)-4.*abs(q.x));
        gl_FragColor=vec4(mix(tint,vec3(.92,.98,1.),.53),aura*(.8+reach));
      }`,
  });
  add(ship, new T.PlaneGeometry(280, 280), halo, [0, 0, 192]);
  const points = fast
    ? [
        point(0, 102, 440),
        point(-36, 159, 225),
        point(-82, 333, -243),
        point(40, 685, -718),
        point(0, 975, -1093),
        point(0, 1000, -1274),
      ]
    : [
        point(0, 102, 440),
        point(167, 174, 178),
        point(395, 418, -111),
        point(312, 698, -691),
        point(75, 910, -958),
        point(0, 1000, -1110),
        point(0, 1000, -1274),
      ];
  const line = new T.CatmullRomCurve3(points);
  const up = point(0, 0, 1);
  // Narrow ribbons flow in the direction of travel, converging on the gate.
  const conduit = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { tint: { value: new T.Color(mark) }, time: { value: 0 } },
    vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 q;uniform vec3 tint;uniform float time;
      void main(){
        float pulse=pow(.5+.5*cos(6.28318*(q.x*6.-time*1.45)),5.);
        float lane=abs(fract(q.y*6.+q.x*.63)-.5);
        float ribbon=exp(-lane*45.)+.8*exp(-lane*8.);
        float opacity=smoothstep(.0,.09,q.x)*(1.-smoothstep(.88,1.,q.x));
        gl_FragColor=vec4(tint+vec3(.2,.18,.15),(.06+.16*pulse)*opacity*ribbon);
      }`,
  });
  scene.add(new T.Mesh(new T.TubeGeometry(line, 100, 44, 32, false), conduit));
  for (let i = 1; i <= 12; i++) {
    const t = i / 13,
      at = line.getPointAt(t),
      tangent = line.getTangentAt(t),
      r = 47 + Math.sin(t * 3.14) * 23;
    for (const [offset, m] of [
      [0, steel],
      [1.1, light],
    ]) {
      const matrix = new T.Matrix4().compose(
        at.clone().addScaledVector(tangent, offset),
        new T.Quaternion().setFromUnitVectors(up, tangent),
        point(r, r, r),
      );
      ribs.push({ matrix, color: m === steel ? 0x314158 : mark });
    }
  }
  inst(ringGeo, lit(0xffffff), ribs);
  const glints = [];
  for (let i = 0; i < 710; i++) {
    const t = rand(),
      at = line.getPointAt(t),
      a = rand() * tau,
      r = 21 + rand() * 61;
    const angle = new T.Quaternion().setFromUnitVectors(up, line.getTangentAt(t));
    const v = at.add(point(r * Math.cos(a), r * Math.sin(a), 0).applyQuaternion(angle));
    glints.push({
      matrix: new T.Matrix4().compose(v, angle, point(0.17, 0.17, 0.7 + rand() * 3)),
      color: i % 4 ? mark : 0xfff0db,
    });
  }
  inst(boxGeo, lit(0xffffff), glints);
  // A real articulated body, drawn at the same scale as on deck. The transport
  // field follows the flight spline. Parallax comes from the bay falling away.
  const traveller = new T.Group();
  scene.add(traveller);
  const human = crearTraje(fast ? 'cowork' : 'recepcion');
  traveller.add(human.grupo);
  const pad = new T.Group();
  scene.add(pad);
  pad.position.set(0, 100, 440);
  const disc = new T.CylinderGeometry(3.2, 3.5, 0.32, 64);
  add(pad, disc, steel, [0, -0.16, 0]);
  for (const [r, m] of [
    [1.15, light],
    [1.9, bronze],
    [3.12, ice],
  ]) {
    add(pad, ringGeo, m, [0, 0.012, 0], [r, r, r]).rotation.x = Math.PI / 2;
  }
  add(pad, boxGeo, ink, [0, -50, 0], [4, 99.6, 4]);
  const shade = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { shadow: { value: 1 } },
    vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 q;uniform float shadow;void main(){gl_FragColor=vec4(.01,.025,.04,shadow*exp(-dot(q,q)*5.));}',
  });
  add(pad, new T.PlaneGeometry(1.9, 1.48), shade, [0, 0.011, 0]).rotation.x = -Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    add(pad, boxGeo, i % 3 ? amber : light, [Math.sin(a) * 2.38, 0.016, Math.cos(a) * 2.38],
      [0.058, 0.018, 0.53]).rotation.y = a;
  }
  const shaft = new T.Group();
  scene.add(shaft);
  const beam = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { tint: { value: new T.Color(mark) }, pulse: { value: 0 }, intensity: { value: 0 } },
    vertexShader:
      'varying vec2 v;void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform vec3 tint;uniform float pulse,intensity;
 void main(){
  float x=v.x*6.283185;
  float lines=pow(abs(cos(38.*x)),75.);
  float packet=pow(.5+.5*cos(26.*v.y-pulse*11.+sin(x*7.)),5.);
  float glow=smoothstep(0.,.32,v.y)*(1.-smoothstep(.6,1.,v.y));
  gl_FragColor=vec4(tint+vec3(.12,.155,.18),intensity*glow*(.038+.14*lines+.065*packet));
 }`,
  });
  add(shaft, new T.CylinderGeometry(1.45, 1.21, 23, 96, 1, true), beam, [0, 0, 0]);
  const fields = [];
  for (let i = 0; i < 4; i++) {
    const material = new T.MeshBasicMaterial({
      color: i % 2 ? mark : 0xfbf1de,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    fields.push(add(shaft, ringGeo, material, [0, 0, 0]));
  }
  const dust = new T.BufferGeometry(),
    positions = new Float32Array(3 * 150);
  for (let i = 0; i < positions.length; i += 3) {
    const theta = rand() * tau,
      r = 1.3 + rand() * 1.65;
    positions[i] = Math.cos(theta) * r;
    positions[i + 1] = rand() * 12 - 6;
    positions[i + 2] = Math.sin(theta) * r;
  }
  dust.setAttribute('position', new T.BufferAttribute(positions, 3));
  const sparks = new T.Points(
    dust,
    new T.PointsMaterial({ color: mark, size: 0.016, transparent: true, depthWrite: false }),
  );
  shaft.add(sparks);
  const rim = new T.PointLight(mark, 0, 6);
  shaft.add(rim);
  rim.position.set(-1.35, 1.19, 0.32);
  const takeoff = point(0, 100, 440),
    nose = point(0, 0, -1);
  const localAxis = point(0, 1, 0);
  function transport(t, k) {
    const sec = t * flightSeconds[route] * transferAt;
    const lift = ease(t, 0.042, 0.245);
    const travel = ease(t, 0.15, 0.33);
    const portal = ease(t, 0.835, 0.985);
    shade.uniforms.shadow.value = 0.92 - 0.72 * lift;
    pad.visible = t < 0.4;
    conduit.uniforms.time.value = sec;
    halo.uniforms.reach.value = portal;
    port.scale.setScalar(1 + 0.16 * portal + 0.017 * Math.sin(sec * 5));
    const track = line.getPointAt(k);
    const tangent = line.getTangentAt(Math.min(1, k + 0.004));
    traveller.position
      .copy(takeoff)
      .add(point(0, 1.45 * lift, 0))
      .lerp(track, travel);
    const float = Math.sin(sec * 3.5) * 0.054 * lift;
    traveller.position.y += float;
    const focus = traveller.position.clone().add(point(0, 1.02, 0));
    const view = nose.clone().lerp(tangent, travel).normalize();
    const easeIn = ease(k, 0.61, 0.94);
    view.lerp(end.clone().sub(focus).normalize(), easeIn).normalize();
    const mobile = T.MathUtils.clamp((1.05 - camera.aspect) * 2, 0, 1);
    const distance = 3.75 + 0.72 * mobile + 1.63 * travel + 1.5 * easeIn;
    const target = focus.clone().add(point(0, 0.33 - 0.33 * travel - 0.42 * mobile, 0));
    camera.position.copy(focus).addScaledVector(view, -distance);
    camera.position.y += 0.82 - 1.24 * lift + 0.34 * travel;
    camera.position.x += (fast ? -1 : 1) * (1.1 * (1 - lift) + 0.52 * Math.sin(t * tau));
    camera.lookAt(target);
    human.posar({ tiempo: sec, flotando: lift, ascenso: travel });
    traveller.rotation.y = Math.atan2(-view.x, -view.z) + 0.32 * Math.sin(t * tau * 1.2);
    traveller.rotation.x = -0.16 * lift + 0.45 * travel;
    traveller.rotation.z = Math.sin(t * tau * 1.6) * 0.15 * lift;
    shaft.position.copy(focus);
    const axis = localAxis
      .clone()
      .lerp(view, travel * 0.61)
      .normalize();
    shaft.quaternion.setFromUnitVectors(localAxis, axis);
    const power = ease(t, 0, 0.08) * (1 - 0.54 * travel) * (1 - portal);
    beam.uniforms.intensity.value = power;
    beam.uniforms.pulse.value = sec;

    sparks.material.opacity = power;
    sparks.rotation.y = sec * 0.86;
    sparks.position.y = ((sec * 2) % 3) - 1.5;
    rim.intensity = power * 6.5;
    fields.forEach((ring, i) => {
      const f = (i / fields.length + sec * 0.39) % 1;
      ring.position.y = -3.6 + f * 7.2;
      ring.rotation.x = Math.PI / 2;
      ring.scale.setScalar(1.2 + 0.11 * Math.cos(f * tau));
      ring.material.opacity = power * 0.49 * Math.sin(f * Math.PI);
    });
  }
  let last, scale = 1;
  const adjust = calidadVuelo();
  function resize() {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    camera.aspect = w / h;
    const ratio = Math.min(devicePixelRatio, w < 800 ? 1.5 : 2, Math.sqrt(3600000 / w / h)) * scale;
    if (canvas.width === Math.floor(w * ratio) && canvas.height === Math.floor(h * ratio)) return false;
    renderer.setDrawingBufferSize(w, h, ratio);
    return true;
  }
  const end = point(0, 1000, -1282);
  const next = orbital(renderer, route);
  const observer = new ResizeObserver(() => {
    try {
      if (resize() && last !== undefined) draw(last);
    } catch { onFailure(); }
  });
  resize();
  observer.observe(canvas);
  function draw(position, deltaMs = 0) {
    const quality = adjust(deltaMs);
    if (quality) {
      scale = quality;
      resize();
    }
    last = position;
    const { segment: t, second } = itinerary(position);
    if (second) {
      next.draw(t, camera.aspect);
      return 1000;
    }
    const u = T.MathUtils.clamp((t - 0.195) / 0.805, 0, 1);
    const k = u * u * (3 - 2 * u);
    transport(t, k);
    sky.position.copy(camera.position);
    sky.material.uniforms.transit.value = 0.55 * ease(t, 0.51, 0.93);
    camera.fov = (camera.aspect < 1 ? 62 : 58) + Math.sin(Math.PI * t) * 11;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return Math.round(traveller.position.y);
  }
  function dispose() {
    observer.disconnect();
    next.dispose();
    sign.dispose();
    const assets = new Set();
    scene.traverse((obj) => {
      if (obj.geometry) assets.add(obj.geometry);
      if (obj.material) assets.add(obj.material);
    });
    assets.forEach((a) => a.dispose());
    objects.forEach((m) => m.dispose());
    renderer.dispose();
  }
  return { draw, dispose };
}
