/* A complete, editable starting plan. All dimensions use the same pixel grid as the editor. */
(() => {
  'use strict';
  function suv() {
    const lines = [
      'mat body #22262C metal', 'mat trim #101319 plain', 'mat steel #828C97 metal',
      'mat rubber #191A1E cloth', 'mat seat #65574D cloth', 'mat window #446079 glass',
      'mat lamp #DBF2FF glow', 'mat red #BC3028 glow', 'mat amber #F49C23 glow',
      'group chassis - 0 0 0', 'group cabin chassis 0 11 -10', 'group interior cabin 0 11 -10'
    ];
    const box = (id, mat, x,y,z,w,h,d, group = 'chassis') =>
      lines.push(['box',id,group,mat,x,y,z,w,h,d].join(' '));
    box('floor','trim',0,9,0,26,4,80);
    box('hood','body',0,20,28,34,6,24);
    box('engine','body',0,14,28,26,6,24);
    box('nose','body',0,14,38,34,6,4);
    box('bonnet','body',0,23.5,28,28,1,22);
    box('tailgate','body',0,17,-39,34,12,2);
    box('roof','body',0,37,-12,34,2,56,'cabin');
    box('windshield','window',0,29.5,15,30,13,1,'cabin');
    box('rearGlass','window',0,29.5,-39,30,13,1,'cabin');
    box('dash','trim',0,20,13,30,5,6,'interior');
    box('console','trim',0,14,3,4,6,14,'interior');
    box('steering','rubber',-8,21,8,7,5,2,'interior');
    box('screen','steel',0,21,9.5,6,4,1,'interior');
    lines.push('paint screen north 1 1 14 14 #26405A','paint steering north 5 5 6 6 #91969A');
    box('frontBumper','body',0,10,41,36,5,4);
    box('rearBumper','trim',0,10,-41,36,5,4);
    box('grille','trim',0,18,40.5,20,10,1);
    for (const y of [15,18,21]) box('bar'+y,'steel',0,y,41.5,20,1,1);
    box('badge','steel',0,18,42.5,4,4,1);
    box('plate','steel',0,10,43.5,10,3,1);
    box('spare','rubber',0,21,-43,16,16,6);
    box('cover','body',0,21,-46.5,14,14,1);
    for (const s of [-1,1]) {
      const side = s < 0 ? 'L' : 'R';
      box('light'+side,'lamp',13*s,18,41,5,5,2);
      box('signal'+side,'amber',15*s,24,36,3,2,5);
      box('tail'+side,'red',13*s,14,-41,6,3,2);
      box('mirror'+side,'body',19*s,26,13,4,4,3);
      lines.push('paint mirror'+side+' north 2 2 12 12 #95ACBB');
      box('step'+side,'steel',15.5*s,8,0,5,1,33);
      box('wall'+side,'body',16*s,20,-11,2,6,54,'cabin');
      box('sill'+side,'body',14*s,11,0,2,2,34);
      box('doors'+side,'body',16*s,14,0,2,6,34,'cabin');
      box('quarter'+side,'body',16*s,14,-36.5,2,6,3,'cabin');
      box('belt'+side,'trim',17.5*s,19,-1,1,2,78);
      for (const [i,z] of [15,-5,-25,-39].entries())
        box('pillar'+side+i,'body',16*s,29.5,z,2,13,2,'cabin');
      for (const [i,z] of [5,-15,-32].entries())
        box('glass'+side+i,'window',16*s,29.5,z,1,13,i===2?12:18,'cabin');
      for (const [i,z] of [0,-20].entries()) {
        const id = side+i;
        box('seam'+id,'trim',17.25*s,15,i ? -16 : -5,0.5,6,0.5);
        box('handle'+id,'steel',17.5*s,21,z,1,1,4);
        box('cushion'+id,'seat',8*s,13,z,12,4,12,'interior');
        box('backrest'+id,'seat',8*s,19,z-7,11,12,3,'interior');
        box('headrest'+id,'seat',8*s,27,z-7,7,4,3,'interior');
        const axle = i ? -26 : 26;
        const wheel = 'wheel'+id;
        lines.push('group '+wheel+' chassis '+16*s+' 8 '+axle);
        box('tire'+id,'rubber',16*s,8,axle,6,10,16,wheel);
        for (const y of [2,14]) box('shoulder'+id+y,'rubber',16*s,y,axle,6,2,12,wheel);
        for (const y of [0.5,15.5]) box('tread'+id+y*2,'rubber',16*s,y,axle,6,1,8,wheel);
        box('rim'+id,'steel',19.5*s,8,axle,1,10,10,wheel);
        const face = s < 0 ? ' west ' : ' east ';
        for (const mark of ['2 2 12 12 #333942','7 1 2 14 #929BA4','1 7 14 2 #929BA4','5 5 6 6 #15191E'])
          lines.push('paint rim'+id+face+mark);
        box('arch'+id,'body',18.5*s,17,axle,3,2,20);
        for (const dz of [-9,9]) box('flare'+id+(dz<0?'a':'b'),'body',18.5*s,12,axle+dz,3,8,2);
      }
    }
    return lines;
  }
  window.BBenchSUV = suv;
})();
