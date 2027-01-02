(function(){
  'use strict';
  // Read slot geometry from the visible sheet (including the stitched single chest).
  // Identify full wells, not decorations that happen to use the same shade of grey.
  function detect(info,template) {
    const {w,h,kindGrid:k}=info, cells=[];
    for(let y=1;y<h-17;y++) for(let x=1;x<w-17;x++){
      const i=y*w+x;
      const crafter=template.id==='crafter' && y<80;
      const shadow=idx=>k[idx]===5 || (crafter&&info.vis.data[idx*4]===56);
      if(!shadow(i)||!shadow(i+1)||!shadow(i+w))continue;
      for(const size of [18,26]){
        if(x+size>w||y+size>h)continue;
        let hits=0;
        for(let j=1;j<size-1;j++){
          hits+=Number(shadow(i+j))+Number(shadow(i+j*w))+
            Number(k[i+j*w+size-1]===2)+Number(k[i+(size-1)*w+j]===2);
        }
        if(hits>=4*(size-2)-4){cells.push({x,y,size,id:cells.length});x+=size-1;break;}
      }
    }
    const rows=new Map();
    for(const c of cells){
      if(!rows.has(c.y))rows.set(c.y,[]);
      rows.get(c.y).push(c);
    }
    const bottom=[...rows.values()].slice(-4);
    const player=!template.id.startsWith("creative_inventory/") && bottom.length===4 && bottom.every((r,i)=>r.length===9 && r.every((c,j)=>c.x===bottom[0][0].x+18*j)
      && r[0].y===bottom[0][0].y+[0,18,36,58][i]);
    const lower=player?bottom.flat():[];
    const creative=template.id.startsWith('creative_inventory/') && bottom.at(-1)?.length===9;
    if(creative)lower.push(...bottom.at(-1));
    const upper=cells.slice(0,cells.length-lower.length);
    const extra=template.id==='inventory'?{preview:[{id:'preview',x:25,y:7,w:51,h:72}]}:{};
    return {...extra,upper,lower,inventory:lower.slice(0,-9),hotbar:lower.slice(-9),all:cells};
  }

  function bounds(cells){
    if(!cells.length)return null;
    const xs=cells.map(c=>c.x),ys=cells.map(c=>c.y);
    const x=Math.min(...xs),y=Math.min(...ys);
    return {x,y,w:Math.max(...cells.map(c=>c.x+c.size))-x,h:Math.max(...cells.map(c=>c.y+c.size))-y};
  }

  function describe(groups){
    const rows=[];
    for(const key of ['upper','inventory','hotbar']){
      const cells=groups[key], b=bounds(cells);
      if(!b)continue;
      const starts=cells.filter((c,i)=>!i||c.y!==cells[i-1].y||c.x!==cells[i-1].x+18)
        .map(c=>c.id+'@'+c.x+','+c.y+(c.size===18?'':' size '+c.size));
      rows.push(key+' slot IDs '+cells[0].id+'..'+cells.at(-1).id+' runs '+starts.join(' '));
    }
    if(groups.preview)rows.push('Player preview [25,7,51,72]. To remove or replace this black rectangle use clearSlots=["preview"] and anchor preview for its replacement. Do not draw another panel.');
    return rows.join('; ');
  }

  const instructions=`COMPOSITION CONTRACT. A vanilla layout is an editable starting point. Read the user request before styling. Output clearSlots (array of strings), titleStyle (inline, metal, plaque or none) and anchor on each element (free, upper, inventory, hotbar, lower, center, left, right). These override the template.
- By default clearSlots=[] and anchor=free. For hiding, painting out, replacing or changing slots, list the affected groups: "upper"=container grid, "lower"=player inventory AND hotbar, "inventory"=27 player slots only, "hotbar"=last row, "all"=every slot. Or use individual zero-based ID strings e.g. ["2","3"]. The renderer reconstructs the original material there. Never cover wells with a solid rectangle. To rearrange slots clear then add type slots, w/h multiples of 18. Recolor a single cell by clearing its ID then placing a slots element at its original x,y with w=18 h=18 and the new fill color.
- Center a replacement in the erased region with the matching anchor. E.g. replace dispenser wells with a red button and hide bottom: clearSlots=["upper","lower"], elements=[{"type":"button","anchor":"upper","x":0,"y":0,"w":54,"h":24,"text":"START","color":"#EF4641","rows":[]}]. Free elements use x,y in unpadded coordinates. Left/right anchors use the side of the upper grid. Respect users asking for empty areas.
- For a top sign, use title plus titleStyle metal or plaque; it is drawn above the menu automatically. No duplicate panel, marks, art, roof, or extra label for that title. Use inline for a simple caption. Keep quoted text exact. Buttons include their own text. gamepad is a built-in icon. For other subjects draw a detailed sprite. Never scatter filler strips, crosses or symbols over a minimalist design. Check ALL requested changes for each variant.`;

  const quoted='["«“„]([^"»”]{1,60})["»”]';
  const after=(s,word)=>s.match(new RegExp('(?:'+word+')[^"«“„.!?]{0,40}'+quoted,'iu'))?.[1];
  function plan(input,groups,prompt){
    let elements=(Array.isArray(input.elements)?input.elements:[]).filter(Boolean).map(e=>({...e}));
    const s=prompt.toLowerCase().replaceAll('ё','е');
    const erase=new Set((Array.isArray(input.clearSlots)?input.clearSlots:[]).map(String));
    const top=bounds(groups.upper);
    const heading=/(?:сверху|вверху|верхн\S*|at the top|top).{0,35}(?:надпис|заголов|назван|title|heading|label)|(?:надпис|заголов|title|heading).{0,40}(?:сверху|вверху|at the top)/i.test(s)
      && !/(?:без|убери|no)\s+(?:надпис|заголов|title|heading|плашк)/i.test(s);
    const hasPlate=heading || !/(нижн|снизу|bottom).{0,14}(плашк|табличк|plaque)/.test(s)&&/(плашк|табличк|вывеск|signboard|plaque)/.test(s)&&!/(без|убер\S*|no)\s+(?:\S+\s+)?(?:плаш|таблич|вывес|plaque)/.test(s);
    const plateTitle=hasPlate&&after(prompt,'плашк|таблич|вывес|plaque|signboard');
    const title=(heading && after(prompt,'надпис|заголов|назван|title|heading|label'))||plateTitle||input.title||'';
    const titleStyle=heading && !/деревян|wood/.test(s)?'metal':hasPlate?(/метал|metal|сталь/.test(s)?'metal':'plaque'):input.titleStyle;
    const plate=!!title&&['metal','plaque'].includes(titleStyle);
    if(plate)elements=elements.filter(e=>!(e.type==='label'&&e.text?.trim().toLowerCase()===title.trim().toLowerCase())&&
      !(e.type==='panel'&&e.y<15&&e.w>50&&e.h<=26));

    // The local plan also works on older / unstructured model replies.
    const clauses=s.split(/[.!?;\n]+/);
    for(const q of clauses){
      if(!/слот|ячей|инвентар|хотбар|slot|hotbar|inventory/.test(q))continue;
      if(/не\s+(убир|удал|скры|закраш)|do not (hide|remove)/.test(q))continue;
      if(!/закрас|убер|скрой|скрыть|удал|спряч|невидим|не было .*видно|hide|remove|paint over|without slots|без слотов/.test(q))continue;
      if(/только (?:один|\d+)|слот\s*№|\bslot\s*#?\d/.test(q))continue;
      if(/хотбар|hotbar/.test(q)&&!(/инвентар|inventory/.test(q)))erase.add('hotbar');
      else if(/снизу|нижн|внизу|bottom|lower/.test(q))erase.add('lower');
      else if(/верхн|сверху|3\s*[xх×на]+\s*3|upper|top slots/.test(q))erase.add('upper');
      else if(/все слоты|все ячейки|all slots|без слотов|without slots/.test(q))erase.add('all');
    }
    const centerButton=top && !/не трогай|оставь слоты|сохрани слоты|keep (?:the )?slots/.test(s) && /кнопк|button/.test(s) && /3\s*(?:на|[xх×])\s*3|вместо (?:верхних )?слотов|replace (?:the )?grid/.test(s);
    if(centerButton){
      const label=after(prompt,'кнопк|button');
      const existing=elements.find(e=>e.type==='button'&&e.text===label)||elements.find(e=>e.type==='button');
      if(label||existing){
        erase.add('upper');
        elements=elements.filter(e=>e!==existing && !(e.type==='label'&&e.text===label));
        elements.unshift({...existing,type:'button',anchor:'upper',text:label||existing.text,
          w:Math.max(56,Math.min(96,existing?.w||0)),h:Math.max(24,Math.min(32,existing?.h||0)),
          color:/желт\S*\s+кноп|yellow button/.test(s)?'#FFCA24':existing?.color||input.accent});
      }
    }
    const pad=s.match(/джо[йи]?стик|геймпад|контроллер|gamepad|joystick/);
    if(pad&&!/(без|убери|no)\s+(?:\S+\s+)?$/.test(s.slice(0,pad.index))){
      const before=s.slice(0,pad.index).split(/[,.;]/).at(-1);
      const side=/слева|left/.test(before)?'left':/справа|right/.test(before)?'right':null;
      const found=elements.find(e=>e.type==='gamepad');
      const sprite=elements.find(e=>e.type==='sprite' && (!side||(side==='left'?e.x===-1||e.x>=0&&e.x<60:e.x===-2||e.x>=110)));
      if(found||!sprite||/xbox/.test(s)){
        if(sprite&& !found)elements=elements.filter(e=>e!==sprite);
        const e=found||{type:'gamepad',color:'#F6F8FF'};
        e.w=Math.min(48,Math.max(36,e.w||42));e.h=Math.max(28,Math.round(e.w*.75));
        e.anchor=side||e.anchor||'left';
        if(/бел|white/.test(before))e.color='#F6F8FF';
        if(!found)elements.push(e);
      }
    }
    if(/(?:не трогай|сохрани|оставь) (?:все )?слоты|keep (?:all )?slots/.test(s))erase.clear();
    const darkInventory=groups.lower.length===36 &&
      /(?:нижн|снизу|инвентар|слоты игрока|bottom|lower|inventory).{0,55}(?:черн|black)|(?:черн|black).{0,55}(?:нижн|снизу|инвентар|слоты игрока|bottom|lower|inventory)/.test(s)
      && !/(?:убер|скрой|удал|без |hide|remove|without ).{0,35}(?:слот|инвентар|slots|inventory)/.test(s);
    if(darkInventory) for(const key of ['lower','inventory','hotbar','all']) erase.delete(key);
    const removed=new Set();
    if(groups.preview && (erase.has('preview') || elements.some(e=>e.anchor==='preview') ||
        /(?:убер|замен|закрас|скро|удал|без |remove|replace|hide).{0,55}(?:черн.{0,12}(?:квадрат|окн|прямоугольник)|превью|окно игрока|black (?:box|square)|player preview)/.test(s))){
      const region=groups.preview[0];
      removed.add(region);
      elements=elements.filter(e=>!(e.type==='panel' && e.x<region.x+region.w && e.y<region.y+region.h &&
        e.x+e.w>region.x && e.y+e.h>region.y));
      const replacement=elements.find(e=>e.type==='gamepad'||e.anchor==='preview');
      if(replacement)replacement.anchor='preview';
    }
    for(const key of erase){
      const cells=Object.hasOwn(groups,key)?groups[key]:/^\d+$/.test(key)?[groups.all[+key]]:[];
      for(const cell of cells)if(cell)removed.add(cell);
    }
    // Suppress a duplicate slot grid if the instruction explicitly asked for empty space.
    if(/не было .*видно|скрыть все слоты|без слотов|hide all slots/.test(s)){
      elements=elements.filter(e=>e.type!=='slots'||!groups.all.every(c=>removed.has(c)));
    }
    if(groups.preview && groups.upper.length && groups.upper.every(c=>removed.has(c)))
      removed.add({id:'arrow',x:135,y:29,w:16,h:13});
    const anchorBounds=Object.create(null);
    if(groups.preview&&removed.has(groups.preview[0]))anchorBounds.preview=groups.preview[0];
    for(const key of ['upper','lower','inventory','hotbar']){
      const cells=groups[key];
      if(cells.length&&cells.every(c=>removed.has(c)))anchorBounds[key]=bounds(cells);
    }
    return {removed,darkInventory,plate,title,titleStyle,top,anchorBounds,variant:{...input,elements,
      title:plate||titleStyle==='none'?'':title,
      sections:removed.size?false:input.sections}};
  }

  function cleared(info, removed){
    const {vis,w,h}=info;
    const image=new ImageData(vis.data.slice(),w,h);
    for(const {x,y,size,w:rw=size,h:rh=size} of removed)for(let j=y;j<y+rh;j++)for(let i=x;i<x+rw;i++)
      image.data.set([198,198,198,255],(j*w+i)*4);
    return image;
  }
  window.BurnStudioGuiLayout={detect,describe,instructions,plan,cleared};
})();
