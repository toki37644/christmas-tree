import * as T from 'three';

const cream='#fff0cc', snow='#fff9e3', red='#d62c35', wine='#912339', gold='#ffca53',
  pine='#075045', green='#128461', night='#12334a', ice='#9ad4d2';
const alphabet={
 M:'10001 11011 10101 10101 10001 10001 10001',
 E:'11111 10000 10000 11110 10000 10000 11111',
 R:'11110 10001 10001 11110 10100 10010 10001',
 Y:'10001 10001 01010 00100 00100 00100 00100',
 C:'01111 10000 10000 10000 10000 10000 01111',
 H:'10001 10001 10001 11111 10001 10001 10001',
 I:'11111 00100 00100 00100 00100 00100 11111',
 S:'01111 10000 10000 01110 00001 00001 11110',
 T:'11111 00100 00100 00100 00100 00100 00100',
 A:'01110 10001 10001 11111 10001 10001 10001',
 O:'01110 10001 10001 10001 10001 10001 01110'
};


Object.assign(alphabet,{
 B:'11110 10001 10001 11110 10001 10001 11110',
 D:'11110 10001 10001 10001 10001 10001 11110',
 F:'11111 10000 10000 11110 10000 10000 10000',
 G:'01111 10000 10000 10111 10001 10001 01110',
 J:'00111 00010 00010 00010 00010 10010 01100',
 L:'10000 10000 10000 10000 10000 10000 11111',
 N:'10001 11001 11001 10101 10011 10011 10001',
 W:'10001 10001 10001 10101 10101 11011 10001',
 ' ':'00000 00000 00000 00000 00000 00000 00000'
});
function design(id,back,{box,dot,letters,star}){
 const fir='#075643',leaf='#088353',berry='#bd2137',claret='#791d36',blue='#95cfdc',frost='#cfedef',ink='#142c4b',amber='#ffb538';
 const disk=(x,y,r,c)=>{
   for(let j=-r;j<=r;j++){
     const w=Math.round(Math.sqrt(r*r-j*j));box(x-w,y+j,2*w+1,1,c);
   }
 };
 const stroke=(x,y,X,Y,c,s=1)=>{
   const n=Math.max(Math.abs(x-X),Math.abs(y-Y),1);
   for(let i=0;i<=n;i++)dot(x+(X-x)*i/n,y+(Y-y)*i/n,c,s);
 };
 const word=(str,y,s,c,gap=1)=>letters(str,Math.floor((96-str.length*(5*s+gap)+gap)/2),y,s,c,gap);
 const sprite=(rows,x,y,c,s=1,flip=false)=>rows.forEach((row,j)=>[...row].forEach((v,i)=>{
   if(v!=='_')dot(x+(flip?row.length-1-i:i)*s,y+j*s,typeof c==='string'?c:c[v],s);
 }));
 const flake=(x,y,c,s=1)=>{
   for(const a of [-1,1])for(const b of [-1,1]){
     for(let i=0;i<=6;i++){
       dot(x+a*i*s,y,c,s);dot(x,y+b*i*s,c,s);
       if(i<5)dot(x+a*i*s,y+b*i*s,c,s);
     }
     for(let i=1;i<=2;i++){
       dot(x+a*i*s,y+b*(3+i)*s,c,s);dot(x+a*(3+i)*s,y+b*i*s,c,s);
     }
   }
 };
 const heart=(x,y,c,s=1)=>sprite(['_XX_XX_','XXXXXXX','XXXXXXX','_XXXXX_','__XXX__','___X___'],x,y,c,s);
 let seed=2512+id;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const snowing=(n,y,h,c)=>{for(let j=0;j<n;j++)dot(6+random()*83,y+random()*h,c,j%7?1:2)};
 box(0,0,96,144,cream);
 if(id===0){
   const deer=['_________X____X__','_________X_X__X_X','_________XXX__XXX','___________X__X__','________X__XXXX__','_________XXXXXX__','__________XX_XXXX','__________XXXXXXX','_________XXX_____','X_______XXXX_____','_XXXXXXXXXXX_____','_XXXXXXXXXXX_____','__XXXXXXXXX______','__XXX___XXX______','__XX_____XX______','_X_X_____X_X_____','_X__X____X__X____','X___X___X___X____'];
   const trim=y=>{
     box(3,y,90,14,claret);box(3,y+1,90,1,gold);box(3,y+12,90,1,gold);
     for(let x=8;x<=88;x+=10){
       for(let i=-4;i<=4;i++)for(const d of [-1,1])dot(x+i,y+6+d*(4-Math.abs(i)),cream);
       dot(x-1,y+5,gold,3);
     }
   };
   trim(127);
   if(back){sprite(deer,71,9,berry,1,true);heart(61,13,claret);return}
   box(3,3,90,124,berry);trim(3);
   for(const x of [14,81])flake(x,32,cream);
   flake(47,33,cream,2);
   for(const x of [27,68]){heart(x-3,29,gold);star(x,44,2,snow)}
   word('MERRY',52,2,cream,3);word('CHRISTMAS',71,1,gold,3);
   for(let x=7;x<93;x+=6)dot(x,83,cream,2);
   sprite(deer,7,88,cream,2);sprite(deer,55,88,cream,2,true);
   heart(41,103,gold,2);
   for(const x of [12,83])star(x,95,4,gold);
   return;
 }
 if(id===1){
   const sky='#202957',mid='#405487',far='#7495c1',shadow='#86b7db';
   const tree=(x,y,h,c)=>{
     box(x-1,y-h,2,h,c);
     for(let j=2;j<h-1;j++){
       const w=Math.floor(j*.26)+Math.floor((j%6)*.45);
       if(w>0)box(x-w,y-h+j,w*2+1,2,c);
     }
   };
   const house=(x,y,s)=>sprite(['___________ss__','_______ss__ss__','______ssss_ss__','_____ssssssrs__','____ssrrrrssr__','___ssrrggrrss__','__ssrrrgggrrss_','_ssrrrrrrrrrrss','ssdddddddddddss','__rgggrddrgggr_','__rgdgrddrgdgr_','__rgggrddrgggr_','__rrrrrddrrrrr_','_ssssssssssssss'],x,y,{s:snow,r:'#a54138',g:gold,d:ink},s);
   if(back){
     tree(72,27,16,mid);tree(85,27,22,ink);house(67,15,1);star(63,11,3,amber);
     for(let x=3;x<93;x++){const h=Math.round(4+2*Math.sin(x*.1));box(x,141-h,1,h,shadow)}
     for(const x of [9,17,24,78,86])tree(x,140,8+x%7,sky);
     return;
   }
   box(3,3,90,138,sky);snowing(100,7,76,frost);
   disk(65,28,16,cream);disk(72,23,14,sky);
   for(const [x,y] of [[13,40],[34,32],[82,55],[42,14],[31,53],[78,23]])star(x,y,4,gold);
   for(let x=3;x<93;x++){
     const y=49+Math.floor(Math.min(Math.abs(x-21)*.88,Math.abs(x-70)*.72+10));
     box(x,y,1,105-y,mid);box(x,y,1,3+(x%6),far);
   }
   for(let x=8;x<90;x+=5)tree(x,93,17+Math.floor(random()*20),ink);
   box(3,91,90,50,shadow);
   for(let x=3;x<93;x++){const y=91+Math.round(Math.sin(x/17)*4);box(x,y,1,141-y,frost)}
   tree(18,100,49,sky);tree(80,103,38,sky);
   for(let i=0;i<5;i++)dot(62-Math.sin(i*.55)*3-i,53-i*2,far,2);
   house(27,54,3);
   for(let j=0;j<21;j++){
     const w=Math.floor(j*.42)+2;
     box(48+Math.sin(j*.26)*8-w,96+j,2*w,1,shadow);
   }
   for(let i=0;i<26;i++)dot(7+random()*81,100+random()*16,snow,2);
   word('SILENT',119,1,sky,2);word('NIGHT',129,1,sky,3);
   return;
 }


 if(id===2){
   function orb(x,y,r){
     box(x-3,y-r-4,7,5,fir);box(x-2,y-r-3,1,3,gold);
     disk(x,y,r,leaf);
     for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
       if(i*i+j*j>r*r)continue;
       const shade=(i+j)/r;
       const mesh=(i+30)%3===0&&(j+30)%3===0;
       if(shade>.54||mesh)dot(x+i,y+j,fir);
       if(shade<-.55&&mesh)dot(x+i,y+j,cream,shade<-.95?2:1);
       if(shade>.54&&mesh)dot(x+i,y+j,leaf);
     }
     star(x-1,y-1,Math.floor(r*.72),cream);star(x-1,y-1,Math.floor(r*.36),gold);
   }
   if(back){
     box(76,5,1,11,fir);orb(76,21,7);star(63,16,3,leaf);star(87,11,2,amber);
     for(let x=8;x<94;x+=10){disk(x,135,3,fir);dot(x-1,134,cream);star(x+5,135,2,amber)}
     return;
   }
   box(3,3,90,138,fir);box(5,5,86,134,cream);
   for(const [x,y,r] of [[26,58,18],[67,36,13],[67,85,21]]){
     box(x,5,1,y-r-8,leaf);
     for(let j=10;j<y-r-5;j+=6)dot(x-1,j,gold,3);
     orb(x,y,r);
   }
   for(const [x,y,r] of [[13,18,4],[43,31,6],[82,56,4],[20,93,7],[38,82,3],[54,54,3],[34,103,4],[82,13,4],[12,125,3],[83,124,3]])star(x,y,r,leaf);
   for(const [x,y] of [[11,33],[52,17],[44,100],[29,86],[74,60],[12,81],[38,13]])star(x,y,3,amber);
   word('JOY',112,3,fir,4);
   return;
 }
 const rust='#cc3029',dark='#163d4c',carrot='#f67a23',pale='#addae4';
 function bird(x,y){
   sprite(['_____XX___','____XXXX__','___XXoXXXb','X_XXXXXXX_','_XXXXXXX__','__XrrrX___','___rrr____','___o_o____'],x,y,{X:rust,r:claret,o:dark,b:amber});
 }
 if(back){
   stroke(66,24,89,21,dark);stroke(77,23,85,27,dark);bird(70,16);
   for(const x of [65,87])star(x,12,3,blue);
   for(let x=3;x<93;x++)box(x,135+Math.round(Math.sin(x/10)*2),1,4,pale);
   for(const x of [10,31,53,77])star(x,133,2,blue);
   return;
 }
 box(3,3,90,138,pale);snowing(65,7,103,snow);
 word('LET IT',12,1,dark,2);word('SNOW',23,2,rust,3);
 for(const [x,y] of [[13,51],[78,76],[20,82],[83,19]])flake(x,y,snow);
 for(let x=3;x<93;x++){const y=114+Math.round(Math.sin(x*.09)*5);box(x,y,1,141-y,snow)}
 for(let j=-4;j<=4;j++){let w=31-j*j;box(48-w,128+j,2*w,1,blue)}
 for(const [x,y,X,Y] of [[34,104,10,91],[16,95,14,87],[67,102,84,85],[77,93,87,91]])stroke(x,y,X,Y,dark,2);
 const ball=(x,y,r)=>{
   disk(x,y,r,'#83b6cf');disk(x-1,y-1,r-1,frost);disk(x-3,y-3,r-3,snow);
 };
 ball(47,106,23);ball(46,70,17);
 box(25,55,42,5,dark);box(32,40,27,16,dark);box(32,50,27,5,rust);
 box(34,42,2,7,'#467883');bird(56,47);
 for(const x of [37,49])dot(x,67,dark,3);
 for(let i=0;i<12;i++)box(43-i,71+Math.floor(i/5),1,5-Math.floor(i/3),carrot);
 for(const [x,y] of [[38,78],[42,80],[46,80],[50,78],[53,76]])dot(x,y,dark,2);
 for(let j=0;j<10;j++)box(29,84+j,36,1,j>7?claret:rust);
 for(let x=32;x<65;x+=8)box(x,84,3,8,gold);
 for(let i=0;i<21;i++)box(54+Math.floor(i*.32),92+i,9,1,i%7<2?gold:rust);
 for(let i=0;i<9;i+=3)box(60+i,113,2,4,claret);
 for(let j=0;j<3;j++)disk(44,99+j*9,2,dark);
 for(const x of [11,19,78,85])box(x,130+x%6,4,1,blue);
}




