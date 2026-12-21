// Adaptado del vuelo de B2Bytes Originals · 4a93553, con autorización del proyecto.
import * as T from 'three';
import atlas from './earth-january.jpg?no-inline';

const tau = Math.PI * 2;
const ease = T.MathUtils.smootherstep;
const v = (...args) => new T.Vector3(...args);

// The flight director owns the renderer, canvas, clock and transitions.
export function orbital(renderer, route) {
  const scene = new T.Scene();
  const eye = new T.PerspectiveCamera(50, 1, 0.25, 23000);
  const blue = route === 'blue';
  const textures = [],
    batches = [];
  let seed = 3103;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function add(parent, object, x, y, z) {
    parent.add(object);
    object.position.set(x, y, z);
    return object;
  }
  function mesh(parent, geo, mat, x, y, z, a = 1, b = 1, c = 1) {
    const obj = add(parent, new T.Mesh(geo, mat), x, y, z);
    obj.scale.set(a, b, c);
    return obj;
  }
  const lit = (color) => new T.MeshBasicMaterial({ color });
  const paint = (color, metalness = 0.4, roughness = 0.27) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const porcelain = paint(0xf9f4ea, 0.3),
    copper = paint(0xd89557, 0.61),
    carbon = paint(0x172434);
  const glass = paint(0x1a3a50, 0.65, 0.14),
    gunmetal = paint(0x516478),
    black = paint(0x080f19);
  const cyan = lit(0x89fbff),
    amber = lit(0xffcc84),
    beacon = lit(blue ? 0x60cfff : 0xff5840);
  const ball = new T.SphereGeometry(1, 64, 32);
  const panel = new T.BoxGeometry();
  const trim = new T.TorusGeometry(1, 0.012, 6, 96);
  const band = new T.TorusGeometry(1, 0.06, 10, 96);
  const sunDir = v(-0.56, 0.21, -1).normalize();
  add(scene, new T.DirectionalLight(0xffebcf, 3.4), ...sunDir.toArray());
  add(scene, new T.DirectionalLight(0xcde5ff, 1.85), 0.8, 0.31, 0.53);
  scene.add(new T.HemisphereLight(0xdbedff, 0x749ac0, 1.52));

  const sky = mesh(
    scene,
    ball,
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sun: { value: sunDir } },
      vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 d;uniform vec3 sun;
    void main(){
      vec3 ray=normalize(d);
      float s=length(ray-sun);
      vec3 col=vec3(.008,.019,.048)+vec3(.055,.078,.113)*exp(-abs(ray.y+.055)*6.);
      float glow=exp(-s*5.)*.53+exp(-s*23.)+.014/max(s,.01);
      glow+=.52*exp(-abs(ray.y-sun.y)*250.-s*2.);
      col+=vec3(1.,.61,.32)*glow+vec3(1.-smoothstep(.021,.024,s));
      gl_FragColor=vec4(col,1.);
    }`,
    }),
    0,
    0,
    0,
    18000,
    18000,
    18000,
  );
  sky.renderOrder = -10;
  const stars = [],
    colors = [];
  for (let i = 0; i < 8900; i++) {
    const a = rand() * tau,
      h = rand() * 2 - 1,
      r = Math.sqrt(1 - h * h),
      s = 0.08 + 0.92 * rand() ** 6;
    stars.push(r * Math.sin(a), h, r * Math.cos(a));
    colors.push(0.8 * s, s * 0.91, s);
  }
  const field = new T.BufferGeometry();
  field.setAttribute('position', new T.Float32BufferAttribute(stars, 3));
  field.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const lights = new T.Points(
    field,
    new T.PointsMaterial({
      size: 1.32,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  lights.scale.setScalar(0.9);
  sky.add(lights);
  // Océano con nubes y atmósfera mientras llega la imagen, incluso sin red.
  // Una respuesta tardía nunca debe volver a enlazar una textura ya liberada.
  const ocean = new T.DataTexture(new Uint8Array([4, 25, 63, 255]), 1, 1);
  ocean.needsUpdate = true;
  const land = { value: ocean };
  let disposed = false;
  const worldMap = new T.TextureLoader().load(atlas, (map) => {
    if (!disposed) land.value = map;
  }, undefined, () => {
    if (!disposed) land.value = ocean;
  });
  textures.push(ocean, worldMap);
  const earth = new T.SphereGeometry(1, 144, 96);
  const vertexShader = `varying vec2 q;varying vec3 n;varying vec3 dir;
    void main(){vec4 p=modelMatrix*vec4(position,1.);dir=cameraPosition-p.xyz;
    n=mat3(modelMatrix)*normal;q=uv;gl_Position=projectionMatrix*viewMatrix*p;}`;
  const world = mesh(
    scene,
    earth,
    new T.ShaderMaterial({
      uniforms: { land, sun: { value: sunDir } },
      vertexShader,
      fragmentShader: `varying vec2 q;varying vec3 n;varying vec3 dir;uniform sampler2D land;uniform vec3 sun;
    float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
    float clouds(vec2 p){float a=.54,x=0.;for(int i=0;i<5;i++){x+=noise(p)*a;a*=.5;p=mat2(1.79,.98,-.98,1.79)*p+12.43;}return x;}
    void main(){
      vec3 N=normalize(n),V=normalize(dir);float h=max(dot(N,V),0.);
      vec3 map=texture2D(land,q).rgb;
      float ocean=smoothstep(.012,.094,map.b-map.r);
      vec2 p=q*vec2(119.,76.);
      float storm=clouds(p+clouds(p*.63)*3.1);
      float vapor=smoothstep(.49,.74,storm)*(.53+.47*noise(p*21.));
      float day=smoothstep(-.095,.25,dot(N,sun));
      vec3 ground=mix(map*1.07+vec3(.014,.057,.125),vec3(.016,.114,.243)+map.b*.19,ocean);
      ground+=vec3(1.,.76,.48)*ocean*pow(max(dot(reflect(-V,N),sun),0.),35.);
      vec3 city=vec3(.98,.58,.28)*smoothstep(.69,.91,noise(q*4300.))*(1.-ocean)*smoothstep(.44,.64,noise(q*135.));
      vec3 c=mix(vec3(.008,.027,.061)+city,mix(ground,vec3(.97,.975,1.),vapor),day);
      c=mix(c,vec3(.37,.69,1.),.78*exp(-h*4.))+vec3(.44,.35,.28)*exp(-h*21.);
      gl_FragColor=vec4(c,1.);
    }`,
    }),
    440,
    -4150,
    -1920,
    3980,
    3980,
    3980,
  );
  mesh(
    world,
    earth,
    new T.ShaderMaterial({
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader,
      fragmentShader: `varying vec3 n;varying vec3 dir;void main(){
      float h=abs(dot(normalize(n),normalize(dir)));
      gl_FragColor=vec4(.24,.62,1.,.84*smoothstep(.01,.166,h));}`,
    }),
    0,
    0,
    0,
    1.014,
    1.014,
    1.014,
  );

  function lettering(parent, text, x, y, z, width, yaw = 0) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = 'bold 108px Arial';
    ctx.fillStyle = '#0b1b2a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 64, 508);
    const label = new T.CanvasTexture(canvas);
    label.colorSpace = T.SRGBColorSpace;
    textures.push(label);
    mesh(
      parent,
      new T.PlaneGeometry(width, width / 4),
      new T.MeshBasicMaterial({ map: label, transparent: true, depthWrite: false }),
      x,
      y,
      z,
    ).rotation.y = yaw;
  }
  // Curved lines of light and structural ribs share one GPU batch per finish.
  function blocks(parent, material, count, make) {
    const group = new T.InstancedMesh(panel, material, count),
      dummy = new T.Object3D();
    for (let i = 0; i < count; i++) {
      const [x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, color] = make(i);
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(rx, ry, rz);
      dummy.updateMatrix();
      group.setMatrixAt(i, dummy.matrix);
      if (color) group.setColorAt(i, new T.Color(color));
    }
    parent.add(group);
    batches.push(group);
  }
  const shuttle = add(scene, new T.Group(), 0, 0, 0);
  mesh(shuttle, ball, carbon, 0, -0.22, 0, 1.51, 0.85, 4.7);
  mesh(shuttle, ball, porcelain, 0, 0.05, -0.25, 1.54, 0.9, 4.82);
  mesh(shuttle, ball, copper, 0, 0.65, -1.24, 1.09, 0.69, 2.62);
  mesh(shuttle, ball, glass, 0, 0.76, -1.23, 1.047, 0.66, 2.49);
  mesh(shuttle, ball, porcelain, 0, 0.84, 0.97, 0.81, 0.5, 2.07);
  mesh(shuttle, panel, carbon, 0, 0.97, 2.24, 0.33, 0.22, 1.4);
  mesh(shuttle, panel, beacon, 0, 1.09, 2.24, 0.15, 0.02, 1.05);
  const wing = new T.Shape();
  wing.moveTo(0.6, -2.3);
  wing.lineTo(1.25, -2.3);
  wing.lineTo(5.13, 2.65);
  wing.lineTo(5.28, 3.65);
  wing.lineTo(1.08, 2.93);
  wing.closePath();
  const foil = new T.ExtrudeGeometry(wing, {
    depth: 0.15,
    bevelSize: 0.07,
    bevelThickness: 0.064,
    bevelSegments: 2,
  });
  const engines = [];
  // A local exhaust halo keeps light attached to each nozzle without a bloom pass.
  const flare = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    depthWrite: false,
    uniforms: { thrust: { value: 0 } },
    vertexShader:
      'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 q;uniform float thrust;
      void main(){
        float glare=exp(-dot(q,q)*9.)+.34*exp(-abs(q.y)*44.-abs(q.x)*3.);
        gl_FragColor=vec4(.24,.74,1.,glare*thrust);
      }`,
  });
  for (const side of [-1, 1]) {
    const half = add(shuttle, new T.Group(), 0, 0, 0);
    half.scale.x = side;
    mesh(half, foil, porcelain, 0, -0.11, 0).rotation.x = Math.PI / 2;
    mesh(half, panel, copper, 3.16, -0.17, 0.24, 0.15, 0.28, 6.2).rotation.y = 0.66;
    mesh(half, panel, carbon, 4.99, 0.28, 3.04, 0.15, 1.2, 1.39).rotation.z = -0.37;
    mesh(half, ball, beacon, 5.2, 0.84, 3.27, 0.086, 0.076, 0.32);
    mesh(half, ball, carbon, 2.12, -0.02, 1.21, 0.73, 0.7, 3.05);
    mesh(half, ball, porcelain, 2.12, 0.19, 1.15, 0.72, 0.67, 2.87);
    mesh(half, panel, cyan, 2.12, 0.855, 1.16, 0.092, 0.027, 1.03);
    mesh(half, panel, porcelain, 1.5, 0.04, 0.21, 0.076, 0.66, 2.62);
    mesh(half, ball, carbon, 1.4, 0.86, 2.46, 0.12, 1.38, 1.31).rotation.z = -0.36;
    mesh(half, ball, copper, 1.47, 0.9, 2.46, 0.1, 1.28, 1.33).rotation.z = -0.36;
    mesh(half, panel, cyan, 1.83, 2.09, 2.68, 0.14, 0.043, 0.62).rotation.z = -0.36;
    const motor = add(half, new T.Group(), 2.12, -0.06, 3.63);
    mesh(motor, new T.CylinderGeometry(0.64, 0.72, 1.18, 32), gunmetal, 0, 0, -0.38).rotation.x =
      -Math.PI / 2;
    mesh(motor, band, copper, 0, 0, -0.13, 0.65, 0.65, 0.65);
    mesh(motor, band, cyan, 0, 0, 0.22, 0.56, 0.56, 0.56);
    mesh(motor, ball, cyan, 0, 0, 0.21, 0.49, 0.49, 0.22);
    mesh(motor, new T.PlaneGeometry(5.8, 4.8), flare, 0, 0, 0.47);
    const plume = new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `varying float w;void main(){w=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying float w;void main(){gl_FragColor=vec4(.23+.56*w,.67+.24*w,1.,pow(w,1.33)*.48);}`,
    });
    const jet = add(motor, new T.Group(), 0, 0, 0.22);
    mesh(jet, new T.CylinderGeometry(0.53, 0.018, 1, 24, 1, true), plume, 0, 0, 0.5).rotation.x =
      -Math.PI / 2;
    engines.push(jet);
    lettering(shuttle, 'B2Bytes', side * 1.546, 0.035, 0.17, 2.44, (side * Math.PI) / 2);
  }

  const mother = add(scene, new T.Group(), 0, 0, -900);
  mother.rotation.z = 0.115;
  // Layered superstructure with wraparound glass and staggered illuminated decks.
  mesh(mother, ball, carbon, 12, -18, 0, 286, 45, 103);
  mesh(mother, ball, porcelain, 0, 0, 0, 310, 56, 110);
  mesh(mother, ball, copper, -22, 22, 0, 259, 43, 101);
  mesh(mother, ball, porcelain, -22, 24, 0, 258, 43, 100);
  function gallery(x, y, a, b, h, top) {
    mesh(mother, new T.CylinderGeometry(1, 1, 1, 120), glass, x, y, 0, a, h, b);
    for (const side of [-1, 1])
      mesh(mother, trim, side < 0 ? copper : porcelain, x, y + side * h * 0.5, 0, a, b, b).rotation.x =
        Math.PI / 2;
    if (top) {
      mesh(mother, ball, glass, x, y + h / 2, 0, a * 0.98, top, b * 0.98);
      for (let i = -2; i <= 2; i++) {
        const r = Math.sqrt(1 - i * i * 0.125);
        mesh(mother, trim, copper, x + i * a * 0.35, y + h / 2, 0, r * b, r * top, b).rotation.y =
          Math.PI / 2;
      }
    }
    const n = Math.ceil(a * 0.76),
      floors = Math.ceil(h / 8);
    blocks(mother, lit(0xffffff), n * floors, (i) => {
      const t = ((i % n) * tau) / n,
        sn = Math.sin(t),
        cs = Math.cos(t);
      const spacing = (Math.hypot(a * sn, b * cs) * tau) / n;
      return [
        x + a * cs,
        y - h / 2 + (h * (Math.floor(i / n) + 0.5)) / floors,
        b * sn,
        spacing * 0.73,
        (h / floors) * (0.36 + rand() * 0.29),
        0.94,
        0,
        Math.atan2(-b * cs, -a * sn),
        0,
        [0xe5904c, 0xffce88, 0x3a403e, 0xffe7bb, 0x98643f][Math.floor(rand() * 5)],
      ];
    });
  }
  gallery(0, 0, 312, 112, 19);
  gallery(-2, -33, 278, 102, 13);
  gallery(-14, 34, 267, 102, 14);
  gallery(-83, 62, 131, 76, 17, 39);
  gallery(118, 60, 82, 62, 24, 16);
  mesh(mother, ball, porcelain, 118, 84, 0, 71, 10, 52);
  mesh(mother, panel, porcelain, 93, 21, 107, 76, 18, 6);
  lettering(mother, 'B2Bytes', 93, 21, 110.25, 63);
  for (const [x, material, r, g] of [
    [176, porcelain, 119, band],
    [190, carbon, 121, band],
    [198, cyan, 121, trim],
    [207, copper, 118, band],
    [218, amber, 115, trim],
  ]) {
    const arch = mesh(mother, g, material, x, 5, 0, r, r * 1.13, r);
    arch.rotation.set(0, Math.PI / 2, 0.23, 'ZYX');
  }
  for (const s of [-1, 1]) {
    mesh(mother, ball, gunmetal, 172, -16, s * 69, 144, 19, 27);
    mesh(mother, ball, cyan, 185, -16, s * 94, 66, 0.92, 2);
    mesh(mother, ball, porcelain, 204, 7, s * 92, 16, 69, 11).rotation.z = 0.2;
  }
  function tunnel(z, r, len, n) {
    const bay = add(scene, new T.Group(), 0, 0, z);
    mesh(
      bay,
      new T.CylinderGeometry(r, r, len, 32, 1, true),
      new T.MeshStandardMaterial({ color: 0x192434, side: T.DoubleSide }),
      0,
      0,
      0,
    ).rotation.x = Math.PI / 2;
    blocks(bay, gunmetal, 24, (i) => {
      const a = (tau * i) / 24;
      return [Math.cos(a) * r, Math.sin(a) * r, 0, 1.5, 1.4, len, 0, 0, a];
    });
    blocks(bay, cyan, 12, (i) => {
      const a = (tau * i) / 12;
      return [Math.cos(a) * (r - 0.87), Math.sin(a) * (r - 0.87), 0, 0.27, 0.19, len * 0.96, 0, 0, a];
    });
    for (let i = 0; i < n; i++) {
      const height = -len * 0.5 + (i * len) / (n - 1);
      mesh(bay, band, i % 2 ? carbon : copper, 0, 0, height, r, r, r);
      mesh(bay, trim, i % 2 ? cyan : beacon, 0, 0, height + 0.4, r * 0.94, r * 0.94, r);
    }
    mesh(bay, panel, carbon, 0, -r * 0.62, 0, r * 1.6, 0.62, len);
    for (const side of [-1, 1])
      mesh(bay, panel, amber, side * r * 0.33, -r * 0.62 + 0.35, 0, 0.17, 0.12, len);
  }
  tunnel(-14, 20, 82, 10);
  tunnel(-749, 22, 104, 9);
  // End the shot on a lit berth, not against a flat back wall. The station
  // receives the vehicle on a raised magnetic cradle aligned with both engines.
  mesh(scene, new T.CircleGeometry(22, 64), black, 0, 0, -784);
  for (const r of [12, 18]) mesh(scene, trim, cyan, 0, 0, -783, r, r, r);
  const berth = add(scene, new T.Group(), 0, 0, -763);
  mesh(berth, panel, gunmetal, 0, -7.72, 0, 13.7, 10.8, 16);
  mesh(berth, panel, carbon, 0, -2.13, 0, 14.1, 0.4, 16.3);
  const dockLights = lit(blue ? 0x60cfff : 0xff7140);
  for (const side of [-1, 1]) {
    mesh(berth, panel, dockLights, side * 6.68, -1.89, 0, 0.15, 0.08, 16);
    mesh(berth, panel, gunmetal, side * 2.12, -1.74, 0, 1.24, 0.4, 7.12);
    mesh(berth, panel, cyan, side * 2.12, -1.52, 0, 0.91, 0.052, 6.9);
    mesh(berth, panel, copper, side * 6.45, 0.3, -5.75, 0.53, 4.5, 0.53);
    mesh(berth, ball, dockLights, side * 6.45, 2.6, -5.75, 0.27, 0.3, 0.27);
  }
  blocks(berth, amber, 16, (i) => [
    (i % 2 ? -1 : 1) * 5.83, -1.914, Math.floor(i / 2) * 2 - 7, 0.6, 0.04, 0.12,
  ]);
  mesh(berth, panel, porcelain, 0, 4.6, -19.4, 13, 3.44, 0.3);
  lettering(berth, 'B2Bytes', 0, 4.6, -19.2, 11.4);
  const berthLight = add(berth, new T.PointLight(0xffc393, 0, 18), 0, 6, -3.5);
  const path = new T.CatmullRomCurve3([
    v(),
    v(0, 0, -61),
    v(blue ? -18 : 37, blue ? 14 : 27, -195),
    v(blue ? -24 : 65, blue ? 24 : 51, -358),
    v(blue ? -8 : 24, 16, -544),
    v(0, 0, -650),
    v(0, 0, -705),
    v(0, 0, -763),
  ]);
  const back = v(0, 0, -1);
  function draw(t, aspect) {
    const k = t * t * (3 - 2 * t);
    const departure = ease(t, 0.11, 0.33),
      approach = ease(t, 0.32, 0.62),
      landing = ease(t, 0.69, 0.93),
      capture = ease(t, 0.855, 0.99);
    const arc = departure - approach,
      cruise = Math.sin(Math.PI * t);
    const slim = T.MathUtils.clamp((1.18 - aspect) / 0.77, 0, 1);
    const direction = path.getTangentAt(k);
    shuttle.position.copy(path.getPointAt(k));
    shuttle.position.y -= capture * 0.78;
    shuttle.quaternion.setFromUnitVectors(back, direction);
    shuttle.rotateZ((blue ? -0.18 : 0.31) * Math.sin(t * tau * 1.47) * cruise * (1 - capture));
    berthLight.intensity = 108 * landing;
    dockLights.color.setHex(capture > 0.85 ? 0x77ffd1 : blue ? 0x60cfff : 0xff7140);
    flare.uniforms.thrust.value = (0.64 + 0.62 * cruise) * (1 - 0.92 * capture);
    engines.forEach((jet) => {
      jet.scale.z = (1.1 + cruise * (4.2 + 0.34 * Math.sin(t * 151))) * (1 - 0.97 * capture);
    });
    const yaw =
      ((blue ? -0.41 : 0.46) * (1 - departure) + (blue ? -0.73 : 0.91) * arc + 0.21 * (approach - landing)) *
        (1 - 0.37 * slim) + (blue ? -0.2 : 0.2) * capture;
    const range = (16 + 7 * slim + cruise * 5) * (1 - 0.15 * landing);
    eye.position
      .copy(shuttle.position)
      .add(v(Math.sin(yaw) * range, 3.6 + 3 * arc + 0.85 * cruise, Math.cos(yaw) * range));
    eye.lookAt(shuttle.position.clone().add(v(0, 0.45 + 0.68 * cruise - slim * 1.5, -1.45 * cruise)));
    eye.rotateZ(-0.105 * arc + 0.056 * (approach - landing));
    eye.aspect = aspect;
    eye.fov = 51 + 18 * slim + cruise * 7;
    eye.updateProjectionMatrix();
    sky.position.copy(eye.position);
    world.rotation.set(-0.88, 0.44 + 0.06 * t, 0.28);
    renderer.render(scene, eye);
  }
  function dispose() {
    disposed = true;
    const resources = new Set([...textures, ...batches]);
    scene.traverse((o) => {
      if (o.geometry) resources.add(o.geometry);
      if (o.material) resources.add(o.material);
    });
    resources.forEach((resource) => resource.dispose());
  }
  return { draw, dispose };
}
