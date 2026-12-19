import * as T from 'three';
const rad=T.MathUtils.degToRad;
export function turn(heading,elevation){
  return new T.Quaternion().setFromEuler(new T.Euler(rad(elevation),-rad(heading),0,'YXZ'));
}
// Eye, yaw, pitch, lens, horizontal and vertical travel. Interpolate for tablets.
const views={
  overview:[[-.49,1.63,1.91,-6,-4.9,61,30,5],[-.76,1.62,1.91,-6.5,-5,74,42,5]],
  tree:[[-.91,1.65,1.91,-4.5,-5,61,15,5],[-.95,1.59,1.91,-4.5,-4.2,72,6,5]],
  hearth:[[-.76,1.08,.32,-46,-5,65,10,8],[-1.35,1.16,.82,-28,-6,82,9,8]],
  window:[[.59,1.36,-1.93,0,0,58,18,12],[.63,1.36,-1.93,0,0,77,18,12]],
  writing:[[.41,1.19,-.91,0,-15,33,12,7],[.43,1.19,-.68,0,-14,62,7,6]],
  desk:[[.44,1.22,-1.30,0,-33,42,3,3],[.44,1.25,-1.12,0,-27,57,3,3]],
  gifts:[[-.24,1.28,.96,-21,-35,49,15,8],[-.30,1.50,1.20,-17,-33,80,12,7]],
  record:[[.60,.94,-1.47,90,-31,44,10,4],[.60,.94,-1.47,90,-31,65,8,5]],
  tv:[[.46,1.055,-.635,90,-1,48,12,6],[.11,1.055,-.635,90,-1,70,4,5]]
};
export function composeIntegratedView(id,aspect,treePoints){
  const [wide,tall]=views[id==='hang'?'tree':id];
  const p=T.MathUtils.smoothstep(1.42-aspect,0,.96);
  let [x,y,z,heading,elevation,fov,pan,tilt]=wide.map((v,i)=>T.MathUtils.lerp(v,tall[i],p));
  // Frame both outside corners of the front row, including the bows on tall boxes.
  if(id==='gifts')fov=Math.max(fov,2*T.MathUtils.radToDeg(Math.atan(.612/aspect)));
  else if(id==='window')fov=Math.min(fov,2*T.MathUtils.radToDeg(Math.atan(1.08/aspect)));
  else if(aspect<.46)fov=Math.min(101,2*T.MathUtils.radToDeg(Math.atan(Math.tan(rad(fov*.5))*.46/aspect)));
  if(id==='hang'){
    // Landscape has less clearance above the star and below the lowest branches.
    const magnification=T.MathUtils.lerp(1.03,1.06,p);
    fov=2*T.MathUtils.radToDeg(Math.atan(Math.tan(rad(fov*.5))/magnification));
  }
  if(id==='overview'&&new URLSearchParams(location.search).get('style')==='b'){
    x+=.31*(1-p);heading+=7.1*(1-p);elevation+=.35*(1-p);fov-=.6*(1-p);
  }
  const shift=p*({tv:-.005,writing:-.045,desk:-.067}[id]??0)-(id==='writing'?.105*(1-p):0);
  const left=id==='overview'?T.MathUtils.lerp(25,21,p):id==='hearth'?6:pan;
  return {left,position:new T.Vector3(x,y,z),heading,elevation,pan,tilt,quaternion:turn(heading,elevation),
    fov,shift,rise:['tv','record'].includes(id)?p*.105:id==='writing'?.036*(1-p):0,framingPoints:treePoints};
}
