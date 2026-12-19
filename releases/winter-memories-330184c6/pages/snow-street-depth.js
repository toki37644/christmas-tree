import * as T from 'three';

// Keep the source plate in its original perspective in the centre. Beyond
// that lens, continue the forest around a closed shell inside the 45m far clip.
export function refineSnowStreet(root,enabled=true){
  let plate;
  root.traverse(o=>{if(o.isMesh && o.material.emissiveMap)plate=o;});
  if(!plate||!enabled)return {enabled:false};
  const photo=plate.material.emissiveMap;
  photo.generateMipmaps=true;
  photo.minFilter=T.LinearMipmapLinearFilter;
  plate.removeFromParent();
  const sky=new T.Mesh(new T.SphereGeometry(19,64,32),new T.ShaderMaterial({
    side:T.BackSide, uniforms:{photo:{value:photo}},
    vertexShader:`
      varying vec3 offset;
      void main(){
        offset=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D photo;
      varying vec3 offset;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(offset);
        vec3 ray=normalize(offset+vec3(.46,1.14,-1.30)-cameraPosition);
        float a=atan(d.x,-d.z);
        float side=smoothstep(.51,.86,abs(a));
        float u=.46+tan(clamp(a,-.82,.82))*.55;
        float v=.588-d.y/max(.42,length(d.xz))*mix(1./max(.64,cos(a)),1.12,side);
        // Use only the unbuilt wooded hillside for the wings. Vary the
        // ridgeline independently of the snow line.
        float wing=.663+.61*abs(fract(a*1.35+.43)-.5);
        float rise=.055*sin(7.*a)+.023*sin(13.*a);
        vec2 uv=vec2(wing,v+rise*(1.-smoothstep(.33,.84,v)));
        vec3 forest=texture2D(photo,clamp(uv,.002,.998)).rgb;
        vec3 original=texture2D(photo,clamp(vec2(u,v),.002,.998)).rgb;
        float edge=smoothstep(.79,.98,abs(u-.5)*2.);
        vec3 c=mix(original,forest,edge);
        float h=mix(v,uv.y,edge);
        vec3 moon=normalize(vec3(.195,.35,-1.));
        float r=length(ray-moon);
        float glow=exp(-r*8.);
        vec2 cloudUV=ray.xy*vec2(5.,26.);
        float haze=noise(cloudUV)*.68+noise(cloudUV*2.7)*.32;
        vec3 sky=mix(vec3(.033,.075,.158),vec3(.004,.010,.034),smoothstep(.07,.78,ray.y));
        sky+=vec3(.16,.27,.45)*glow*(.32+haze)+vec3(.012,.024,.041)*haze;
        float disc=1.-smoothstep(.025,.028,r);
        float maria=noise(ray.xy*92.)*.6+noise(ray.xy*230.)*.4;
        sky+=vec3(.63,.80,1.)*exp(-r*37.)+disc*vec3(1.7,1.88,2.)*(.52+maria);
        // The night sky in the photograph is almost neutral. Preserve
        // blue snow on fine twigs against the new atmosphere.
        float clear=(1.-smoothstep(.009,.022,c.b-c.r))*(1.-smoothstep(.38,.49,h));
        clear=max(clear,1.-smoothstep(-.01,.085,h));
        c*=vec3(1.76,1.91,2.14);
        c+=vec3(.032,.059,.103)*glow;
        c=mix(c,sky,clear);
        // Intersect a low snowfield in world space. Its moving crest
        // covers the lower edge of the distant hedge without a hard seam.
        vec2 ground=cameraPosition.xz+ray.xz*(cameraPosition.y-.12)/max(.025,-ray.y);
        float drift=noise(ground*vec2(.55,1.35));
        float fine=noise(ground*vec2(2.,4.));
        vec3 bank=vec3(.069,.129,.237)*(.65+.65*drift+.16*fine);
        bank+=vec3(.052,.071,.092)*exp(-abs(ground.x-1.4)*.85);
        float nearSnow=smoothstep(.84,.97,v+.043*drift);
        c=mix(c,bank,nearSnow);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.position.set(.46,1.14,-1.30);
  sky.name='Snow | moonlit forest';
  sky.userData.nonBlocking=true;
  // Shade the sky only where opaque room geometry has left depth uncovered.
  sky.renderOrder=1000;
  root.add(sky,nearGrove());
  return {enabled:true,radius:19};
}



// Forked bare trees, in metres. A single mesh carries both the bark and
// the dusting on upward-facing facets, so the silhouette holds at grazing angles.
function nearGrove(){
  let seed=3581;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const V=T.Vector3,up=new V(0,1,0),moon=new V(.195,.35,-1).normalize();
  const positions=[],colors=[],indices=[];
  function limb(start,dir,length,radius,depth){
    let p=start;
    const n=depth>2?9:5;
    const sides=depth>2?9:5;
    let previousRing;
    const ref=new V(0,0,1);
    let tangent=dir.clone().normalize();
    for(let i=0;i<=n;i++){
      const t=i/n,r=Math.max(.0023,radius*(1-.94*t));
      const x=new V().crossVectors(tangent,ref).normalize(),y=new V().crossVectors(tangent,x);
      const first=positions.length/3;
      for(let k=0;k<sides;k++){
        const theta=k*2*Math.PI/sides;
        const normal=x.clone().multiplyScalar(Math.cos(theta)).addScaledVector(y,Math.sin(theta));
        const snow=T.MathUtils.smoothstep(normal.y+.21*normal.dot(moon)+random()*.22,.32,.76);
        const vertex=p.clone().addScaledVector(normal,r*(.93+.14*random()+.35*snow));
        if(depth===3 && !i)vertex.y-=2;
        positions.push(...vertex.toArray());
        const lit=.42+.34*random()+.95*Math.max(0,normal.dot(moon));
        colors.push(.012*lit+.088*snow,.023*lit+.152*snow,.049*lit+.244*snow);
        if(i){
          const a=first+k,b=first+(k+1)%sides;
          const j=previousRing+k,l=previousRing+(k+1)%sides;
          indices.push(j,l,a,l,b,a);
        }
      }
      previousRing=first;
      if(i===n)break;
      if(depth>0&&i>=2){
        const az=i*2.40+random()*.81;
        const fork=new V(Math.cos(az),.24+random()*.65,Math.sin(az));
        fork.addScaledVector(tangent,.32).normalize();
        limb(p,fork,length*(.24+random()*.32)*(1-.65*t),r*(.40+random()*.21),depth-1);
      }
      const jitter=depth===3?.105:.27;
      tangent.add(new V(random()-.5,random()-.5,random()-.5).multiplyScalar(jitter))
        .addScaledVector(up,depth===3?.015:.085).normalize();
      p=p.clone().addScaledVector(tangent,length/n);
    }
  }
  const roots=[[-2.75,-5.55,6.4,.135,.09],[2.94,-5.95,5.8,.104,.06],[-4.6,-6.9,6.9,.155,-.07],[4.85,-7.4,6.5,.17,-.13]];
  for(const [x,z,h,w,tilt] of roots){
    limb(new V(x,-.32,z),new V(tilt,1,0),h,w,3);
  }
  // A rolling foreground drift falls away behind the trunks. Share the
  // branch draw call and bake contact shadows into its vertex colours.
  const cols=144,rows=58;
  for(let j=0;j<=rows;j++){
    const z=-2.55-j*.15;
    for(let i=0;i<=cols;i++){
      const x=(i-cols/2)*.135;
      const crest=Math.sin(x*2.1+z*.71)*.045+Math.sin(3.7*z+.81*x)*.038;
      let y=.10+crest-.32*Math.max(0,-z-7.8)**2-.48*Math.max(0,Math.abs(x)-7.2)**2;
      let shade=1;
      for(const [tx,tz] of roots){
        const d=(x-tx)**2+(z-tz)**2;
        y+=.16*Math.exp(-2.5*d);
        shade*=1-.71*Math.exp(-7*d);
        shade*=1-.36*Math.exp(-14*(x-tx+.21*(z-tz))**2-.36*(z-tz)**2);
      }
      const light=(.83+crest*2.3+.12*Math.sin(x+z*2)+.052*random())*shade;
      const a=positions.length/3;
      positions.push(x,y,z);
      colors.push(.084*light,.157*light,.282*light);
      if(i&&j)indices.push(a-cols-2,a-cols-1,a,a-cols-2,a,a-1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  const trees=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}));
  trees.name='Snow | foreground boughs';
  trees.userData.nonBlocking=true;
  return trees;
}




