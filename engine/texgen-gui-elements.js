(function () {
  'use strict';
  // Coordinates use visible GUI pixels, independent of atlas padding or editor zoom.
  const layouts = [
    ['custom', 'Свободное меню', 'Free layout', 192, 160],
    ['trade', 'Обмен', 'Trade', 176, 138, 'trade-menu-lite'],
    ['terminal', 'Терминал', 'Terminal', 200, 144, 'bankplus-terminal'],
    ['realms', 'Выбор режима', 'Realm selection', 180, 184, 'realm-selection'],
    ['banner','Баннер профиля','Profile banner',164,29],
    ['emoji','Эмодзи','Emoji',32,32]
  ];
  const types = ['message','like','dislike','lock','illustration','panel','button','label','slots','meter','card','sprite','gamepad','flask','syringe','gem','coin','heart','star','key','arrow'];
  const elementSchema = {
    type:'object', additionalProperties:false, required:['type','anchor','x','y','w','h','color','text','rows'],
    properties: {
      type:{type:'string',enum:types},anchor:{type:'string',enum:['free','upper','lower','inventory','hotbar','left','right','center','preview']}, x:{type:'integer'}, y:{type:'integer'}, w:{type:'integer'}, h:{type:'integer'},
      color:{type:'string'}, text:{type:'string'}, rows:{type:'array',items:{type:'string'}}
    }
  };
  const directions = [
    'Design from scratch on the full surface. Compose panels, slots, buttons, illustrations and labels with elements. No pre-existing slots. Use 6-24 elements.',
    'Two framed 3x3 trading grids and offer strips are automatic. labels=[left offer,right offer]. Extra art only in the center gutter x=73..102 y=28..123.',
    'ATM with screen, two columns of buttons and a cash dispenser. labels=[left heading,right heading,left1,right1,left2,right2,left3,right3]. Keep buttons <=9 letters. Do not duplicate the automatic controls.',
    'Three landscape cards and a hotbar. labels=[world1,world2,world3,button1,button2,button3]. Use short names. To customize scenes add sprites within x=10/65/120 y=42 w=49 h=73.',
    'Transparent 164x29 banner, no automatic frame or title. Fill the width using illustration, then add sprite and label layers.',
    'Transparent 32x32 emoji. No menu or backdrop. Draw a readable custom sprite with transparent corners, outline, shaded body, eyes and highlights.'
  ];
  const instructions = `Each variant also requires title (exact requested heading, "" if none), labels (preset strings or []), elements (array in painter order). Keep user spelling and language. Never claim an object unless encoded in EVERY variant. Use one element per requested object, including liquids. Never replace objects by marks.
Element format {"type":"flask","anchor":"free","x":121,"y":22,"w":22,"h":28,"color":"#3BED78","text":"","rows":[]}. Allowed types: ${types.join(', ')}. x,y are top left in visible pixels; w,h are pixel sizes. In vanilla layouts place in supplied free zones or use x=-1 for left, -2 for right, -3 for center automatic placement. color is hex (liquid for flask/syringe). Use label/button/card text for readable captions (6px per letter, 9px tall), meter text for percent. slots uses 18px pitch. For social actions use message, like, dislike and lock icons. When a sketch is provided, preserve the order and coordinates. Keep decorative panels and illustrations behind the controls. For detailed backgrounds and illustrated panels use type illustration with rows of drawing commands. Draw back to front before controls, in LOCAL pixels clipped to w,h. Up to 32 rows, one command each. C is #RRGGBB, S integer seed. sky C C (top to bottom), glow cx cy radius C, stars count S C, planet cx cy radius C S, ring cx cy radius C, ridge baseline height S C, city baseline height S C windowColor, pines baseline height S C, branch x1 y1 x2 y2 woodColor blossomColor, rect x y width height C, oval cx cy rx ry C, line x1 y1 x2 y2 C. Example rows ["sky #17133A #5745AA","stars 27 3 #FFF8EE","planet 38 12 9 #FC8D56 7","ring 38 12 15 #FFD790"]. Compose unique layered artwork: atmosphere, focal object, silhouettes, foreground accents. Match reference motifs with original shapes and sprites. Avoid generic flat panels. Use card only for a simple mountain landscape. For other pictures use sprite with 8-24 equal width rows of pixel art; "." transparent, 0-9 index art.palette (supply hex colors even with no commands). Include outline, shaded body, highlights. Example heart rows [".00.00.","0110110","0211110","0111110",".01110.","..010..","...0..."]. For full-canvas art commands use rect/ellipse [x,y,w,h,colorIndex], line [x1,y1,x2,y2,colorIndex], polygon [colorIndex,x1,y1,x2,y2,x3,y3,...], grid [x,y]+rows. Use [] for unused arrays. Check pixel bounds, separate adjacent objects, never cover captions.`;
  const cap = (v,lo,hi) => Math.max(lo,Math.min(hi,Math.round(Number(v)||0)));
  const rgb = (s,d) => /^#[0-9a-f]{6}$/i.test(s) ? s.slice(1).match(/../g).map(x=>parseInt(x,16)) : d;
  const shade = (a,v) => a.map(c=>cap(c+v,0,255));
  const mix = (a,b,f) => a.map((c,i)=>Math.round(c+(b[i]-c)*f));
  const white=[250,253,255], black=[9,12,23];

  // Five columns per glyph, seven row masks. No canvas font smoothing at 1x.
  const glyphs = {
    A:'ehhhvhh',B:'uhhuhhu',C:'fgggggf',D:'uhhhhhu',E:'vgguggv',F:'vgguggg',
    G:'fggnhhf',H:'hhhvhhh',I:'e44444e',J:'72222ic',K:'hikokih',L:'ggggggv',
    M:'hrllhhh',N:'hppljjh',O:'ehhhhhe',P:'uhhuggg',Q:'ehhhlif',R:'uhhukih',S:'fgge11u',
    T:'v444444',U:'hhhhhhe',V:'hhhhha4',W:'hhhlllh',X:'hha4ahh',Y:'hha4444',Z:'v1248gv',
    '0':'ehjlphe','1':'4c4444e','2':'eh1248v','3':'u11e11u','4':'26aiv22','5':'vggu11u','6':'egguhhe','7':'v124888','8':'ehhehhe','9':'ehhf11e',
    Б:'vgguhhu',Г:'vgggggg',Д:'eaaaavh',Ё:'a0vgugv',Ж:'lllelll',З:'u11e11u',И:'hhjlpph',Й:'a4hjlph',
    Л:'f99999h',П:'vhhhhhh',У:'hhhf11e',Ф:'4ellle4',Ц:'iiiiiv1',Ч:'hhhf111',Ш:'llllllv',Щ:'lllllv1',Ъ:'o88e99e',Ы:'hhhtplt',Ь:'ggguhhu',Э:'u11f11u',Ю:'illtlli',Я:'fhhf59h',
    '+':'004v400','-':'000v000','/':'11248gg','!':'4444404','?':'eh12404',':':'0400040','.':'0000004',',':'0000048','%':'op248j3','$':'4fge1u4','_':'000000v',' ':'0000000'
  };
  [...'АВЕКМНОРСТХІ'].forEach((ch,i)=>glyphs[ch]=glyphs['ABEKMHOPCTXI'[i]]);
  const thumb=['.....00.....','....0510....','....0540....','...05440....','00054440000.','050544555550','040544444440','040544444460','04054444440.','04054444460.','0606444460..','000000000...'];
  const icons = {
    like:thumb,dislike:[...thumb].reverse(),
    message:['.00000000000.','0555555555550','0544444444440','0541111111440','0544444444440','0541111444440','0544444444440','0666666444460','.00004440000.','....0440.....','....040......','....00.......'],
    lock:['....0000....','...011110...','..01000020..','..020..020..','..030..030..','.0000000000.','055555555550','054440044460','054440044460','054444044460','054440044460','066666666660','.0000000000.'],
    flask:['...000000...','...011110...','...023320...','....0230....','....0230....','....0230....','...023320...','...025550...','..02544550..','.0254455440.','025415544440','024454444460','034444444660','036666666660','.0000000000.'],
    syringe:['..........00...','.........0210..','.......0..0210.','......020.02010','.....0212020.00','....02132220...','...02544320....','..025444320....','.025446320.....','.04446320......','..046320.......','..02200........','.020...........','02.............','1..............'],
    gem:['..000000..','.01555540.','0151555440','0555444440','.05444460.','..044460..','...0460...','....00....'],
    coin:['..00000..','.0555540.','051444460','054555460','054545460','054555460','044444660','.0466660.','..00000..'],
    heart:['.000.000.','051505550','015554440','054444460','.0444460.','..04460..','...060...','....0....'],
    star:['....5....','...555...','...515...','555155544','.5555444.','..54444..','..54444..','.544.446.','.46...46.'],
    key:['.....0000','....05150','....05050','...055550','..050000.','.050.....','0540.....','04440....','00.00....'],
    arrow:['..50...','..550..','555554.','5444444','444446.','..446..','..46...']
  };
  // Local pixel coordinates keep artwork inside its assigned panel, even on vanilla sheets.
  function illustration(image,p,x,y,w,h,rows) {
    if(!Array.isArray(rows)||!rows.length||rows.length>32)throw Error('illustration rows');
    const dot=(i,j,c)=>{if(i>=0&&j>=0&&i<w&&j<h)p.dot(x+i,y+j,c);};
    const noise=(i,j,s)=>{
      let n=Math.imul(i+173,374761393)^Math.imul(j+71,668265263)^Math.imul(s,1274126177);
      n=Math.imul(n^(n>>>13),1274126177);
      return ((n^(n>>>16))>>>0)/4294967296;
    };
    const stroke=(a,b,c,d,col)=>{
      const steps=Math.max(1,Math.abs(a-c),Math.abs(b-d));
      for(let k=0;k<=steps;k++)dot(Math.round(a+(c-a)*k/steps),Math.round(b+(d-b)*k/steps),col);
    };
    const formats={sky:'cc',stars:'nnc',glow:'nnnc',planet:'nnncn',ring:'nnnc',city:'nnncc',
      ridge:'nnnc',pines:'nnnc',branch:'nnnncc',line:'nnnnc',oval:'nnnnc',rect:'nnnnc'};
    for(const row of rows){
      const [op,...tokens]=String(row).trim().split(/\s+/);
      const format=Object.hasOwn(formats,op)&&formats[op];
      if(!format||tokens.length!==format.length)throw Error('Invalid illustration: '+op);
      const [a,b,c,d,e,f]=tokens.map((t,i)=>{
        const value=format[i]==='c'?rgb(t,null):Number(t);
        if(value===null||format[i]==='n'&&(!Number.isInteger(value)||Math.abs(value)>512))
          throw Error('Invalid illustration parameter: '+op);
        return value;
      });
      if(op==='line'){stroke(a,b,c,d,e);continue;}
      if(op==='sky'){
        for(let j=0;j<h;j++)stroke(0,j,w-1,j,mix(a,b,Math.round(j*15/(h-1))/15));
      }else if(op==='stars'){
        for(let k=0;k<a;k++){
          const i=Math.floor(noise(k,1,b)*w),j=Math.floor(noise(k,2,b)*h);
          dot(i,j,c);
          if(k%11===0)for(const t of [-1,1]){dot(i+t,j,shade(c,-56));dot(i,j+t,shade(c,-56));}
        }
      }else if(op==='branch'){
        stroke(a,b,c,d,e);stroke(a,b+1,c,d+1,e);
        for(let k=0;k<14;k++){
          const u=k/14,i=Math.round(a+u*(c-a)),j=Math.round(b+u*(d-b));
          const tx=i+Math.floor(noise(k,1,a)*12)-6,ty=j+Math.floor(noise(k,2,b)*16)-8;
          stroke(i,j,tx,ty,e);
          for(let l=0;l<24;l++){
            const px=tx+Math.floor(noise(k,l,a)*10)-5,py=ty+Math.floor(noise(k,l,b)*6)-3;
            const col=shade(f,py<ty?32:py>ty?-56:-14);
            dot(px,py,col);dot(px+1,py,col);dot(px,py+1,shade(col,-24));
          }
        }
      }else if(['city','ridge','pines'].includes(op)){
        for(let i=0;i<w;){
          const size=Math.max(1,Math.min(h,Math.round(b*(.25+.75*noise(i,0,c)))));
          if(op==='ridge'){
            const j=Math.round(a-b*(.5+.25*Math.sin(i*.08+c)+.13*Math.sin(i*.21+c)+.08*noise(i>>1,1,c)));
            stroke(i,j,i,h,d);dot(i,j,shade(d,20));i++;
          }else if(op==='city'){
            const width=3+Math.floor(noise(i,1,c)*9);
            for(let u=0;u<width;u++){
              stroke(i+u,a-size,i+u,a,u===0?shade(d,30):d);
              for(let j=a-size+2;j<a;j+=3)if(u%3===1&&noise(i+u,j,c)>.48)dot(i+u,j,e);
            }
            if(size>8)stroke(i+2,a-size,i+2,a-size-3,d);
            i+=width;
          }else{
            for(let j=0;j<size;j++){
              const r=Math.floor((j+(j%4)-1)*.23);
              stroke(i-r,a-size+j,i+r,a-size+j,j%4?d:shade(d,9));
            }
            i+=Math.max(2,Math.floor(size/4));
          }
        }
      }else{
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
          const u=i-a,v=j-b,r=Math.hypot(u,v)/Math.max(1,c);
          if(op==='rect'){if(u>=0&&v>=0&&u<c&&v<d)dot(i,j,e);}
          if(op==='oval'){if((u/Math.max(1,c))**2+(v/Math.max(1,d))**2<=1)dot(i,j,e);}
          if(op==='glow'&&r<1){
            const idx=((y+j)*image.width+x+i)*4;
            const bg=Array.from(image.data.subarray(idx,idx+3));
            dot(i,j,mix(bg,d,Math.round((1-r)**2*12)/12));
          }
          if(op==='planet'&&r<=1){
            const band=Math.floor((v+.13*u+Math.sin(u*.32+e)*.8)/2);
            const tone=r>.89?34:Math.round((-.55*u-.8*v)/Math.max(1,c)*4)*13;
            dot(i,j,shade(d,tone+Math.floor(noise(band,0,e)*4)*7-15));
          }
          if(op==='ring'&&Math.abs(Math.hypot(u,(v+u*.28)*4)-c)<1.9&&(v+u*.28>0||Math.abs(u)>c*.7))
            dot(i,j,shade(d,v+u*.28>0?30:-23));
        }
      }
    }
  }

  function painter(image, colors) {
    const {width:W,height:H,data}=image;
    const {outline:ink,highlight:hi,accent,frame,panel,slots}=colors;
    function dot(x,y,c) {
      if(x<0||y<0||x>=W||y>=H||!c)return;
      const i=(y*W+x)*4;
      data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=255;
    }
    function rect(x,y,w,h,c) {
      for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)dot(i,j,c);
    }
    function box(x,y,w,h,c,inset=false) {
      const light=mix(c,hi,.48),dark=mix(c,ink,.55);
      rect(x+1,y,w-2,h,ink);rect(x,y+1,w,h-2,ink);
      rect(x+1,y+1,w-2,h-2,inset?light:dark);
      rect(x+1,y+1,w-3,h-3,inset?dark:light);
      rect(x+2,y+2,w-4,h-4,c);
    }
    function text(x,y,w,h,str,c,limit=2,shadow=ink) {
      if(w<5||h<7||!str)return;
      const letters=Array.from(String(str).trim().toUpperCase()).slice(0,Math.floor((w+1)/6));
      const s=cap(Math.min(w/(letters.length*6-1),(h-1)/7),1,limit);
      const left=x+Math.floor((w-(letters.length*6-1)*s)/2),top=y+Math.floor((h-7*s)/2);
      for(const dy of [1,0])letters.forEach((ch,i)=>{
        const rows=glyphs[ch]||glyphs['?'];
        for(let j=0;j<7;j++)for(let k=0;k<5;k++)if(parseInt(rows[j],32)&(16>>k))
          rect(left+(i*6+k)*s,top+j*s+dy,s,s,dy?shadow:j<2&&c!==black?mix(c,white,.16):c);
      });
    }
    function sprite(x,y,w,h,rows,palette) {
      if(!Array.isArray(rows)||!rows.length)return;
      rows=rows.slice(0,64).map(r=>String(r).slice(0,64));
      const rw=Math.max(...rows.map(r=>r.length)),rh=rows.length;
      if(!rw)return;
      const scale=Math.min(w/rw,h/rh),sw=Math.round(rw*scale),sh=Math.round(rh*scale);
      for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){
        const key=rows[Math.floor(j*rh/sh)][Math.floor(i*rw/sw)];
        if(key && /[0-9]/.test(key))dot(x+((w-sw)>>1)+i,y+((h-sh)>>1)+j,palette[+key]);
      }
    }
    function icon(type,x,y,w,h,c) {
      sprite(x,y,w,h,icons[type],[black,white,[178,224,242],[81,114,153],c,mix(c,white,.45),mix(c,black,.46)]);
    }
    function grid(x,y,w,h,fill=slots) {
      for(let j=0;j+18<=h;j+=18)for(let i=0;i+18<=w;i+=18)box(x+i,y+j,18,18,fill,true);
    }
    function scene(x,y,w,h,c,seed) {
      box(x,y,w,h,c,true);
      const top=mix(c,white,.44),night=mix(c,black,.65);
      for(let j=2;j<h-2;j++)for(let i=2;i<w-2;i++){
        const u=i/w,v=j/h;
        let col=mix(top,c,Math.floor(v*10)/10);
        if((u-.68)**2+((v-.35)*h/w)**2<.022)col=mix(top,white,.64);
        for(let k=0;k<3;k++){
          const ridge=.48+k*.16+.12*Math.sin(6*u+seed*3+k)+.035*Math.sin(u*19+seed);
          if(v>ridge)col=mix(c,night,k*.4+.14);
        }
        if(v>.72&&Math.abs(u-.48-.14*Math.sin(v*16+seed))<(v-.7)*.34)col=mix(top,c,.35);
        if(seed%3===0){
          // Evergreens in two planes, with a clearing over the river.
          for(const [cx,base,height] of [[.28,.72,.24],[.76,.78,.28],[.15,.88,.42],[.88,.96,.46]]){
            const dy=(v-base+height)/height, dx=u-cx;
            if(dy>0&&dy<1&&Math.abs(dx)<(.05+dy*.2+(dy*3%1)*.15)*height)
              col=dx<0?mix(night,c,.28):night;
          }
        }else if(seed%3===1){
          const tower=Math.abs(u-.32);
          if((tower<.11&&v>.39&&v<.68)||(tower<.18&&v>.55&&v<.7)){
            col=tower<.11&&u>.32?night:mix(night,c,.3);
            if((i%5===1||i%5===2)&&j%9<3)col=[255,197,98];
          }
          if(v<.4&&v>.24&&tower<(v-.24)*.87)col=night;
        }else{
          const cloud=(u+.25*v)%1;
          if(v>.25&&v<.53&&((j%13===0&&cloud<.36)||(j%13===1&&cloud<.22)))col=mix(top,white,.6);
          if(v>.4&&v<.74&&Math.abs(u-.3)<.055)col=mix(c,white,.54);
        }
        dot(x+i,y+j,col);
      }
    }
    // Offset bevels and step-cut corners keep the silhouette sharp on the native pixel grid.
    function bevel(x,y,w,h,body,trim,cut) {
      for(let j=0;j<h;j++){
        const side=Math.max(0,cut-Math.min(j,h-1-j));
        for(let i=side;i<w-side;i++){
          const dist=Math.min(i-side,w-1-side-i,j,h-1-j);
          const light=j<h/2;
          const stripe=(i+j)%53;
          let color=shade(body,(light?6:-5)+(stripe<9?7:stripe<13?3:0));
          if(dist===0)color=ink;
          if(dist===1)color=light?trim:mix(body,black,.57);
          if(dist===2)color=light?mix(body,trim,.46):mix(body,black,.25);
          if(j===h-4)color=mix(body,black,.18);
          dot(x+i,y+j,color);
        }
      }
    }
    function plaque(str,style,oy){
      const steel=style==='metal',body=steel?[65,73,87]:frame;
      const trim=steel?[192,209,221]:hi;
      const scale=String(str).length*12+26<=W?2:1;
      const width=Math.min(W-8,Math.max(82, String(str).length*6*scale+26));
      const x=(W-width)>>1;
      for(const i of [x+8,x+width-18])box(i,15,10,oy-9,mix(body,black,.32));
      for(const sign of [-1,1]){
        const edge=sign<0?x:x+width-1;
        const span=Math.min(x-2,24);
        for(let j=0;j<3;j++){
          const length=span-4*j;
          if(length<3)break;
          const start=sign<0?edge-length:edge;
          rect(start,oy+6+j*3,length,2,ink);
          rect(start,oy+6+j*3,length,1,j===0?accent:mix(trim,body,.3));
        }
      }
      bevel(x,0,width,25,body,trim,4);
      for(const i of [x+6,x+width-9]){
        rect(i,11,3,3,ink);rect(i,11,2,2,trim);dot(i+1,12,body);
      }
      rect(x+12,3,width-24,1,mix(body,trim,.25));
      rect(x+12,20,width-24,1,mix(body,ink,.38));
      text(x+11,1,width-22,22,str,steel?white:hi,scale);
    }
    function button(x,y,w,h,c,label) {
      if(h>=14&&w>=16)bevel(x,y,w,h,c,mix(c,white,.66),3);
      else box(x,y,w,h,c);
      const bright=c[0]*.299+c[1]*.587+c[2]*.114>152;
      text(x+3,y,w-6,h,label,bright?black:white,h>=21?2:1,bright?mix(c,white,.55):ink);
    }
    function gamepad(x,y,w,h,c){
      const rows=[
        '....00000..........00000....',
        '...0111110000000000111110...',
        '..033333333333333333333330..',
        '..033333333331133333333330..',
        '.03331113333322333338833330.',
        '.03312221333333333993377330.',
        '.03312221333133133336633330.',
        '0333311133333333333333333330',
        '0333333323333333111333333330',
        '0333333222333331222133333330',
        '0333333323333331222133333330',
        '0333333333333333111333333330',
        '0333333334444444444333333330',
        '0433333440000000000443333340',
        '043333440..........044333340',
        '04433440............04433440',
        '.044440..............044440.',
        '..0000................0000..'
      ];
      sprite(x,y,w,h,rows,[ink,[20,24,33],[60,68,83],c,mix(c,[59,84,119],.4),hi,
        [54,191,101],[230,60,78],[255,190,17],[19,121,232]]);
    }
    return {dot,rect,box,text,icon,grid,sprite,scene,button,plaque,gamepad};
  }

  function preset(image,t,v,p,c,light) {
    if(t.id==='banner'||t.id==='emoji')return;
    const {width:w,height:h}=image;
    const {frame,panel,accent,highlight:hi,outline:ink}=c;
    const {box,rect,dot,text,button,grid,icon,scene}=p;
    const labels=Array.isArray(v.labels)?v.labels:[];
    const label=(i,def)=>labels[i]??def;
    const title=v.title || '';
    const metal=t.id==='terminal';
    box(0,0,w,h,frame);
    box(3,3,w-6,h-6,panel,true);
    for(let y=5;y<h-5;y++)for(let x=5;x<w-5;x++)
      dot(x,y,shade(panel,light(v.material||'smooth',x,y,6)));
    for(const x of [2,w-5])for(const y of [2,h-5]){
      rect(x,y,3,3,ink);dot(x+1,y+1,hi);
    }
    if(t.id==='trade'){
      box(5,6,w-10,15,frame);
      for(let i=0;i<2;i++){
        const x=10+i*92, color=rgb(v.art?.palette?.[i],i?[172,63,69]:[89,155,67]);
        box(x,28,64,96,frame);
        button(x+3,31,58,18,color,label(i,i?'SELL':'BUY'));
        grid(x+5,55,54,54);
        rect(x+5,114,54,3,ink);rect(x+5,114,54,1,color);
        for(let j=0;j<3;j++)box(x+4+j*19,121,18,11,frame);
      }
      icon('arrow',80,67,16,16,accent);
      icon('gem',81,47,14,14,hi);
      box(24,2,128,22,frame);
    }else if(metal){
      const lcd=mix(accent,black,.76);
      box(6,19,188,100,frame,true);
      box(25,21,150,96,ink);
      for(let j=0;j<90;j++)for(let i=0;i<144;i++){
        const sheen=(i+j*.65)%104;
        dot(i+28,j+24,shade(lcd,(j%3===0?-8:1)+(sheen<21?10:0)));
      }
      const defaults=['WITHDRAW','DEPOSIT','FIXED','FIXED','ALL','ALL','CUSTOM','CUSTOM'];
      for(let i=0;i<2;i++) {
        const x=33+i*73;
        text(x,30,61,11,label(i,defaults[i]),hi,1);
        for(let j=0;j<3;j++){
          const k=2+j*2+i,y=45+j*21;
          box(x,y,61,17,accent);
          rect(x+2,y+2,57,13,lcd);
          text(x+2,y,57,17,label(k,defaults[k]),white,1);
          const sx=i?176:9;
          box(sx,y,15,17,frame);
          for(let d=-4;d<=4;d++)rect(sx+7+(i?1:-1)*Math.floor(Math.abs(d)/2),y+8+d,2,1,hi);
        }
        for(let j=0;j<3;j++)rect(10+i*160,7+j*3,20,1,ink);
      }
      rect(36,26,128,1,accent);rect(36,111,128,1,accent);
      box(121,123,65,10,frame,true);rect(125,126,57,3,ink);
      rect(130,128,47,13,[43,135,88]);rect(132,131,43,8,[106,211,137]);
      icon('coin',149,130,9,10,[44,161,96]);
      box(16,125,10,10,accent);box(31,125,10,10,[240,73,71]);
      text(70,123,44,13,'$',hi,1);
    }else if(t.id==='realms'){
      const ramps=[accent,[94,194,100],[208,92,57]];
      for(let i=0;i<3;i++){
        const x=8+i*55, col=rgb(v.art?.palette?.[i],ramps[i]);
        scene(x,24,53,94,col,i+2);
        box(x+2,27,49,14,mix(col,ink,.5));
        text(x+2,27,49,14,label(i,['SKY','FOREST','NETHER'][i]),white,1);
        button(x,122,53,23,mix(col,ink,.33),label(i+3,''));
        if(!label(i+3,''))icon(['gem','heart','star'][i],x+18,125,17,17,col);
      }
      grid(9,156,162,18);
    }
    if(title){
      if(t.id==='custom')box(9,5,w-18,19,frame);
      text(t.id==='trade'?28:10,t.id==='custom'?5:3,t.id==='trade'?120:w-20,metal?15:19,title,hi,metal?1:2);
    }
  }

  // Pack whole elements in empty rectangles. Never cut a sprite against a vanilla slot.
  function placement(info,ox,oy,removed) {
    const {w,h,kindGrid,nearSlot,edgeDist}=info;
    const used=new Uint8Array(w*h);
    for(let i=0;i<w*h;i++)used[i]=+(kindGrid[i]!==4||nearSlot[i]||edgeDist[i]<4);
    // An erased cell owns its full 18x18 footprint even beside a protected cell.
    for(const {x,y,size,w:rw=size,h:rh=size} of removed)for(let j=y;j<y+rh;j++)used.fill(0,j*w+x,j*w+x+rw);
    return (e,width,height)=>{
      const side=e.x===-2?1:e.x===-1?-1:0;
      const tx=e.x>=0?e.x+width/2:w*(.5+side*.31);
      const ty=e.x>=0?cap(e.y,0,h)+height/2:(e.centerY??h*.25)+(e.stackOffset||0);
      // Summed area table makes the mask check constant time for each candidate.
      const stride=w+1, sums=new Int32Array(stride*(h+1));
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const a=y*stride+x;
        sums[a+stride+1]=used[y*w+x]+sums[a+1]+sums[a+stride]-sums[a];
      }
      const lettering=['button','label'].includes(e.type);
      for(const ratio of [1,.85,.66,.5,.36]){
        const rw=Math.max(1,Math.floor(width*ratio)),rh=Math.max(1,Math.floor(height*ratio));
        if(e.type==='slots'&&ratio!==1)break;
        if(lettering&&(rw<Math.min(width,6*(e.text||'').length-1)||rh<7))break;
        if(!lettering&&Math.min(rw,rh)<6)break;
        let best=null,score=Infinity;
        for(let y=0;y<=h-rh;y++)for(let x=0;x<=w-rw;x++){
          const a=y*stride+x,b=a+rh*stride;
          if(sums[b+rw]-sums[b]-sums[a+rw]+sums[a])continue;
          if(side && (x+rw/2-w/2)*side<0)continue;
          const d=(x+rw/2-tx)**2+(y+rh/2-ty)**2;
          if(d<score){score=d;best=[x,y];}
        }
        if(best){
          const [x,y]=best;
          for(let j=y-1;j<=y+rh;j++)used.fill(1,j*w+x-1,j*w+x+rw+1);
          return [x+ox,y+oy,rw,rh];
        }
      }
      return null;
    };
  }
  // Match a horizontal sketch row before the free-space packer can rearrange it.
  function followSketch(variant,guide,source,prompt) {
    const {w,h,groups}=source;
    const marks=guide.regions.filter(r=>!r.panel);
    const panels=guide.regions.filter(r=>r.panel);
    if(/только (?:цвет|стил)|перестав|поменяй местами|style only|rearrange|swap positions/i.test(prompt))return variant;
    if(!marks.length || guide.regions.some(r=>r.x<0||r.y<0||r.x+r.w>w||r.y+r.h>h))return variant;
    const centerY=marks.map(r=>r.y+r.h/2);
    const row=Math.max(...centerY)-Math.min(...centerY)<=10;
    const align=row && /ровн|по секци|по слот|по ячей|align|snap|grid/i.test(prompt);
    const baseline=Math.round(centerY.reduce((a,b)=>a+b,0)/marks.length);
    const columns=[...new Set(groups.all.map(c=>c.x+c.size/2))].sort((a,b)=>a-b);
    const xs=marks.map(m=>m.x+m.w/2);
    if(align && columns.length>=marks.length && marks.length>1) {
      // Minimise the total displacement for a run of consecutive slot columns.
      let best=Infinity, start=0;
      for(let j=0;j<=columns.length-xs.length;j++){
        const cost=xs.reduce((sum,x,i)=>sum+(x-columns[j+i])**2,0);
        if(cost<best){best=cost;start=j;}
      }
      if(best<=xs.length*12**2)xs.splice(0,xs.length,...columns.slice(start,start+xs.length));
    }
    const actions=[
      ['message',/сообщени|написать|message|chat/i,'#419BFA'],
      ['like',/(?:^|[^а-яё])лайк|репутац|\blike\b|thumbs? up/i,'#59D990'],
      ['dislike',/дизлайк|дислайк|dislike|thumbs? down/i,'#FB626F'],
      ['lock',/замо[кч]|заблокир|\block\b|\bblock user/i,'#A9BEDB']
    ].map(([type,re,color])=>({type,color,index:prompt.search(re)})).filter(a=>a.index>=0).sort((a,b)=>a.index-b.index);
    const elements=variant.elements||[];
    const icons=elements.filter(e=>!['illustration','panel','label','slots','meter','card','button'].includes(e.type));
    const semantic=actions.length===marks.length && actions.length>=2;
    if(!semantic && icons.length!==marks.length)return variant;
    const placed=[],used=new Set();
    const distance=(a,b)=>{
      const x=rgb(a,black),y=rgb(b,black);
      return x.reduce((s,n,i)=>s+(n-y[i])**2,0);
    };
    for(const [i,m] of marks.entries()){
      const candidates=(semantic?actions:icons).filter(e=>!used.has(e));
      const [r,g,b]=rgb(m.color,black);
      const role=semantic && Math.max(r,g,b)-Math.min(r,g,b)<30 ? candidates.find(e=>e.type==='lock'):null;
      const score=e=>distance(e.color,m.color)+(semantic?0:((e.x+e.w/2-xs[i])**2+(e.y+e.h/2-centerY[i])**2)*.1);
      const best=role||candidates.sort((a,b)=>score(a)-score(b))[0];
      used.add(best);
      const width=align?16:cap(m.w,10,26),height=align?16:cap(m.h,10,26);
      placed.push({...best,anchor:'free',w:width,h:height,
        x:Math.round(xs[i]-width/2),y:Math.round((align?baseline:centerY[i])-height/2)});
    }
    const clear=new Set(guide.clear.map(String));
    for(const m of placed)for(const c of groups.all){
      if(m.x<c.x+c.size && m.x+m.w>c.x && m.y<c.y+c.size && m.y+m.h>c.y)clear.add(String(c.id));
    }
    const fixed=panels.map(p=>({...p,type:'panel',anchor:'free',color:variant.slots}));
    const subtle=/еле замет|ненавязчив|слаб.{0,8}узор|subtle|faint/i.test(prompt);
    const extras=elements.filter(e=>!icons.includes(e)&&!(panels.length&&e.type==='panel')&&
      !(subtle && ['illustration','card','slots'].includes(e.type)));
    const result={...variant,elements:[...placed,...fixed,...extras],clearSlots:[...clear]};
    if(subtle){
      result.sketchPatternBottom=Math.min(...groups.all.filter(c=>c.y>=Math.max(...centerY)&&!clear.has(String(c.id))).map(c=>c.y),h);
      result.art={...variant.art,commands:[]};
      result.marks=[];
      result.decoration='plain';
      result.material='smooth';
    }
    return result;
  }

  function requested(prompt) {
    const objects=[];
    const re=/колб[а-яё]*|пробирк[а-яё]*|flask|шприц[а-яё]*|syringe/giu;
    const matches=[...prompt.matchAll(re)];
    for(const [i,m] of matches.entries()){
      const before=prompt.slice(matches[i-1]?.index??0,m.index);
      if(/(?:без|убери|удали|не добавляй|remove|without|no)\s+(?:\S+\s+)?$/i.test(before))continue;
      const after=prompt.slice(m.index,matches[i+1]?.index).split(/[,;.]/)[0];
      const side=[...before.matchAll(/слева|справа|left|right/gi)].at(-1)?.[0]||after.match(/слева|справа|left|right/i)?.[0]||'';
      const colors=[[/зел[её]н|green/i,'#25D577'],[/красн|red/i,'#F23451'],[/голуб|cyan/i,'#28CFFF'],[/син|blue/i,'#337BFA'],[/фиолет|purple/i,'#A66AFF'],[/ж[её]лт|yellow/i,'#F7D447']];
      const color=colors.find(([test])=>test.test(after))||colors.find(([test])=>test.test(before.split(/[,;.]/).at(-1)));
      objects.push({type:/шприц|syringe/i.test(m[0])?'syringe':'flask',x:/справа|right/i.test(side)?-2:/слева|left/i.test(side)?-1:-3,color:color?.[1]});
    }
    return objects;
  }
  function paint(image,v,t,colors,info,ox,oy,prompt,plan) {
    const elements=(Array.isArray(v.elements)?v.elements:[]).filter(e=>e&&types.includes(e.type)).slice(0,48);
    const p=painter(image,colors);
    const place=t.custom?null:placement(info,ox,oy,plan.removed);
    if(place){
      for(const e of elements){
        const zone=plan.anchorBounds[e.anchor];
        if(e.anchor==='left'||e.anchor==='right'){
          e.x=e.anchor==='left'?-1:-2;
          e.centerY=plan.top?plan.top.y+plan.top.h/2:null;
        }else if(zone||e.anchor==='center'){
          const area=zone||{x:0,y:0,w:info.w,h:info.h};
          if(e.type==='button'){
            e.w=Math.min(info.w-12,Math.max(e.w||0,(e.text||'').length*6+10,Math.min(area.w,54)));
            e.h=Math.max(e.h||0,20);
          }
          e.x=Math.max(0,Math.round(area.x+(area.w-e.w)/2));
          e.y=Math.max(0,Math.round(area.y+(area.h-e.h)/2));
        }
      }
      elements.sort((a,b)=>Number(!!plan.anchorBounds[b.anchor])-Number(!!plan.anchorBounds[a.anchor]));
      const needs=requested(prompt).slice(0,8).reverse();
      const enforced=[];
      for(const obj of needs){
        const i=elements.findIndex(e=>e.type===obj.type);
        const prev=i<0?{}:elements.splice(i,1)[0];
        enforced.unshift({...prev,type:obj.type,x:obj.x===-3?prev.x??-3:obj.x,color:obj.color||prev.color,
          w:cap(prev.w||24,18,28),h:cap(prev.h||28,20,32)});
      }
      elements.unshift(...enforced);
      for(const x of [-1,-2]){
        const group=elements.filter(e=>e.x===x);
        let cursor=-group.reduce((sum,e)=>sum+cap(e.h||16,5,info.h)+4,0)/2;
        for(const e of group){
          const step=cap(e.h||16,5,info.h)+4;
          elements[elements.indexOf(e)]={...e,stackOffset:cursor+step/2};
          cursor+=step;
        }
      }
      if(v.title)elements.push({type:'label',text:v.title,x:Math.max(0,Math.floor((info.w-v.title.length*6)/2)),y:5,w:v.title.length*6,h:9,color:v.highlight});
    }else if(['custom','banner','emoji'].includes(t.id)&&!elements.length&&!v.art?.commands?.length)throw Error('response');
    const palette=(Array.isArray(v.art?.palette)?v.art.palette:[]).slice(0,10).map(c=>rgb(c,colors.accent));
    const missing=[];
    for(const e of elements){
      const w=cap(e.w||16,5,image.width),h=cap(e.h||16,5,image.height);
      const bounds=place?place(e,w,h):[cap(e.x,0,image.width-w),cap(e.y,0,image.height-h),w,h];
      if(!bounds){missing.push(e.type);continue;}
      const [x,y,a,b]=bounds;
      const col=rgb(e.color,colors.accent);
      if(e.type==='slots'&&(a<18||b<18))missing.push('slots');
      if(e.text && ['label','button'].includes(e.type) && e.text.length*6-1>a-(e.type==='button'?6:0))missing.push('text');
      switch(e.type){
        case 'illustration':illustration(image,p,x,y,a,b,e.rows);break;
        case 'gamepad':p.gamepad(x,y,a,b,col);break;
        case 'panel':p.box(x,y,a,b,col);break;
        case 'button':p.button(x,y,a,b,col,e.text);break;
        case 'label':p.text(x,y,a,b,e.text,col);break;
        case 'slots':p.grid(x,y,a,b,rgb(e.color,colors.slots));break;
        case 'meter':p.box(x,y,a,b,colors.slots,true);p.rect(x+2,y+2,Math.round((a-4)*cap(parseFloat(e.text),0,100)/100),b-4,col);break;
        case 'card':p.scene(x,y,a,b,col,x);p.text(x,y,a,Math.min(b,16),e.text,white,1);break;
        case 'sprite': {
          const ramp=palette.length?palette:[colors.outline,white,col,colors.highlight];
          if(!Array.isArray(e.rows)||!e.rows.some(s=>Array.from(String(s)).some(ch=>/[0-9]/.test(ch)&&ramp[+ch])))missing.push('sprite');
          else p.sprite(x,y,a,b,e.rows,ramp);
          break;
        }
        default:p.icon(e.type,x,y,a,b,col);
      }
    }
    return missing;
  }
  function templates(render){
    return layouts.map(([id,ru,en,width,height,ref],index)=>{
      let src;
      return {id,ru,en,width,height,viewWidth:width,viewHeight:height,category:'custom',custom:true,ref,
        file:id+'.png',directions:directions[index],
        get src(){
          if(!src){
            const trade=id==='trade';
            const image=render({name:id,title:['MENU','TRADE','ATM','REALMS'][index],panel:trade?'#915438':'#213046',
              frame:trade?'#87452F':'#516883',outline:'#101423',slots:trade?'#5B3022':'#192433',highlight:trade?'#FFDA97':'#CAF0FF',
              accent:trade?'#FFAF38':'#33BAFC',material:trade?'planks_v':'smooth',
              elements:id==='banner'?[{type:'illustration',x:0,y:0,w:164,h:29,rows:['sky #261653 #DE627E','stars 40 1 #FFEFCF','planet 106 14 12 #FFAB60 2','city 29 18 2 #251739 #AAFEFF']}]:
                id==='emoji'?[{type:'heart',x:2,y:2,w:28,h:28,color:'#ED4275'}]:id==='custom'?[{type:'card',x:10,y:30,w:80,h:92},{type:'slots',x:102,y:30,w:72,h:90},{type:'button',x:10,y:129,w:172,h:21,text:'OK',color:'#376C99'}]:[]},null,this);
            const canvas=document.createElement('canvas');
            canvas.width=width;canvas.height=height;
            canvas.getContext('2d').putImageData(image,0,0);
            src=canvas.toDataURL();
          }
          return src;
        }};
    });
  }
  window.BurnStudioGuiElements={elementSchema,instructions,templates,paint,preset,painter,followSketch};
})();
