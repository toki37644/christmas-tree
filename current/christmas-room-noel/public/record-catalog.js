// QQ 音乐 · 店铺圣诞纯音乐 · https://y.qq.com/n/ryqq_v2/playlist/9812650215
// Cover source: https://y.qq.com/music/photo_new/T002R500x500M000{mid}.jpg
// Keep the first local MP3 per album. File numbers stay stable.
export const records=[
  {"file": 1, "position": 8, "title": "Rockin’ Around the Christmas Tree", "artist": "Christmas Acoustica", "mid": "000Jod2l0eM3VT"},
  {"file": 2, "position": 3, "title": "Angels We Have Heard On High", "artist": "David Huntsinger", "mid": "002YKw530rkABW"},
  {"file": 3, "position": 17, "title": "White Christmas", "artist": "Huyền Trang", "mid": "003wRDGl2fmAZU"},
  {"file": 4, "position": 2, "title": "聖誕結", "artist": "Jesse T", "mid": "001AGGUB1XseQx"},
  {"file": 5, "position": 16, "title": "Mele Kalikimaka", "artist": "名渡山遼", "mid": "000aqwSe009qRY"},
  {"file": 6, "position": 10, "title": "We Wish You A Merry Christmas", "artist": "Kavin Hoo", "mid": "0033aJ1m1CGLpU"},
  {"file": 7, "position": 14, "title": "Feliz Navidad", "artist": "Kazuki, naoto", "mid": "000uTigz3rphak"},
  {"file": 9, "position": 6, "title": "Last Christmas (钢琴版)", "artist": "LokLok Piano", "mid": "000aSlCI0nieAc"},
  {"file": 10, "position": 12, "title": "Holly Jolly Christmas", "artist": "Mehdi", "mid": "000X5yWF0rjWoL"},
  {"file": 12, "position": 15, "title": "圣诞老人到镇来", "artist": "Richard Clayderman", "mid": "002eqtU52k4pOF"},
  {"file": 13, "position": 13, "title": "Deck The Halls", "artist": "Ron Korb, Donald Quan", "mid": "0008DcLs13p8xw"},
].map(song=>({...song,cover:new URL('./music/covers/'+song.mid+'.jpg',import.meta.url).href}));
