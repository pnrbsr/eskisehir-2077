import * as THREE from 'three';
import {buoyHeave} from './MotionData';

// Local coordinates are Blender X and -Y. Sample an offline 48 Hz shallow-water
// solve, so the game never allocates a simulation grid or renders a reflection pass.
export class PorsukMotion {
  private atlas=new THREE.TextureLoader().load('./porsuk-motion.png',()=>{this.ready=true});
  private ready=false;
  private frame={value:new THREE.Vector3()};
  private markers:THREE.InstancedMesh;
  private matrix=new THREE.Matrix4();
  private anchors=[[-49,8],[-57,0],[-65,-7]];
  constructor(scene:THREE.Scene,water:THREE.MeshPhysicalMaterial){
    this.atlas.flipY=false;
    this.atlas.generateMipmaps=false;
    this.atlas.minFilter=THREE.LinearFilter;
    water.onBeforeCompile=shader=>{
      shader.uniforms.porsukAtlas={value:this.atlas};
      shader.uniforms.porsukFrame=this.frame;
      shader.vertexShader='varying vec2 porsukUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        porsukUV=(vec2(position.x,-position.z)+vec2(105.,36.))/92.;
      `);
      shader.fragmentShader=`
        uniform sampler2D porsukAtlas;
        uniform vec3 porsukFrame;
        varying vec2 porsukUV;
        vec2 riverSlope(float f){
          vec2 tile=vec2(mod(f,10.),floor(f/10.));
          return texture2D(porsukAtlas,(tile+clamp(porsukUV,.01,.99))/vec2(10.,8.)).rg-vec2(128./255.);
        }
      `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 edge=min(porsukUV,1.-porsukUV);
        if(porsukFrame.z>0. && min(edge.x,edge.y)>0.){
          vec2 slope=mix(riverSlope(porsukFrame.x),riverSlope(porsukFrame.x+1.),porsukFrame.y);
          float strength=smoothstep(0.,.05,min(edge.x,edge.y))*porsukFrame.z;
          normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*strength);
        }
      `);
    };
    const geo=new THREE.CylinderGeometry(.21,.21,.7,12,10);
    const positions=geo.getAttribute('position'),rgb=[];
    const red=new THREE.Color(0xe83323),stripe=new THREE.Color(0xffecac);
    for(let i=0;i<positions.count;i++)rgb.push(...(Math.abs(positions.getY(i)-.21)<.04?stripe:red).toArray());
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    this.markers=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({vertexColors:true}),3);
    this.markers.boundingSphere=new THREE.Sphere(new THREE.Vector3(-57,0,0),13);
    scene.add(this.markers);
  }
  update(x:number,z:number,time:number,quality:number){
    const d2=(x+59)**2+(z+10)**2;
    this.markers.visible=d2<180**2;
    // Ping-pong the finite bake without a discontinuity at the loop seam.
    const f=79-Math.abs(time*8%158-79),i=Math.min(78,Math.floor(f)),mix=f-i;
    this.frame.value.set(i,mix,this.ready&&quality>0&&d2<150**2?.55:0);
    if(!this.markers.visible)return;
    for(let k=0;k<3;k++){
      const [bx,bz]=this.anchors[k];
      const y=.025+buoyHeave[i][k]*(1-mix)+buoyHeave[i+1][k]*mix;
      this.markers.setMatrixAt(k,this.matrix.makeTranslation(bx,y,bz));
    }
    this.markers.instanceMatrix.needsUpdate=true;
  }
  dispose(){
    this.markers.geometry.dispose();
    (this.markers.material as THREE.Material).dispose();
    this.markers.dispose();
    this.atlas.dispose();
  }
}