export const styles={card:'圣诞树',deer:'红莓驯鹿',cabin:'月下小屋',joy:'冬青挂球',snowman:'雪人来信'};
function pixelArt(back,style){
 const canvas=document.createElement('canvas');
 canvas.width=96;canvas.height=144;
 const ctx=canvas.getContext('2d');
 const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)};
 const dot=(x,y,c,n=1)=>box(x,y,n,n,c);
 function letters(word,x,y,s,c,gap=1){
   for(const ch of word){
     alphabet[ch].split(' ').forEach((row,j)=>[...row].forEach((v,i)=>{
       if(v==='1')dot(x+i*s,y+j*s,c,s);
     }));
     x+=5*s+gap;
   }
 }
 function star(x,y,n,c){
   for(let j=-n;j<=n;j++){
     const w=Math.floor(n*(1-Math.abs(j)/n)**3);
     box(x-w,y+j,w*2+1,1,c);
   }
 }
 function band(y){
   box(3,y,90,9,red);
   for(let x=8;x<94;x+=10){
     for(let i=-3;i<=3;i++)for(const d of [-1,1])dot(x+i,y+4+d*(3-Math.abs(i)),cream);
     dot(x,y+4,gold);dot(x+5,y+4,cream);
   }
 }
 box(0,0,96,144,cream);
 const id=Object.keys(styles).indexOf(style)-1;
 if(id>=0){design(id,back,{box,dot,letters,star});return canvas;}
 band(132);
 if(back){
   for(const [x,y] of [[77,16],[84,20],[73,20]]){
     for(let i=-3;i<=3;i++)box(x+i,y+i,1,4-Math.abs(i),pine);
   }
   for(const [x,y] of [[77,21],[81,22],[79,25]])dot(x,y,red,3);
   star(69,14,2,gold);
 }else{
   box(3,3,90,128,night);
   let seed=2512;
   const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   for(let i=0;i<107;i++){
     const x=5+random()*85,y=6+random()*107;
     if(y>43||x<12||x>83)dot(x,y,i%3?ice:snow,i%8?1:2);
   }
   for(const [x,y] of [[13,15],[82,15],[21,55],[78,65],[12,89],[68,48],[29,76]])star(x,y,3,cream);
   for(const [word,x,y,gap] of [['MERRY',19,13,2],['CHRISTMAS',12,31,3]]){
     const s=word==='MERRY'?2:1;
     letters(word,x-1,y+1,s,red,gap);
     letters(word,x,y,s,cream,gap);
   }
   for(let x=3;x<93;x++){
     const y=110+Math.round(3*Math.sin((x-20)/16));
     box(x,y,1,131-y,ice);box(x,y+3,1,128-y,snow);
   }
   box(44,100,8,19,'#793834');
   for(const [top,w,h] of [[56,12,16],[65,18,18],[76,24,20],[89,31,21]]){
     for(let j=0;j<h;j++){
       const r=Math.floor((j+2)*w/(h+1)/2)*2;
       box(48-r,top+j,2*r+1,4,pine);
       box(48-r,top+j,Math.floor(r*1.6)+1,2,green);
     }
     for(let i=-w;i<=w;i++){
       const y=top+h-5-Math.floor(Math.abs(i)*.24)+Math.round(1.6*Math.sin(i*.5));
       box(48+i,y,1,4,ice);box(48+i,y,1,2,snow);
     }
     for(let i=-w+4;i<w;i+=8){
       const y=top+h-1-Math.floor(Math.abs(i)*.16);
       dot(47+i,y,i%3?gold:red,3);dot(47+i,y,snow);
     }
   }
   star(48,51,8,gold);star(48,51,4,snow);
   for(const [x,y,w,h,c,r] of [[15,112,14,10,red,gold],[28,116,11,8,pine,cream],[61,111,15,12,red,cream],[75,116,9,7,gold,red]]){
     box(x-2,y+h,w+4,2,ice);box(x,y,w,h,c);box(x-1,y,w+2,2,c);
     box(x,y+2,w,1,c===red?wine:night);
     const m=x+(w>>1);
     box(m-1,y-1,2,h+1,r);dot(m-3,y-3,r,2);dot(m+1,y-3,r,2);
   }
 }
 return canvas;
}

