import * as T from 'three';
const rad=T.MathUtils.degToRad;
export function turn(heading,elevation){
  return new T.Quaternion().setFromEuler(new T.Euler(rad(elevation),-rad(heading),0,'YXZ'));
}
// Eye, yaw, pitch, lens, horizontal and vertical travel. Interpolate for tablets.
const views={
  overview:[[-.49,1.47,1.77,-6,-3.5,66,58,27],[-.76,1.46,1.78,-7,-3,86,62,25]],
  tree:[[-.91,1.49,1.76,-5,-3.5,66,57,26],[-.95,1.43,1.76,-5,-2,82,60,28]],
  hearth:[[-1.49,.97,.38,-34,-10,66,63,36],[-1.35,1.16,.82,-31,-6,82,70,39]],
  writing:[[.41,1.19,-.91,0,-15,49,65,28],[.43,1.19,-.68,0,-14,62,72,36]],
  desk:[[.46,1.14,-1.30,0,-31,31,8,6],[.46,1.14,-1.06,0,-24,41,9,7]],
  hang:[[-.54,1.39,-.12,-31,0,34,32,26],[-.54,1.39,-.12,-31,0,43,40,32]],
  gifts:[[.44,1.19,-1.03,-73,-45,39,40,24],[.44,1.19,-1.03,-73,-45,57,44,26]],
  record:[[.60,.94,-1.47,90,-31,44,45,30],[.60,.94,-1.47,90,-31,65,55,30]],
  tv:[[.46,1.055,-.635,90,-1,48,50,32],[.11,1.055,-.635,90,-1,68,64,38]]
};
export function composeIntegratedView(id,aspect,treePoints){
  const [wide,tall]=views[id];
  const p=T.MathUtils.smoothstep(1.42-aspect,0,.96);
  let [x,y,z,heading,elevation,fov,pan,tilt]=wide.map((v,i)=>T.MathUtils.lerp(v,tall[i],p));
  if(aspect<.46)fov=Math.min(101,2*T.MathUtils.radToDeg(Math.atan(Math.tan(rad(fov*.5))*.46/aspect)));
  if(id==='overview'&&new URLSearchParams(location.search).get('style')==='b'){
    x+=.31*(1-p);heading+=7.1*(1-p);elevation-=.57*(1-p);fov-=.6*(1-p);
  }
  const shift=p*({tv:-.005,writing:-.045,desk:-.067}[id]??0);
  return {position:new T.Vector3(x,y,z),heading,elevation,pan,tilt,quaternion:turn(heading,elevation),
    fov,shift,rise:['gifts','tv','record','hang'].includes(id)?p*.105:0,framingPoints:treePoints};
}
