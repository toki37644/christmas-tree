export const records=[
  {file:1,title:'雪落屋檐',artist:'NOËL',audio:'./music/snow-on-eaves.wav',art:'./music/snow-on-eaves.svg'},
  {file:2,title:'窗边微光',artist:'NOËL',audio:'./music/window-glow.wav',art:'./music/window-glow.svg'},
].map(song=>({...song,cover:new URL(song.art,import.meta.url).href}));