// Keep the 96 × 144 print grid crisp. The paper grain is much finer than the ink.
const stock=new Map();
function paperStock(back,style){
 const key=style+':'+back;
 if(stock.has(key))return stock.get(key);
 let seed=back?1226:1225;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const art=pixelArt(back,style),w=art.width*5,h=art.height*5;
 const sheet=document.createElement('canvas');
 sheet.width=w;sheet.height=h;
 const ctx=sheet.getContext('2d');
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(art,0,0,w,h);
 const ink=ctx.getImageData(0,0,w,h);
 const height=ctx.createImageData(w,h);
 const pulp=new Float32Array(w*h);
 for(const [size,strength] of [[32,9],[6,12],[2,20],[1,29]]){
   const cols=Math.ceil(w/size)+1;
   const grid=Float32Array.from({length:cols*(Math.ceil(h/size)+1)},()=>strength*(rand()-.5));
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const i=Math.floor(y/size)*cols+Math.floor(x/size),u=x%size/size,v=y%size/size;
     pulp[y*w+x]+=(1-v)*(grid[i]*(1-u)+grid[i+1]*u)+v*(grid[i+cols]*(1-u)+grid[i+cols+1]*u);
   }
 }
 // Short embedded fibres catch a little light on one side.
 for(let i=0;i<4300;i++){
   const x=rand()*(w-18)+9,y=rand()*(h-18)+9,a=rand()*Math.PI,len=2+rand()*6;
   for(let j=0;j<len;j++){
     const k=Math.round(y+j*Math.sin(a))*w+Math.round(x+j*Math.cos(a));
     pulp[k]-=18;pulp[k+w]+=10;
   }
 }
 for(let k=0;k<pulp.length;k++){
   const i=k*4,x=k%w,y=Math.floor(k/w);
   const edge=Math.min(x,w-1-x,y,h-1-y);
   const shade=pulp[k]+(edge===0?-35:edge===1?12:edge<5?-5:0);
   for(let c=0;c<3;c++){
     ink.data[i+c]+=shade-(c===2?3:0);
     height.data[i+c]=128+pulp[k]*3;
   }
   height.data[i+3]=255;
 }
 ctx.putImageData(ink,0,0);
 const relief=document.createElement('canvas');
 relief.width=w;relief.height=h;
 relief.getContext('2d').putImageData(height,0,0);
 stock.set(key,{sheet,relief});
 return stock.get(key);
}

