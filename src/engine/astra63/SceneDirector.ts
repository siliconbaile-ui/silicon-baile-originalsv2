import * as T from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {AudioTelemetryFrame} from './types';

export function pixelBudget(width:number,height:number,ratio:number,scale=1){
  return Math.min(ratio, Math.max(1,Math.min(width<800?1.5:2,ratio,Math.sqrt(3600000/(width*height)))*scale));
}

export class AdaptiveDetail {
  scale=1;
  private elapsed=0;
  private count=0;
  private fast=0;
  sample(ms:number) {
    if(ms<=0||ms>250)return false;
    this.elapsed+=ms;
    if(++this.count<30)return false;
    const avg=this.elapsed/this.count;
    this.elapsed=this.count=0;
    const old=this.scale;
    this.fast=avg<17.3?this.fast+1:0;
    if(avg>22)this.scale=Math.max(.55,this.scale-.12);
    else if(this.fast>=3){this.scale=Math.min(1,this.scale+.06);this.fast=0;}
    return old!==this.scale;
  }
}

// Equivalente local de un plató HDR. El mapa se cocina una vez y se libera
// junto al salón. La ilustración de las ventanas se conserva en sRGB.
export class SceneDirector {
  readonly quality=new AdaptiveDetail();
  private environment?:T.WebGLRenderTarget;
  private rings:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>[]=[];
  private lights:T.ShaderMaterial[]=[];
  private meter:T.Line<T.BufferGeometry,T.LineBasicMaterial>;
  private vertices=new Float32Array(129*3);
  private dust:T.Points;
  constructor(world:T.Scene,renderer:T.WebGLRenderer,sprite:T.Texture) {
    renderer.toneMapping=T.AgXToneMapping;
    renderer.toneMappingExposure=.96;
    // Evitar la captura de seis caras HDR durante la entrada en equipos compactos.
    const compact=Math.min(renderer.domElement.clientWidth,renderer.domElement.clientHeight)<520;
    if(!compact && renderer.extensions.has('EXT_color_buffer_float')){
      const studio=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
      try{
        this.environment=pmrem.fromScene(studio,.035,.1,60);
        world.environment=this.environment.texture;
        world.environmentIntensity=.075;
      } finally {studio.dispose();pmrem.dispose();}
    }
    for(const s of [-1,1]){
      const tint=s<0?0xffd391:0x90cdff;
      const light=new T.DirectionalLight(tint,.69);
      light.position.set(s*6,4,-4);
      world.add(light);
      const mat=new T.ShaderMaterial({
        transparent:true,blending:T.AdditiveBlending,depthWrite:false,
        uniforms:{ tint:{value:new T.Color(tint)},power:{value:.13} },
        vertexShader:`
          varying float fade;
          void main(){
            vec4 v=modelViewMatrix*vec4(position,1.);
            float edge=max(dot(normalize(normalMatrix*normal),normalize(-v.xyz)),0.);
            fade=pow(uv.y,1.65)*pow(edge,1.8);
            gl_Position=projectionMatrix*v;
          }`,
        fragmentShader:`
          uniform vec3 tint; uniform float power; varying float fade;
          void main(){ gl_FragColor=vec4(tint,fade*power);
          #include <colorspace_fragment>
          }`
      });
      this.lights.push(mat);
      for(let k=0;k<3;k++){
        const x=2.62*s, z=-2.4+k*5.36;
        const shaft=new T.Mesh(new T.CylinderGeometry(.105,1.85,8.05,24,1,true),mat);
        shaft.position.set(x,3.69,z);
        shaft.rotation.z=-s*.32;world.add(shaft);
        const bulb=new T.Sprite(new T.SpriteMaterial({map:sprite,color:tint,transparent:true,
          depthWrite:false,blending:T.AdditiveBlending,opacity:.79}));
        bulb.position.set(x+s*1.26,7.45,z);
        bulb.scale.setScalar(1.45);world.add(bulb);
        const pool=new T.Mesh(new T.PlaneGeometry(5,5),new T.MeshBasicMaterial({map:sprite,color:tint,
          transparent:true,opacity:.15,depthWrite:false,blending:T.AdditiveBlending}));
        pool.rotation.x=-Math.PI/2;pool.position.set(x-s*1.26,.014,z);world.add(pool);
      }
    }
    for(const r of [1.61,3.33,3.39,4.53]){
      const ring=new T.Mesh(new T.RingGeometry(r,r+.018,160),new T.MeshBasicMaterial({
        transparent:true,depthWrite:false,color:r>3.37?0x84b7d6:0xffdfac,blending:T.AdditiveBlending}));
      ring.rotation.x=-Math.PI/2;ring.position.set(0,.021,5);
      world.add(ring);this.rings.push(ring);
    }
    const stars=new Float32Array(480*3);
    for(let j=0;j<480;j++){
      stars[j*3]=Math.cos(13.71*j)*7;
      stars[j*3+1]=1+(j*1.669)%7;
      stars[j*3+2]=(j*4.4321)%17-3;
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(stars,3));
    this.dust=new T.Points(geo,new T.PointsMaterial({size:.018,color:0xffe5c2,transparent:true,opacity:.46,depthWrite:false}));
    world.add(this.dust);
    const wave=new T.BufferGeometry();
    const colors=new Float32Array(129*3);
    const cool=new T.Color(0x80cdff),sun=new T.Color(0xffcb8c),point=new T.Color();
    for(let j=0;j<=128;j++){
      this.vertices[3*j]=(j-64)*.037;
      point.lerpColors(cool,sun,j/128).toArray(colors,j*3);
    }
    wave.setAttribute('color',new T.BufferAttribute(colors,3));
    wave.setAttribute('position',new T.BufferAttribute(this.vertices,3).setUsage(T.DynamicDrawUsage));
    wave.boundingSphere=new T.Sphere(new T.Vector3(),3);
    this.meter=new T.Line(wave,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.81}));
    this.meter.position.set(0,2.56,-3.77);
    world.add(this.meter);
  }
  update(f:AudioTelemetryFrame,time:number,still:boolean){
    const pulse=still?0:f.beatImpulse;
    this.dust.visible=this.quality.scale>.65;
    this.dust.position.y=.31*Math.sin(time*.37);
    for(const mat of this.lights)mat.uniforms.power.value=.24+.095*pulse;
    for(const ring of this.rings)ring.material.opacity=.32+.21*pulse;
    for(let i=0;i<=128;i++){
      const energy=f.spectrumBands[Math.min(31,i>>2)];
      this.vertices[i*3+1]=Math.sin(i*.27+time*2)*(.036+energy*.29)*Math.sin(i*Math.PI/128);
    }
    this.meter.geometry.attributes.position.needsUpdate=true;
  }
  dispose(){this.environment?.dispose();}
}