export function printCard(back=false,style='card'){
 const {sheet}=paperStock(back,style);
 const copy=sheet.cloneNode();
 copy.getContext('2d').drawImage(sheet,0,0);
 return copy;
}

export function createPostcardModel(style='card'){
 const pivot=new T.Group(), paper=new T.Group();
 pivot.name='Pixel Christmas postcard';
 pivot.add(paper);
 paper.position.set(0,-.04,.018);
 const outline=new T.Shape();
 outline.moveTo(-.05,0);outline.lineTo(.05,0);outline.lineTo(.05,-.15);outline.lineTo(-.05,-.15);outline.closePath();
 const hole=new T.Path();
 hole.absarc(0,-.007,.0024,0,2*Math.PI);
 outline.holes.push(hole);
 const edge=new T.MeshStandardMaterial({color:cream,roughness:.92});
 const body=new T.ExtrudeGeometry(outline,{depth:.0008,bevelEnabled:false});
 paper.add(new T.Mesh(body,[new T.MeshBasicMaterial({visible:false}),edge]));
 const face=new T.ShapeGeometry(outline);
 const uv=face.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*10+.5,1+uv.getY(i)/.15);
 const brass=new T.MeshStandardMaterial({color:0xffbf52,roughness:.38,metalness:.48});
 for(const back of [false,true]){
   const {sheet,relief}=paperStock(back,style);
   const map=new T.CanvasTexture(sheet),bumpMap=new T.CanvasTexture(relief);
   map.colorSpace=T.SRGBColorSpace;
   const mat=new T.MeshStandardMaterial({map,bumpMap,bumpScale:.000045,roughness:.94,emissiveMap:map,emissive:0x777777});
   const side=new T.Mesh(face,mat);
   side.position.z=back?0:.0008;
   if(back)side.rotation.y=Math.PI;
   paper.add(side);
   const eye=new T.Mesh(new T.TorusGeometry(.003,.00072,8,28),brass);
   eye.position.set(0,-.007,side.position.z);paper.add(eye);
 }
 const path=new T.CatmullRomCurve3([
   [-.004,0,0],[0,.004,0],[.004,0,0],[.001,-.042,.021],
   [0,-.047,.019],[0,-.047,.016],[-.001,-.041,.014]
 ].map(p=>new T.Vector3(...p)),true);
 pivot.add(new T.Mesh(new T.TubeGeometry(path,80,.00088,8,true),new T.MeshStandardMaterial({color:red})));
 return pivot;
}

export function samplePostcard(scene,fir){
 const card=createPostcardModel();
 const center=fir.model.position;
 const toward=new T.Vector3(.324,0,1).normalize();
 const across=new T.Vector3(toward.z,0,-toward.x);
 const rank=p=>{
   const d=p.clone().sub(center);
   return d.dot(toward)-2*Math.abs(d.y-1.43)-1.25*Math.abs(d.dot(across)+.14);
 };
 const hook=fir.twigs.reduce((a,b)=>rank(a)>rank(b)?a:b);
 card.position.copy(hook).addScaledVector(toward,.095).add(new T.Vector3(0,.036,0));
 card.rotation.order='YXZ';
 card.rotation.set(-.19,Math.atan2(toward.x,toward.z),-.072);
 
 const wire=new T.CatmullRomCurve3([hook,hook.clone().addScaledVector(toward,.05).add(new T.Vector3(0,.034,0)),card.position,card.position.clone().add(new T.Vector3(.003,.005,.004))]);
 const clip=new T.Mesh(new T.TubeGeometry(wire,24,.0013,6),new T.MeshStandardMaterial({color:0xc58f3c,metalness:.45}));


 scene.add(clip,card);
 const face=card.children[0];
 return (mode,view)=>{
   face.rotation.y=mode==='back'?Math.PI:0;
   if(mode==='room')return;
   const target=card.localToWorld(new T.Vector3(0,-.099,.018));
   const span=Math.max(.245,.158/view.aspect)*(mode==='branch'?2.15:1);
   view.clearViewOffset();view.fov=24;
   view.position.copy(target).addScaledVector(toward,span/(2*Math.tan(Math.PI/15)));
   view.lookAt(target);view.updateProjectionMatrix();view.updateMatrixWorld();
 };
}



