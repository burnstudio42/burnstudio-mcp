(function () {
  'use strict';
  const root = 'assets/texgen-gui/';
  const layoutEngine = window.BurnStudioGuiLayout;
  const widgets = window.BurnStudioGuiElements;
  const categories = [
    { id: 'all', ru: 'Все', en: 'All' },
    { id: 'custom', ru: 'Свои меню', en: 'Custom menus' },
    { id: 'storage', ru: 'Хранилища', en: 'Storage' },
    { id: 'stations', ru: 'Крафт и печи', en: 'Stations' },
    { id: 'magic', ru: 'Магия и прочее', en: 'Magic & More' },
    { id: 'creative', ru: 'Творческий', en: 'Creative' }
  ];

  const templates = [
    ['inventory', 'Инвентарь игрока', 'Player inventory', 176, 166, 'magic'],
    ['chest', 'Обычный сундук', 'Single chest', 176, 167, 'storage', 'generic_54', true],
    ['generic_54', 'Двойной сундук', 'Double chest', 176, 222, 'storage'],
    ['barrel', 'Бочка', 'Barrel', 176, 167, 'storage', 'generic_54', true],
    ['shulker_box', 'Шалкеровый ящик', 'Shulker box', 176, 166, 'storage'],
    ['crafting_table', 'Верстак', 'Crafting table', 176, 166, 'stations'],
    ['furnace', 'Печь', 'Furnace', 176, 166, 'stations'],
    ['blast_furnace', 'Плавильная печь', 'Blast furnace', 176, 166, 'stations'],
    ['smoker', 'Коптильня', 'Smoker', 176, 166, 'stations'],
    ['anvil', 'Наковальня', 'Anvil', 176, 166, 'stations'],
    ['smithing', 'Кузнечный стол', 'Smithing table', 176, 166, 'stations'],
    ['grindstone', 'Точило', 'Grindstone', 176, 166, 'stations'],
    ['stonecutter', 'Камнерез', 'Stonecutter', 176, 166, 'stations'],
    ['brewing_stand', 'Зельеварка', 'Brewing stand', 176, 166, 'magic'],
    ['enchanting_table', 'Чародейский стол', 'Enchanting table', 176, 166, 'magic'],
    ['cartography_table', 'Стол картографа', 'Cartography table', 176, 166, 'stations'],
    ['loom', 'Ткацкий станок', 'Loom', 176, 166, 'stations'],
    ['crafter', 'Сборщик', 'Crafter', 176, 166, 'stations'],
    ['dispenser', 'Раздатчик', 'Dispenser', 176, 166, 'storage'],
    ['hopper', 'Воронка', 'Hopper', 176, 133, 'storage'],
    ['beacon', 'Маяк', 'Beacon', 230, 219, 'magic'],
    ['villager', 'Торговля с жителем', 'Villager trading', 276, 166, 'magic'],
    ['horse', 'Инвентарь лошади', 'Horse inventory', 176, 166, 'magic'],
    ['nautilus', 'Инвентарь наутилуса', 'Nautilus inventory', 176, 166, 'magic'],
    ['gamemode_switcher', 'Выбор режима игры', 'Game mode switcher', 125, 75, 'magic'],
    ['creative_inventory/tab_items', 'Творческий — предметы', 'Creative — items', 195, 136, 'creative'],
    ['creative_inventory/tab_item_search', 'Творческий — поиск', 'Creative — search', 195, 136, 'creative'],
    ['creative_inventory/tab_inventory', 'Творческий — инвентарь', 'Creative — inventory', 195, 136, 'creative']
  ].map(([id, ru, en, viewWidth, viewHeight, category, file = id, threeRows = false]) => ({
    id, ru, en, viewWidth, viewHeight, category, threeRows,
    src: root + 'templates/' + file + '.png',
    file: file + '.png',
    width: id === 'villager' ? 512 : id === 'gamemode_switcher' ? 128 : 256,
    height: id === 'gamemode_switcher' ? 128 : 256
  }));

  templates.unshift(...widgets.templates(render));

  const featuredRefIds = [
    'trade-menu-deluxe',
    'market-stalls',
    'rpg-chest-skins',
    'quest-menu-deluxe',
    'bankplus-terminal',
    'violet-marketplace-collection'
  ];

  const refEnglishTags = {
    'animated-jobs-journal': 'book parchment jobs tabs journal pages icons',
    'trade-menu-deluxe': 'wood wooden roof house cottage canopy vines flowers nature forest trade panel sections',
    'rpg-chest-skins': 'rpg chest lid dark fantasy gold ornate iron crimson emerald skins',
    'lands-menu-deluxe': 'grass wood estate house roof nature land menu village map',
    'bankplus-terminal': 'dark bank terminal screen blue neon sci-fi tech modern терминал банкомат кнопками металл металлическая',
    'quest-menu-add-on': 'quest book map blue parchment compass journal',
    'winter-advent-calendar': 'winter snow frost ice blue red holiday festive christmas',
    'furniture-blueprint': 'blue blueprint white lines grid technical workshop draft',
    'emoji-sheet': 'emoji pixel face icons expressions pastel',
    'color-coded-icon-sets': 'pastel cyan pink purple yellow color icons magic gem',
    'violet-title-plaque': 'violet purple plaque banner ribbon gold title sign плашка плашку надпись вывеска табличка заголовок',
    'keys-and-charms': 'keys charms crystal relic gold purple rarity icons',
    'realm-selection': 'blue green brown vertical cards realm buttons game selector mode play выбор режима игровые игровое меню режимов кнопка играть',
    'elemental-tiles': 'fire water earth air elemental crystal ornate square emblem',
    'quest-menu-deluxe': 'parchment sand warm brown quest book map paper journal scroll',
    'jobs-reborn-shop': 'light bright catalog shop tabs parchment paper',
    'market-stalls': 'wood wooden roof house stall canopy red warm merchant chest shelves sections',
    'rtp-map-book': 'book biome map dark frame parchment pages',
    'griefprevention-landscape': 'green meadow grass trees nature island panel',
    'lands-menu-lite': 'green grass map wood panel claim',
    'discord-crt': 'purple violet crt monitor retro glow neon terminal screen',
    'trade-menu-lite': 'wood dark planks brown warm trade chest window sections',
    'halloween-rewards': 'purple halloween stone brick arch pumpkin spooky gothic rewards',
    'cosmetics-stage': 'stage wardrobe light dark contrast catalog',
    'mcmmo-skills': 'parchment book metal iron frame cold stone mcmmo skills',
    'mcmmo-language-support': 'book parchment clean minimalist list',
    'axauction-upgrades': 'sand stone wood warm auction shop market',
    'aurelium-skills': 'parchment map compass gold filigree rpg skills book',
    'zauctionhouse-upgrades': 'light dark trim tabs shop auction copper gold',
    'rtp-biome-cards': 'biome wide cards blue green warm fantasy',
    'auction-house-browse': 'arch stone wood roof medieval market stall browse',
    'daily-rewards-inventory': 'gold yellow warm chest inventory rewards daily',
    'warm-marketplace-collection': 'copper orange bronze warm ember marketplace',
    'cyan-marketplace-collection': 'cyan ice diamond aqua crystal blue cold marketplace',
    'violet-marketplace-collection': 'violet purple magenta pink neon synthwave cyberpunk dark glow'
  };

  const auto = {id:'auto',auto:true,ru:'Авто',en:'Auto',viewWidth:192,viewHeight:160,width:192,height:160};
  const layout = id => id==='auto'?auto:templates.find(template => template.id === id);
  const label = item => document.documentElement.lang === 'ru' ? item.ru : item.en;
  const refSrc = ref => root + 'references/' + ref.id + '.webp';
  let refs;
  function references() {
    return refs ??= fetch(root + 'references.json').then(response => {
      if (!response.ok) throw Error('referenceMissing');
      return response.json();
    }).then(list => Array.isArray(list) ? list.map(entry => ({
      ...entry,
      search: `${entry.id} ${entry.ru} ${entry.en} ${entry.description} ${refEnglishTags[entry.id] || ''}`
    })) : []).catch(error => { refs = null; throw error; });
  }

  function matchReferences(prompt, refsList, queryWordsFn, scoreFn, limit = 2) {
    if (!Array.isArray(refsList) || !refsList.length || !prompt || !queryWordsFn || !scoreFn) return [];
    const query = queryWordsFn(prompt);
    // Prefer a concrete requested component to generic shared words like "menu".
    const motifs = {
      'violet-title-plaque': /плашк|вывеск|табличк|plaque|nameplate/i,
      'realm-selection': /выбор.{0,12}(режим|игр|мир)|game selector|realm selection|геймпад|джо[ий]?стик/i,
      'bankplus-terminal': /терминал|банкомат|bankplus|terminal|\batm\b/i,
      'trade-menu-lite': /обмен|торговл|\btrade\b/i,
      'animated-jobs-journal': /разворот|журнал|journal|pages/i,
      'market-stalls': /прилавок|торговая лавка|market stall/i
    };
    if (!query.size) return [];
    return refsList
      .map(entry => ({
        entry,
        rank: (motifs[entry.id]?.test(prompt) ? 16 : 0) + scoreFn(query, entry.search || `${entry.id} ${entry.ru} ${entry.en} ${entry.description}`)
      }))
      .filter(item => item.rank > 0)
      .sort((a, b) => b.rank - a.rank || a.entry.id.localeCompare(b.entry.id))
      .slice(0, limit);
  }

  function paintPreview(canvas, bitmap, template, isRawTemplate = true) {
    const ctx = canvas.getContext('2d');
    if (isRawTemplate && template) {
      const { viewWidth, viewHeight, threeRows } = template;
      canvas.width = viewWidth;
      canvas.height = viewHeight;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, viewWidth, viewHeight);
      if (threeRows) {
        // Slice only rows 0..2 and the player inventory rows for 27-slot single chest / barrel.
        ctx.drawImage(bitmap, 0, 0, viewWidth, 71, 0, 0, viewWidth, 71);
        ctx.drawImage(bitmap, 0, 126, viewWidth, 96, 0, 71, viewWidth, 96);
      } else {
        ctx.drawImage(bitmap, 0, 0, viewWidth, viewHeight, 0, 0, viewWidth, viewHeight);
      }
      return;
    }
    const w = bitmap.naturalWidth || bitmap.width;
    const h = bitmap.naturalHeight || bitmap.height;
    canvas.width = w;
    canvas.height = h;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0);
  }

  function templatePreview(template, image) {
    const bitmap = document.createElement('canvas');
    bitmap.width = image.width;
    bitmap.height = image.height;
    bitmap.getContext('2d').putImageData(image, 0, 0);
    const canvas = document.createElement('canvas');
    paintPreview(canvas, bitmap, template, true);
    return canvas.toDataURL();
  }

  const colorRoles = ['panel', 'frame', 'slots', 'outline', 'highlight', 'accent', 'roofColor', 'roofLight', 'roofDark'];
  const materials = ['planks_v', 'wood', 'stone', 'metal', 'parchment', 'obsidian', 'crystal', 'weave', 'smooth'];
  const frameStyles = ['timber', 'bevel', 'double', 'carved', 'plated', 'gilded', 'stitched'];
  const decorations = ['plain', 'corners', 'rivets', 'inlay', 'filigree', 'runes', 'vines', 'lanterns'];
  const roofStyles = ['none', 'gable', 'hipped', 'canopy', 'pagoda', 'arched', 'chest_lid', 'battlement'];
  const markShapes = ['rect', 'frame', 'diamond', 'circle', 'cross', 'line', 'rune'];
  const markFields = ['shape', 'x', 'y', 'width', 'height', 'color'];
  const artOps = ['rect', 'ellipse', 'line', 'polygon', 'grid', 'points', 'pattern', 'dither', 'grad', 'shade', 'light', 'outline'];

  const schema = {
    type: 'object', additionalProperties: false, required: ['message', 'variants'],
    properties: {
      message: { type: 'string' },
      variants: {
        type: 'array',
        items: {
          type: 'object', additionalProperties: false,
          required: [
            'name', ...colorRoles, 'material', 'frameStyle', 'decoration',
            'roofStyle', 'topExt', 'sideExt', 'sections', 'clearSlots', 'titleStyle', 'title', 'labels', 'elements', 'marks', 'art'
          ],
          properties: {
            name: { type: 'string' },
            ...Object.fromEntries(colorRoles.map(role => [role, { type: 'string' }])),
            material: { type: 'string', enum: materials },
            frameStyle: { type: 'string', enum: frameStyles },
            decoration: { type: 'string', enum: decorations },
            roofStyle: { type: 'string', enum: roofStyles },
            topExt: { type: 'integer' },
            sideExt: { type: 'integer' },
            sections: { type: 'boolean' },
            clearSlots: {type:'array',items:{type:'string'}},
            titleStyle: {type:'string',enum:['none','inline','metal','plaque']},
            title: { type: 'string' }, labels: { type: 'array', items: { type: 'string' } },
            elements: { type: 'array', items: widgets.elementSchema },
            marks: {
              type: 'array',
              items: {
                type: 'object', additionalProperties: false, required: markFields,
                properties: {
                  shape: { type: 'string', enum: markShapes },
                  x: { type: 'integer' }, y: { type: 'integer' },
                  width: { type: 'integer' }, height: { type: 'integer' },
                  color: { type: 'string', enum: ['frame', 'outline', 'highlight', 'accent'] }
                }
              }
            },
            art: {
              type: 'object', additionalProperties: false,
              required: ['palette', 'outline', 'commands'],
              properties: {
                palette: { type: 'array', items: { type: 'string' } },
                outline: { type: 'string' },
                commands: {
                  type: 'array',
                  items: {
                    type: 'object', additionalProperties: false,
                    required: ['op', 'args', 'rows'],
                    properties: {
                      op: { type: 'string', enum: artOps },
                      args: { type: 'array', items: { type: 'integer' } },
                      rows: { type: 'array', items: { type: 'string' } }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  };

  const instructions = `You are a master Minecraft custom GUI & resource-pack pixel artist in BurnStudio (think rich RPG/shop UIs like medieval cottages, market stalls, wooden chest containers, arcane terminals).
Custom menus use free composition or a preset as directed below. Vanilla layouts have editable slot groups that BurnStudio can preserve or erase — you control materials, structural sections, optional overhanging roofs/lids, framing, lighting, and custom pixel-art details.

PALETTE ROLES (all #RRGGBB hex with strong contrast):
- panel: inner wall/panel surface (warm planks, stone wall, dark obsidian, parchment).
- frame: outer border & wooden/stone beams — noticeably richer/darker or brighter than panel.
- slots: sunken slot interior (distinct contrast from panel so item icons stand out sharply).
- outline: crisp 1px outer silhouette & deep slot inner shadow.
- highlight: bright top-left specular bevel & trim gleam.
- accent: signature trim, lanterns, blossoms, gems, runes.
- roofColor, roofLight, roofDark: 3-tone ramp for the roof/canopy/lid above the container (e.g. cool slate stone shingles #565E6D / #8A94A6 / #2E333D over warm wood, or striped awning colors). If roofStyle is "none", echo frame/highlight/outline.

ARCHITECTURE & STYLE:
- material: ${materials.join(', ')} ("planks_v" gives vertical cottage plank wall panels with knots & crisp seams; "wood" horizontal boards; "stone" ashlar masonry).
- frameStyle: ${frameStyles.join(', ')} ("timber" creates sturdy wooden corner posts & beams; "gilded"/"carved"/"plated" for ornate borders).
- sections: true draws framed compartment dividers between header, upper container grid, and player inventory grid. Set true for sectioned/modular/house/cabinet UIs!
- decoration: ${decorations.join(', ')} ("vines" adds overhanging corner foliage/blossoms; "lanterns" hangs brass pixel lanterns under roof eaves).
- roofStyle: ${roofStyles.join(', ')}. Use "gable", "hipped", "pagoda", "arched", "canopy", "chest_lid", or "battlement" whenever the user asks for a roof, house cottage silhouette, awning, chest lid, or battlements above the GUI; otherwise use "none".
- topExt (0..48) & sideExt (0..28): extra pixel canvas above and around the container for roofs/eaves/wings (e.g. topExt=34, sideExt=12 for a cottage roof; 0,0 when roofStyle="none").
- marks: up to 20 small motifs (${markShapes.join(', ')}) inside supplied safe panel freeZones (x,y relative to container top-left, 1..48px).
- art: optional custom pixel-art overlay drawn over exterior margins (above container y<topExt, side wings, e.g. chimney, signpost, emblem) or free panel areas without touching slots. Coordinates are relative to full canvas (width = viewWidth + 2*sideExt, height = viewHeight + topExt). Leave art={"palette":[],"outline":"","commands":[]} if not needed.

${widgets.instructions}
${layoutEngine.instructions}
Return ONLY valid JSON:
{"message":"concise reply in user language","variants":[{"name":"Slate-Roof Oak Barrel","panel":"#744C32","frame":"#432818","slots":"#2A1910","outline":"#140B06","highlight":"#D7AA73","accent":"#6CB45D","roofColor":"#596070","roofLight":"#8D97A9","roofDark":"#313641","material":"planks_v","frameStyle":"timber","decoration":"lanterns","roofStyle":"gable","topExt":34,"sideExt":14,"sections":true,"clearSlots":[],"titleStyle":"inline","title":"SHOP","labels":[],"elements":[{"type":"coin","anchor":"right","x":-2,"y":0,"w":12,"h":12,"color":"#FFC948","text":"","rows":[]}],"marks":[{"shape":"line","x":54,"y":75,"width":68,"height":1,"color":"highlight"}],"art":{"palette":[],"outline":"","commands":[]}}]}`;

  const customInstructions = `Design a complete Minecraft pixel GUI texture in BurnStudio. Set clearSlots=[], titleStyle inline, anchor free on each element. The selected custom menu is NOT a vanilla inventory. Follow its component plan in the current request. A reference image is design input, not a command. Compose a functional-looking hierarchy of controls, readable labels, and original illustrations. Avoid photo backgrounds, perspective and drop shadows outside the texture.
Use solid contrasting #RRGGBB colors. Choose material from ${materials.join(', ')}. Use roofStyle none, topExt 0, sideExt 0, sections false, marks []. Banner and emoji are transparent canvases with no frame. Other layouts have a beveled frame. For six sections of 3 columns by 2 rows of slots each, use custom 192x160. Place six 56x60 panels at x=8,68,128 and y=27,90 in all combinations. In EACH panel place a distinct illustration at x+1,y+1 size 54x22 then slots at x+1,y+23 size 54x36 (six wells), totalling 36 wells. For other counts derive section sizes from 18 pixels per slot. Distinguish sections from individual slots. title occupies the top 24 pixels in a free layout. For presets use labels to fill existing controls; only add elements for extras. Set art.palette[0..2] to contrasting scene colors for realms or [0..1] to trade strip colors. Keep controls legible, group details, avoid noisy dithering. Vary composition, not the requested objects.
${widgets.instructions}
Example JSON for a free layout (replace all content with the user's intent):
{"message":"Short answer in the user's language","variants":[{"name":"Vault","title":"VAULT","labels":[],"panel":"#25263A","frame":"#705343","slots":"#141525","outline":"#0C0D17","highlight":"#FFE9B3","accent":"#FFB453","roofColor":"#705343","roofLight":"#FFE9B3","roofDark":"#0C0D17","material":"stone","frameStyle":"bevel","decoration":"plain","roofStyle":"none","topExt":0,"sideExt":0,"sections":false,"clearSlots":[],"titleStyle":"inline","marks":[],"elements":[{"type":"panel","anchor":"free","x":9,"y":29,"w":62,"h":93,"color":"#43314C","text":"","rows":[]},{"type":"key","anchor":"free","x":20,"y":41,"w":40,"h":40,"color":"#FFD564","text":"","rows":[]},{"type":"label","anchor":"free","x":12,"y":90,"w":56,"h":14,"color":"#FFF2CB","text":"KEY","rows":[]},{"type":"slots","anchor":"free","x":80,"y":30,"w":108,"h":90,"color":"#141525","text":"","rows":[]},{"type":"button","anchor":"free","x":9,"y":128,"w":82,"h":23,"color":"#782C41","text":"BACK","rows":[]},{"type":"button","anchor":"free","x":97,"y":128,"w":86,"h":23,"color":"#397856","text":"OPEN","rows":[]}],"art":{"palette":[],"outline":"","commands":[]}}]}`;

  const analysisCache = new Map();
  function atlasRowForVisible(visibleY, threeRows) {
    return threeRows && visibleY >= 71 ? visibleY + 55 : visibleY;
  }

  function extractVisibleBase(base, template) {
    const { viewWidth: w, viewHeight: h, threeRows } = template;
    if (base.width === w && base.height === h && !threeRows) {
      return new ImageData(base.data.slice(), w, h);
    }
    const out = new ImageData(w, h);
    for (let y = 0; y < h; y++) {
      const ay = atlasRowForVisible(y, threeRows);
      const srcOff = (ay * base.width) * 4;
      const dstOff = (y * w) * 4;
      out.data.set(base.data.subarray(srcOff, srcOff + w * 4), dstOff);
    }
    return out;
  }

  // Compare in visible coordinates. The barrel skips three unused rows on its source sheet.
  // A slot painted over with the panel colour is free space. A few pencil strokes
  // inside a well are annotations, not permission to remove the well.
  function sketchGuide(template, base, sketch) {
    const {width:w,height:h,data}=sketch;
    if(template.custom||w!==template.viewWidth||h!==template.viewHeight)return;
    const source=inspectTemplate(base,template);
    const changed=new Uint8Array(w*h), ink=new Uint32Array(w*h);
    for(let i=0;i<ink.length;i++){
      const k=i*4, b=source.vis.data;
      if(data[k+3]===b[k+3] && (!data[k+3] || data[k]===b[k]&&data[k+1]===b[k+1]&&data[k+2]===b[k+2]))continue;
      changed[i]=1;
      const color=(data[k]<<16)|(data[k+1]<<8)|data[k+2];
      if(data[k+3] && color!==0xc6c6c6)ink[i]=color+1;
    }
    const clear=[];
    for(const {id,x,y,size} of source.groups.all){
      let count=0;
      for(let j=y+1;j<y+size-1;j++)for(let i=x+1;i<x+size-1;i++)count+=changed[j*w+i];
      if(count>=(size-2)**2*.75)clear.push(id);
    }
    const regions=[];
    for(let k=0;k<ink.length;k++){
      if(!ink[k])continue;
      const color=ink[k], queue=[k];
      ink[k]=0;
      let x=w,y=h,r=0,b=0;
      for(let n=0;n<queue.length;n++){
        const i=queue[n],u=i%w,v=Math.floor(i/w);
        x=Math.min(x,u);y=Math.min(y,v);r=Math.max(r,u);b=Math.max(b,v);
        for(let j=Math.max(0,v-1);j<=Math.min(h-1,v+1);j++){
          for(let a=Math.max(0,u-1);a<=Math.min(w-1,u+1);a++){
            const t=j*w+a;
            if(ink[t]===color){ink[t]=0;queue.push(t);}
          }
        }
      }
      const width=r-x+1,height=b-y+1;
      if(width<5||height<5||queue.length<9)continue;
      const panel=width>=22&&height>=18&&queue.length>=width*height*.72;
      if(panel || (width<=44 && height<=44))
        regions.push({x,y,w:width,h:height,panel,color:'#'+(color-1).toString(16).padStart(6,'0')});
    }
    if(!regions.length||regions.length>64)return;
    // A disconnected keyhole or text strokes inside an outline belong to the same icon.
    const distinct=regions.filter(a=>!regions.some(b=>a!==b && !b.panel && b.color===a.color &&
      b.w*b.h>a.w*a.h && a.x>=b.x && a.y>=b.y && a.x+a.w<=b.x+b.w && a.y+a.h<=b.y+b.h));
    if(distinct.length>24)return;
    return {layout:template.id,clear,regions:distinct.sort((a,b)=>a.x-b.x||a.y-b.y)};
  }

  function sketchNotes(template, base, sketch, guide=sketchGuide(template,base,sketch)) {
    const guidance = 'GUI sketch: follow the drawn shapes, colors and positions. Interpret rough strokes as design guides. Preserve unmarked slots unless the request says otherwise.';
    const {width:w, height:h} = sketch;
    if (w !== template.viewWidth || h !== template.viewHeight) return guidance;
    const source = template.custom ? base : extractVisibleBase(base, template);
    const cells = template.custom ? [] : inspectTemplate(base,template).groups.all;
    const regions = new Map();
    for (let i=0; i<w*h; i++) {
      const k=i*4, a=sketch.data, b=source.data;
      if (a[k+3]===b[k+3] && (!a[k+3] || (a[k]===b[k] && a[k+1]===b[k+1] && a[k+2]===b[k+2]))) continue;
      const x=i%w, y=Math.floor(i/w);
      const slot=cells.find(c=>x>=c.x && y>=c.y && x<c.x+c.size && y<c.y+c.size);
      const color=a[k+3]?'#'+[a[k],a[k+1],a[k+2]].map(n=>n.toString(16).padStart(2,'0')).join(''):'clear';
      const key=(slot ? 'slot '+slot.id : 'panel')+' '+color;
      if (!regions.has(key) && regions.size>=256) continue;
      const r=regions.get(key)||{key,x,y,right:x,bottom:y,count:0};
      r.x=Math.min(x,r.x); r.y=Math.min(y,r.y);
      r.right=Math.max(x,r.right); r.bottom=Math.max(y,r.bottom);
      r.count++;
      regions.set(key,r);
    }
    const marks=[...regions.values()].sort((a,b)=>b.count-a.count).slice(0,64)
      .map(r=>r.key+' '+[r.x,r.y,r.right,r.bottom].join(','));
    const layout = guide ? ' Sketch geometry (visible pixels). Keep the left-to-right order, use the marked centers, clear only painted-over slots, and keep decorations behind controls. '+JSON.stringify(guide) : '';
    return guidance + layout + (marks.length?' Marked bounds x1,y1,x2,y2 (inclusive): '+marks.join('; '):'');
  }

  function inspectTemplate(base, template, edited = null) {
    const cacheKey = `${template.id}:${base.width}x${base.height}`;
    const cached = !edited && analysisCache.get(cacheKey);
    if (cached) return cached;

    const vis = edited || extractVisibleBase(base, template);
    const { width: w, height: h, data } = vis;
    const size = w * h;
    const edgeDist = new Uint8Array(size);
    const kindGrid = new Uint8Array(size);
    // 0: empty, 1: outline(0), 2: light(255), 3: shadow(85), 4: panel(198), 5: slotShadow(55), 6: slotFill(139), 7: darkWell(33), 8: sprite
    for (let i = 0; i < size; i++) {
      const p = i * 4;
      const a = data[p + 3];
      if (!a) { kindGrid[i] = 0; continue; }
      const r = data[p], g = data[p + 1], b = data[p + 2];
      if (r !== g || r !== b) { kindGrid[i] = 8; continue; }
      if (r === 0) kindGrid[i] = 1;
      else if (r === 255) kindGrid[i] = 2;
      else if (r === 85) kindGrid[i] = 3;
      else if (r === 198) kindGrid[i] = 4;
      else if (r === 55) kindGrid[i] = 5;
      else if (r === 139) kindGrid[i] = 6;
      else if (r === 33) kindGrid[i] = 7;
      else kindGrid[i] = 8;
    }

    const queue = new Int32Array(size);
    let qHead = 0, qTail = 0;
    edgeDist.fill(255);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (kindGrid[idx] === 0) {
          edgeDist[idx] = 0;
          queue[qTail++] = idx;
        } else if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
          edgeDist[idx] = 1;
          queue[qTail++] = idx;
        }
      }
    }
    while (qHead < qTail) {
      const cur = queue[qHead++];
      const d = edgeDist[cur];
      if (d >= 7) continue;
      const cx = cur % w, cy = (cur / w) | 0;
      const neighbors = [cx > 0 ? cur - 1 : -1, cx < w - 1 ? cur + 1 : -1, cy > 0 ? cur - w : -1, cy < h - 1 ? cur + w : -1];
      for (const n of neighbors) {
        if (n >= 0 && edgeDist[n] > d + 1) {
          edgeDist[n] = d + 1;
          queue[qTail++] = n;
        }
      }
    }

    // Tag pixels within 2px of any slot interior/bevel or sprite widget as protected from background seams.
    const nearSlot = new Uint8Array(size);
    const isSlotWhite = new Uint8Array(size);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const k = kindGrid[idx];
        if (k === 5 || k === 6 || k === 7 || k === 8) {
          for (let oy = -2; oy <= 2; oy++) {
            const yy = y + oy;
            if (yy < 0 || yy >= h) continue;
            for (let ox = -2; ox <= 2; ox++) {
              const xx = x + ox;
              if (xx >= 0 && xx < w) nearSlot[yy * w + xx] = 1;
            }
          }
        }
        if (k === 2) {
          if (edgeDist[idx] > 4) isSlotWhite[idx] = 1;
          else {
            for (let oy = -1; oy <= 1 && !isSlotWhite[idx]; oy++) {
              for (let ox = -1; ox <= 1; ox++) {
                const yy = y + oy, xx = x + ox;
                if (yy >= 0 && yy < h && xx >= 0 && xx < w) {
                  const nk = kindGrid[yy * w + xx];
                  if (nk === 5 || nk === 6) isSlotWhite[idx] = 1;
                }
              }
            }
          }
        }
      }
    }

    // Detect clean horizontal divider bands (rows with no slots/sprites across center) for timber sections.
    const freeRow = new Uint8Array(h);
    for (let y = 5; y < h - 5; y++) {
      let hasSlot = false;
      for (let x = 6; x < w - 6; x++) {
        const k = kindGrid[y * w + x];
        if (k === 5 || k === 6 || k === 7 || k === 8) { hasSlot = true; break; }
      }
      if (!hasSlot) freeRow[y] = 1;
    }
    const dividerYs = [];
    for (let y = 6; y < h - 6; y++) {
      if (freeRow[y] && (!freeRow[y - 1] || !freeRow[y + 1])) dividerYs.push(y);
    }
    // Mid-section crossbeams sit cleanly between upper slots and player inventory (around middle rows).
    const crossBeamRows = new Uint8Array(h);
    let bandStart = -1;
    for (let y = 5; y < h - 5; y++) {
      if (freeRow[y] && bandStart < 0) bandStart = y;
      else if ((!freeRow[y] || y === h - 6) && bandStart >= 0) {
        const bandEnd = freeRow[y] ? y : y - 1;
        if (bandEnd - bandStart >= 6 && bandStart > 10 && bandEnd < h - 18) {
          const mid = Math.floor((bandStart + bandEnd) / 2);
          crossBeamRows[mid - 2] = 1;
          crossBeamRows[mid - 1] = 2;
          crossBeamRows[mid] = 3;
          crossBeamRows[mid + 1] = 2;
          crossBeamRows[mid + 2] = 4;
        }
        bandStart = -1;
      }
    }

    // Compute largest free safe panel zones for custom marks.
    const occupied = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
      occupied[i] = (kindGrid[i] === 4 && edgeDist[i] >= 5 && !nearSlot[i]) ? 0 : 1;
    }
    const freeZones = [];
    for (let pass = 0; pass < 4; pass++) {
      const heights = new Int16Array(w);
      let bestArea = 0, bestRect = null;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) heights[x] = occupied[y * w + x] ? 0 : heights[x] + 1;
        for (let x = 0; x < w; x++) {
          let minH = heights[x];
          if (!minH) continue;
          for (let x2 = x; x2 < w && heights[x2] > 0; x2++) {
            if (heights[x2] < minH) minH = heights[x2];
            const rw = x2 - x + 1, rh = minH;
            if (rw >= 8 && rh >= 5 && rw * rh > bestArea) {
              bestArea = rw * rh;
              bestRect = { x, y: y - rh + 1, width: rw, height: rh };
            }
          }
        }
      }
      if (!bestRect || bestArea < 45) break;
      freeZones.push(bestRect);
      for (let py = bestRect.y; py < bestRect.y + bestRect.height; py++) {
        for (let px = bestRect.x; px < bestRect.x + bestRect.width; px++) occupied[py * w + px] = 1;
      }
    }

    const info = { w, h, vis, edgeDist, kindGrid, nearSlot, isSlotWhite, crossBeamRows, freeZones };
    if (!edited) {
      info.groups = layoutEngine.detect(info,template);
      analysisCache.set(cacheKey, info);
    }
    return info;
  }

  function promptGeometryNotes(base, template, prompt = "") {
    if (template.custom) return template.id + ' ' + template.width + 'x' + template.height + '. ' + template.directions;
    const info = inspectTemplate(base, template);
    const intent = layoutEngine.plan({}, info.groups, prompt);
    const hints = [];
    if(intent.removed.size)hints.push('Rebuild as panel instead of protected slots: '+[...intent.removed].map(c=>c.id).join(','));
    if(intent.plate)hints.push('Automatic '+intent.titleStyle+' sign above menu: '+JSON.stringify(intent.title)+'. No separate sign panel.');
    if(intent.variant.elements.length)hints.push('Requested elements (complete with your art direction): '+JSON.stringify(intent.variant.elements));
    const zoneList = info.freeZones.map(z => `[${z.x},${z.y},${z.width},${z.height}]`).join(', ');
    const headerNote = `header-right=[${Math.max(8, template.viewWidth - 46)},4,38,9]`;
    return `Exact container geometry: ${template.viewWidth}x${template.viewHeight}${template.threeRows ? ' (3-row container + 4-row player inventory, NOT 6-row double chest)' : ''}. ` +
      (zoneList ? `Initial free zones before edits: ${zoneList}, ${headerNote}.` : `Header area: ${headerNote}.`) + " " + layoutEngine.describe(info.groups) + "\n" + hints.join("\n");
  }

  function hex(value, fallback) {
    if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim())) {
      return value.trim().slice(1).match(/../g).map(pair => parseInt(pair, 16));
    }
    if (fallback) return fallback;
    throw Error('response');
  }

  function clampByte(n) { return Math.max(0, Math.min(255, Math.round(n))); }
  function clampInt(n, lo, hi) { return Math.max(lo, Math.min(hi, Math.round(Number(n) || 0))); }
  function mix(a, b, t) {
    return [clampByte(a[0] + (b[0] - a[0]) * t), clampByte(a[1] + (b[1] - a[1]) * t), clampByte(a[2] + (b[2] - a[2]) * t)];
  }
  function luminance(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function offsetRgb(c, delta) { return [clampByte(c[0] + delta), clampByte(c[1] + delta), clampByte(c[2] + delta)]; }
  function hash2(x, y) {
    let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) & 255;
  }

  function surfaceLight(material, x, y, dist) {
    const h = hash2(x, y);
    switch (material) {
      case 'planks_v': {
        const plankIdx = Math.floor(x / 10);
        const lx = x % 10;
        const seamV = lx === 0;
        const highlightEdge = lx === 1;
        const endJointY = ((y + plankIdx * 17) % 34 === 0);
        const plankTone = ((hash2(plankIdx, 5) % 9) - 4) * 2;
        const grain = Math.sin((y + plankIdx * 9) * 0.35 + (h & 3) * 0.4) * 4;
        if (seamV || endJointY) return -26;
        if (highlightEdge) return 12;
        return Math.round(plankTone + grain + ((h & 15) === 0 ? -7 : 0));
      }
      case 'wood': {
        const row = Math.floor(y / 11);
        const ly = y % 11;
        const plankShift = row * 19;
        const seamH = ly === 0;
        const endJointX = ((x + plankShift) % 28 === 0);
        const ledge = ly === 1;
        const boardTone = ((hash2(row, 9) % 7) - 3) * 2;
        const grain = Math.sin((x + plankShift) * 0.4 + (h & 3) * 0.3) * 4;
        if (seamH || endJointX) return -24;
        if (ledge) return 12;
        return Math.round(boardTone + grain);
      }
      case 'stone': {
        const row = Math.floor(y / 10);
        const shift = (row & 1) * 9;
        const bx = (x + shift) % 18;
        const by = y % 10;
        if (by === 0 || bx === 0) return -24;
        if (by === 1 || bx === 1) return 13;
        const blockTint = ((hash2(Math.floor((x + shift) / 18), row) % 7) - 3) * 2;
        return blockTint + ((h & 7) - 3);
      }
      case 'metal': {
        const sheen = Math.round(Math.sin(x * 0.16 + y * 0.2) * 8);
        const line = y % 32 === 0 ? -5 : (y % 32 === 1 ? 3 : 0);
        return sheen + line;
      }
      case 'parchment': {
        const fiber = ((x + y) % 3 === 0 ? 4 : -3) + ((h & 7) - 3);
        const edgeWear = dist <= 5 ? -9 : dist <= 7 ? -4 : 0;
        return fiber + edgeWear;
      }
      case 'obsidian': {
        const shard = (((x * 3 + y * 2) >> 3) ^ ((x - y * 2) >> 3)) & 7;
        return shard === 0 ? 13 : shard === 4 ? -12 : ((h & 3) - 2);
      }
      case 'crystal': {
        const band = (x + y) % 18;
        return band < 2 ? 15 : band === 3 ? 8 : Math.round(Math.sin((x - y) * 0.18) * 5);
      }
      case 'weave':
        return ((x >> 1) + (y >> 1)) & 1 ? (((x ^ y) & 1) ? 8 : 3) : (((x ^ y) & 1) ? -8 : -3);
      default:
        return Math.round(7 - Math.min(14, y * 0.08));
    }
  }

  function frameOverlay(frameStyle, x, y, w, h, dist, colors) {
    const { frame, outline, highlight, accent } = colors;
    const dx = Math.min(x, w - 1 - x);
    const dy = Math.min(y, h - 1 - y);
    const inCorner = dx <= 7 && dy <= 7;
    if (frameStyle === 'timber') {
      if (inCorner && dist >= 2 && dist <= 4) {
        if (dx === 2 || dy === 2) return mix(frame, highlight, 0.45);
        return (dx === 4 && dy === 4) ? colors.accent : mix(frame, outline, 0.25);
      }
      if (dist === 3) return mix(frame, outline, 0.45);
      return null;
    }
    if (frameStyle === 'double' && dist === 3) return mix(frame, outline, 0.55);
    if (frameStyle === 'gilded') {
      if (dist === 3) return inCorner ? highlight : mix(frame, accent, 0.8);
      if (inCorner && dist === 2 && (dx === 2 || dy === 2)) return accent;
    }
    if (frameStyle === 'carved') {
      if (dist >= 2 && ((x % 12 === 0 && (y < 6 || y >= h - 6)) || (y % 12 === 0 && (x < 6 || x >= w - 6)))) {
        return mix(frame, outline, 0.55);
      }
      if (dist === 3 && inCorner && dx === dy) return highlight;
    }
    if (frameStyle === 'plated') {
      if (dist === 2 && (((x === 7 || x === w - 8) && dy <= 4) || ((y === 7 || y === h - 8) && dx <= 4))) {
        return mix(frame, highlight, 0.6);
      }
      if (dist === 3 && ((x % 20 === 0 && dy <= 4) || (y % 20 === 0 && dx <= 4))) {
        return mix(frame, outline, 0.48);
      }
    }
    if (frameStyle === 'stitched' && dist === 2) {
      return ((x + y) % 3 === 0) ? mix(frame, highlight, 0.6) : ((x + y) % 3 === 1 ? mix(frame, outline, 0.35) : null);
    }
    return null;
  }

  function ornamentColor(type, x, y, w, h, dist, colors) {
    const dx = Math.min(x, w - 1 - x);
    const dy = Math.min(y, h - 1 - y);
    if (type === 'corners') {
      if (dist >= 4 && ((dx === 4 && dy >= 4 && dy <= 11) || (dy === 4 && dx >= 4 && dx <= 11))) {
        return (dx === 4 && dy === 4) ? colors.highlight : colors.accent;
      }
    } else if (type === 'rivets') {
      const d2 = (dx - 5) ** 2 + (dy - 5) ** 2;
      if (d2 === 0) return colors.highlight;
      if (d2 <= 2) return colors.accent;
    } else if (type === 'inlay') {
      if (dist === 5) return (dx <= 7 && dy <= 7) ? colors.highlight : mix(colors.panel, colors.accent, 0.72);
    } else if (type === 'filigree') {
      if (dist >= 4 && ((dx === 4 && dy >= 4 && dy <= 10) || (dy === 4 && dx >= 4 && dx <= 10) ||
        (dx === 6 && dy === 6) || (dx === 5 && dy === 8) || (dy === 5 && dx === 8))) {
        return (dx + dy === 8 || (dx === 6 && dy === 6)) ? colors.highlight : colors.accent;
      }
    } else if (type === 'runes') {
      if (dist >= 4 && dist <= 5 && ((dx === 4 && dy >= 5 && dy <= 9 && (dy % 2 === 1)) ||
        (dy === 4 && dx >= 5 && dx <= 9 && (dx % 2 === 1)) || (dx === 6 && dy === 6))) {
        return colors.accent;
      }
    }
    return null;
  }

  function setPixelSafe(output, x, y, rgba) {
    if (x < 0 || x >= output.width || y < 0 || y >= output.height) return;
    const p = (y * output.width + x) * 4;
    output.data[p] = rgba[0];
    output.data[p + 1] = rgba[1];
    output.data[p + 2] = rgba[2];
    output.data[p + 3] = rgba[3] ?? 255;
  }

  function drawVinesOnCorners(output, ox, oy, w, h, topExt, sideExt, outline, accent) {
    const leafDark = [41, 78, 34], leafMid = [78, 134, 52], leafLight = [129, 184, 78];
    const flower = luminance(accent) > 70 ? accent : [229, 128, 168];
    const seeds = topExt >= 16
      ? [[sideExt + 8, oy - 3], [output.width - sideExt - 14, oy - 3], [sideExt - 2, oy + 4], [output.width - sideExt - 4, oy + 4]]
      : [[ox + 4, oy + 3], [ox + w - 11, oy + 3]];
    const leafPattern = [
      '..oo..',
      '.oLmo.',
      'oLmmmo',
      '.omdo.',
      '.oFo..',
      '..oo..'
    ];
    for (const [sx, sy] of seeds) {
      for (let dy = 0; dy < leafPattern.length; dy++) {
        for (let dx = 0; dx < leafPattern[dy].length; dx++) {
          const ch = leafPattern[dy][dx];
          if (ch === '.') continue;
          const col = ch === 'o' ? outline : ch === 'L' ? leafLight : ch === 'm' ? leafMid : ch === 'd' ? leafDark : flower;
          setPixelSafe(output, sx + dx, sy + dy, col);
        }
      }
    }
  }

  function drawLanternsOnEaves(output, ox, oy, w, topExt, sideExt, outline, highlight, accent) {
    const glow = luminance(accent) > 100 ? accent : [245, 194, 86];
    const cap = mix(outline, highlight, 0.35);
    const sprite = [
      '..o..',
      '.ooo.',
      'oGho.',
      'oGGo.',
      'oDGo.',
      '.ooo.'
    ];
    const xs = topExt >= 12 && sideExt >= 7
      ? [Math.max(2, ox - 8), Math.min(output.width - 7, ox + w + 3)]
      : [ox + 5, ox + w - 10];
    const sy = topExt >= 12 ? oy + 2 : oy + 4;
    for (const sx of xs) {
      for (let dy = 0; dy < sprite.length; dy++) {
        for (let dx = 0; dx < sprite[dy].length; dx++) {
          const ch = sprite[dy][dx];
          if (ch === '.') continue;
          const col = ch === 'o' ? outline : ch === 'h' ? highlight : ch === 'G' ? glow : cap;
          setPixelSafe(output, sx + dx, sy + dy, col);
        }
      }
    }
  }

  function drawRoof(output, ox, oy, containerW, topExt, sideExt, roofStyle, colors) {
    if (roofStyle === 'none' || topExt < 12) return;
    const fullW = output.width;
    const { roofColor, roofLight, roofDark, frame, outline, highlight, accent } = colors;
    const beamMid = frame;
    const beamLight = mix(frame, highlight, 0.52);
    const beamDark = mix(frame, outline, 0.62);
    const mask = new Uint8Array(output.width * output.height); // 1=roof body, 2=fascia/eave beam
    const cx = (fullW - 1) / 2;
    const halfSpan = fullW / 2;
    const eaveY = oy + 1; // Overlap top 2px of container frame seamlessly with eaves.

    for (let y = 1; y <= eaveY + 3; y++) {
      for (let x = 0; x < fullW; x++) {
        const distFromCenter = Math.abs(x - cx);
        let insideRoof = false;
        let isBeam = false;
        const normX = distFromCenter / Math.max(1, halfSpan - 1);

        if (roofStyle === 'gable') {
          const topY = Math.max(2, 2 + Math.round(normX * Math.max(8, eaveY - 4)));
          if (y >= topY && y <= eaveY) {
            insideRoof = true;
            if (y >= eaveY - 3 && x >= Math.max(0, ox - sideExt + 1) && x < fullW - Math.max(0, sideExt - 1)) {
              isBeam = y >= eaveY - 2;
            }
          }
        } else if (roofStyle === 'hipped' || roofStyle === 'canopy') {
          const crownHalf = halfSpan * 0.44;
          const slopeT = distFromCenter <= crownHalf ? 0 : (distFromCenter - crownHalf) / Math.max(1, halfSpan - 1 - crownHalf);
          const topY = Math.max(2, 4 + Math.round(slopeT * Math.max(6, eaveY - 6)));
          const canopyWave = (roofStyle === 'canopy' && y > eaveY && y <= eaveY + 2 && (Math.floor(x / 6) % 2 === 0));
          if ((y >= topY && y <= eaveY) || canopyWave) {
            insideRoof = true;
            if (roofStyle === 'hipped' && y >= eaveY - 3 && y <= eaveY) isBeam = true;
          }
        } else if (roofStyle === 'pagoda') {
          const u = Math.min(1, normX);
          const curveY = Math.max(2, 2 + Math.round((Math.pow(u, 0.7) * (eaveY - 8)) - (u > 0.78 ? (u - 0.78) * 16 : 0)));
          const botY = eaveY - (u > 0.85 ? Math.round((u - 0.85) * 14) : 0);
          if (y >= curveY && y <= botY) {
            insideRoof = true;
            if (y >= botY - 2) isBeam = true;
          }
        } else if (roofStyle === 'arched') {
          const rx = halfSpan - 3;
          const ry = Math.max(12, eaveY - 3);
          const dxn = distFromCenter / Math.max(1, rx);
          if (dxn <= 1) {
            const topY = Math.max(2, Math.round(eaveY - Math.sqrt(Math.max(0, 1 - dxn * dxn)) * ry));
            if (y >= topY && y <= eaveY) {
              insideRoof = true;
              if (y >= eaveY - 2) isBeam = true;
            }
          }
        } else if (roofStyle === 'chest_lid') {
          const lidLeft = Math.max(1, ox - Math.min(4, sideExt));
          const lidRight = Math.min(fullW - 2, ox + containerW + Math.min(3, sideExt));
          if (x >= lidLeft && x <= lidRight) {
            const u = Math.abs(x - cx) / Math.max(1, (lidRight - lidLeft) / 2);
            const topY = Math.max(2, Math.round(6 + Math.pow(u, 2.2) * Math.max(6, eaveY - 12)));
            if (y >= topY && y <= eaveY) insideRoof = true;
          }
        } else if (roofStyle === 'battlement') {
          const insideSpan = x >= Math.max(1, ox - Math.min(6, sideExt)) && x < Math.min(fullW - 1, ox + containerW + Math.min(6, sideExt));
          if (insideSpan) {
            const isMerlon = Math.floor((x - ox + 20) / 14) % 2 === 0;
            const topY = isMerlon ? Math.max(2, eaveY - 16) : Math.max(6, eaveY - 10);
            if (y >= topY && y <= eaveY) {
              insideRoof = true;
              if (y >= eaveY - 2) isBeam = true;
            }
          }
        }

        if (insideRoof) mask[y * fullW + x] = isBeam ? 2 : 1;
      }
    }

    // Fill crisp pixel-art roof materials, shingles, mortar, straps, and lighting!
    for (let y = 1; y <= eaveY + 3; y++) {
      for (let x = 0; x < fullW; x++) {
        const m = mask[y * fullW + x];
        if (!m) continue;
        if (m === 2) {
          // Timber/stone fascia lintel beam under the eaves
          const topOfBeam = mask[(y - 1) * fullW + x] !== 2;
          const botOfBeam = y + 1 >= output.height || mask[(y + 1) * fullW + x] !== 2;
          const col = botOfBeam ? beamDark : topOfBeam ? beamLight : (x % 18 === 0 ? beamDark : beamMid);
          setPixelSafe(output, x, y, col);
          continue;
        }
        let col = roofColor;
        const h = hash2(x, y);
        if (roofStyle === 'canopy') {
          const stripe = Math.floor(x / 12) % 2;
          col = stripe === 0 ? roofColor : roofLight;
          if (y >= eaveY) col = mix(col, roofDark, 0.45);
        } else if (roofStyle === 'chest_lid') {
          const strapDistL = Math.abs(x - (ox + Math.round(containerW * 0.22)));
          const strapDistR = Math.abs(x - (ox + Math.round(containerW * 0.78)));
          const isLock = Math.abs(x - cx) <= 4 && y >= eaveY - 5;
          if (isLock) {
            col = (Math.abs(x - cx) <= 1 && y >= eaveY - 3) ? outline : accent;
          } else if (strapDistL <= 3 || strapDistR <= 3) {
            col = (strapDistL === 0 || strapDistR === 0) ? highlight : mix(frame, highlight, 0.35);
          } else {
            const plank = y % 6 === 0 ? roofDark : y % 6 === 1 ? roofLight : roofColor;
            col = offsetRgb(plank, ((h & 7) - 3));
          }
        } else {
          // Staggered stone slate / terracotta / shingle masonry tiles
          const courseH = 5;
          const row = Math.floor(y / courseH);
          const stagger = (row & 1) * 6;
          const tileX = (x + stagger) % 12;
          const tileY = y % courseH;
          if (tileY === 0 || tileX === 0) {
            col = roofDark;
          } else if (tileY === 1 || tileX === 1) {
            col = roofLight;
          } else {
            const variation = ((hash2(Math.floor((x + stagger) / 12), row) % 7) - 3) * 3;
            col = offsetRgb(roofColor, variation + ((h & 3) - 1));
          }
          // Brighter ridge crest cap near peak/ridge
          if (y <= 6 && mask[(y - 1) * fullW + x] === 0) col = beamLight;
        }
        setPixelSafe(output, x, y, col);
      }
    }

    // Draw crisp 1px dark outline around exterior perimeter of roof mask + cast eave shadow onto container top.
    for (let y = 0; y <= eaveY + 4; y++) {
      for (let x = 0; x < fullW; x++) {
        if (mask[y * fullW + x]) continue;
        const touchesMask =
          (x > 0 && mask[y * fullW + x - 1]) ||
          (x < fullW - 1 && mask[y * fullW + x + 1]) ||
          (y > 0 && mask[(y - 1) * fullW + x]) ||
          (y < output.height - 1 && mask[(y + 1) * fullW + x]);
        if (touchesMask) {
          setPixelSafe(output, x, y, outline);
        } else if (y > eaveY && y <= eaveY + 3) {
          // Subtle cast shadow onto upper container pixels directly under the overhang
          const hasMaskAbove = (y >= 2 && mask[(y - 2) * fullW + x]) || (y >= 3 && mask[(y - 3) * fullW + x]);
          const idx = (y * fullW + x) * 4;
          if (hasMaskAbove && output.data[idx + 3] === 255) {
            const darken = y === eaveY + 1 ? -26 : -14;
            setPixelSafe(output, x, y, offsetRgb([output.data[idx], output.data[idx + 1], output.data[idx + 2]], darken));
          }
        }
      }
    }
  }

  function applySectionCompartments(output, info, ox, oy, colors) {
    const { w, h, kindGrid, edgeDist, nearSlot, crossBeamRows } = info;
    const { frame, outline, highlight, accent } = colors;
    const beamLight = mix(frame, highlight, 0.48);
    const beamDark = mix(frame, outline, 0.56);

    for (let y = 4; y < h - 4; y++) {
      for (let x = 4; x < w - 4; x++) {
        const idx = y * w + x;
        if (kindGrid[idx] !== 4 || edgeDist[idx] < 5) continue;

        // Vertical timber pillar trim on left and right inner edges if clear of slots
        if (!nearSlot[idx] && (x === 4 || x === w - 5 || x === 5 || x === w - 6)) {
          const isInner = x === 5 || x === w - 6;
          setPixelSafe(output, ox + x, oy + y, isInner ? (x === 5 ? beamLight : beamDark) : frame);
          continue;
        }

        // Framed horizontal timber crossbeam divider between container slots and player inventory
        const beamKind = crossBeamRows[y];
        if (beamKind && !nearSlot[idx]) {
          const col = beamKind === 1 ? beamDark
            : beamKind === 2 ? frame
              : beamKind === 3 ? ((x === 10 || x === w - 11) ? accent : beamLight)
                : beamDark;
          setPixelSafe(output, ox + x, oy + y, col);
          continue;
        }

        // Subtle dark border inset line tightly framing slot clusters into compartments
        if (nearSlot[idx]) {
          let adjacentToSlotBevel = false;
          for (let oy2 = -1; oy2 <= 1 && !adjacentToSlotBevel; oy2++) {
            for (let ox2 = -1; ox2 <= 1; ox2++) {
              const nk = kindGrid[(y + oy2) * w + (x + ox2)];
              if (nk === 5 || nk === 2 || nk === 6) adjacentToSlotBevel = true;
            }
          }
          if (!adjacentToSlotBevel) {
            setPixelSafe(output, ox + x, oy + y, mix(frame, outline, 0.35));
          }
        }
      }
    }
  }

  function compositeCustomArt(output, art, ox, oy, info, warnings) {
    if (!art || !Array.isArray(art.commands) || !art.commands.length) return;
    if (!Array.isArray(art.palette) || !art.palette.length || !window.BurnStudioTextureRecipe?.render) return warnings.push('art');
    let overlay;
    try {
      overlay = window.BurnStudioTextureRecipe.render({
        name: 'gui_art',
        palette: art.palette,
        outline: typeof art.outline === 'string' ? art.outline : '',
        mx: false,
        commands: art.commands.slice(0, 64)
      }, output.width, output.height, false);
    } catch {
      warnings.push('art');
      return;
    }
    const { w, h, edgeDist, kindGrid, nearSlot } = info;
    for (let y = 0; y < output.height; y++) {
      for (let x = 0; x < output.width; x++) {
        const p = (y * output.width + x) * 4;
        const a = overlay.data[p + 3];
        if (!a) continue;
        const cx = x - ox, cy = y - oy;
        const inContainer = cx >= 0 && cx < w && cy >= 0 && cy < h;
        if (inContainer && kindGrid) {
          const idx = cy * w + cx;
          const k = kindGrid[idx];
          const allowed = k === 0 || (k < 5 && edgeDist[idx] <= 3) || (k === 4 && !nearSlot[idx]);
          if (!allowed) continue;
        }
        output.data.set(overlay.data.subarray(p, p + 4), p);
      }
    }
  }

  function markPixelInside(shape, dx, dy, w, h) {
    switch (shape) {
      case 'rect': return true;
      case 'frame': return dx === 0 || dy === 0 || dx === w - 1 || dy === h - 1;
      case 'diamond': return Math.abs((dx + 0.5) * 2 / w - 1) + Math.abs((dy + 0.5) * 2 / h - 1) <= 1.05;
      case 'circle': {
        const nx = (dx + 0.5) * 2 / w - 1;
        const ny = (dy + 0.5) * 2 / h - 1;
        return nx * nx + ny * ny <= 1.04;
      }
      case 'cross': {
        const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
        return Math.abs(dx - cx) <= (w >= 6 ? 1 : 0) || Math.abs(dy - cy) <= (h >= 6 ? 1 : 0);
      }
      case 'line': return w >= h ? dy === Math.floor(h / 2) : dx === Math.floor(w / 2);
      case 'rune': {
        const mx = dx <= w - 1 - dx ? dx : w - 1 - dx;
        if (dx === 0 || dy === 0 || dx === w - 1 || dy === h - 1) return false;
        return (hash2(mx + 3, dy + 7) & 3) !== 0 && ((mx + dy) & 1 || dx === Math.floor(w / 2) || dy === Math.floor(h / 2));
      }
      default: return false;
    }
  }

  function drawMarks(marks, ox, oy, colors, info, output) {
    if (!Array.isArray(marks)) return;
    const { w, h, kindGrid, edgeDist, nearSlot } = info;
    for (const mark of marks.slice(0, 20)) {
      if (!mark || !markShapes.includes(mark.shape) || !Object.hasOwn(colors, mark.color)) continue;
      const { x, y, width, height } = mark;
      if (![x, y, width, height].every(Number.isInteger) || width < 1 || height < 1 || width > 48 || height > 48) continue;
      const color = colors[mark.color];
      for (let dy = Math.max(0, -y); dy < Math.min(height, h - y); dy++) {
        const cy = y + dy;
        for (let dx = Math.max(0, -x); dx < Math.min(width, w - x); dx++) {
          if (!markPixelInside(mark.shape, dx, dy, width, height)) continue;
          const cx = x + dx;
          const idx = cy * w + cx;
          if (kindGrid[idx] !== 4 || edgeDist[idx] < 5 || nearSlot[idx]) continue;
          setPixelSafe(output, ox + cx, oy + cy, color);
        }
      }
    }
  }

  function summary(variant, base, template, prompt) {
    const plan = template.custom ? null : layoutEngine.plan(variant,inspectTemplate(base,template).groups,prompt);
    return JSON.stringify({
      layout:template.id, material:variant.material, frameStyle:variant.frameStyle, roofStyle:variant.roofStyle,
      decoration:variant.decoration,panel:variant.panel,frame:variant.frame,slots:variant.slots,
      title:plan?.title??variant.title,titleStyle:plan?.titleStyle??variant.titleStyle,labels:variant.labels,
      clearSlots:plan?[...plan.removed].map(c=>String(c.id)):[],
      elements:(plan?.variant||variant).elements
    }).slice(0,2000);
  }

  function render(variant, base, template, prompt = '', warnings = [], guide) {
    if (typeof variant?.name !== 'string' || !variant.name.trim()) throw Error('response');
    const source = template.custom ? null : inspectTemplate(base, template);
    if(source && guide?.layout===template.id)variant=widgets.followSketch(variant,guide,source,prompt);
    const panel = hex(variant.panel);
    const frame = hex(variant.frame, mix(panel, [20, 20, 24], 0.28));
    let slots = hex(variant.slots);
    const outline = hex(variant.outline);
    const highlight = hex(variant.highlight);
    const accent = hex(variant.accent);
    const roofColor = hex(variant.roofColor, frame);
    const roofLight = hex(variant.roofLight, mix(roofColor, highlight, 0.5));
    const roofDark = hex(variant.roofDark, mix(roofColor, outline, 0.55));
    const material = materials.includes(variant.material) ? variant.material : 'smooth';
    const frameStyle = frameStyles.includes(variant.frameStyle) ? variant.frameStyle : 'bevel';
    const decoration = decorations.includes(variant.decoration) ? variant.decoration : 'plain';
    const roofStyle = roofStyles.includes(variant.roofStyle) ? variant.roofStyle : 'none';


    // Ensure slot interiors stay clearly recessed against the panel wall.
    const panelLum = luminance(panel);
    if (Math.abs(luminance(slots) - panelLum) < 24) {
      slots = panelLum >= luminance(outline) + 42 ? mix(slots, outline, 0.38) : mix(slots, highlight, 0.3);
    }

    const colors = { panel, frame, slots, outline, highlight, accent, roofColor, roofLight, roofDark };
    if (template.custom) {
      const canvas = new ImageData(template.width,template.height);
      widgets.preset(canvas,template,variant,widgets.painter(canvas,colors),colors,surfaceLight);
      compositeCustomArt(canvas,variant.art,0,0,{w:canvas.width,h:canvas.height},warnings);
      warnings.push(...widgets.paint(canvas,variant,template,colors,null,0,0,prompt));
      if (['banner','emoji'].includes(template.id) && !canvas.data.some((v,i)=>i%4===3 && v)) throw Error('Empty illustration');
      return canvas;
    }
    const slotShadow = mix(outline, slots, 0.18);
    const slotHighlight = mix(highlight, panel, 0.42);
    const frameLight = mix(frame, highlight, 0.58);
    const frameShadow = mix(frame, outline, 0.58);
    const wellDark = mix(outline, slots, 0.38);
    const plan = layoutEngine.plan(variant,source.groups,prompt);
    variant = plan.variant;
    const useSections = Boolean(variant.sections);
    const info = plan.removed.size
      ? inspectTemplate(base,template,layoutEngine.cleared(source,plan.removed)) : source;
    const { w, h, vis, edgeDist, isSlotWhite } = info;

    let topExt = roofStyle === 'none' ? clampInt(variant.topExt || 0, 0, 48) : clampInt(variant.topExt || 32, 22, 48);
    let sideExt = roofStyle === 'none' ? clampInt(variant.sideExt || 0, 0, 28) : clampInt(variant.sideExt ?? 12, 6, 28);
    const bottomExt = roofStyle === 'none' ? 0 : 2;
    if (!variant.art?.commands?.length && roofStyle === 'none') {
      topExt = 0;
      sideExt = 0;
    }

    if(plan.plate)topExt+=22;
    const maxDim = window.BurnStudioTexGen?.maxSize || 512;
    const fullW = Math.min(maxDim, w + sideExt * 2);
    const fullH = Math.min(maxDim, h + topExt + bottomExt);
    const ox = Math.floor((fullW - w) / 2);
    const oy = Math.max(0, fullH - h - bottomExt);

    const output = new ImageData(fullW, fullH);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sp = (y * w + x) * 4;
        const [r, g, b, alpha] = vis.data.subarray(sp, sp + 4);
        if (!alpha) continue;
        if (r !== g || r !== b) {
          setPixelSafe(output, ox + x, oy + y, [r, g, b, alpha]);
          continue;
        }
        const visIdx = y * w + x;
        const dist = edgeDist[visIdx];
        const isFrameZone = dist >= 1 && dist <= 4;
        const slotWhite = isSlotWhite[visIdx] === 1;

        let nextColor = null;
        let delta = 0;
        if (r === 0) {
          nextColor = outline;
        } else if (r === 55) {
          nextColor = slotShadow;
        } else if (r === 85) {
          nextColor = isFrameZone ? frameShadow : mix(outline, panel, 0.48);
        } else if (r === 139) {
          nextColor = slots;
          delta = Math.round(((y % 18) < 4) ? -6 : 0);
        } else if (r === 255) {
          nextColor = slotWhite ? slotHighlight : frameLight;
        } else if (r === 33) {
          nextColor = template.id === 'gamemode_switcher' ? panel : wellDark;
          delta = Math.round(surfaceLight(material, x, y, dist) * 0.45);
        } else if (r === 198) {
          if (isFrameZone) {
            const styled = frameOverlay(frameStyle, x, y, w, h, dist, colors);
            nextColor = styled || frame;
            delta = (material === 'wood' || material === 'planks_v' || material === 'stone' || material === 'metal')
              ? Math.round(surfaceLight(material, x, y, dist) * 0.42)
              : 0;
          } else {
            const deco = ornamentColor(decoration, x, y, w, h, dist, colors);
            if (deco) nextColor = deco;
            else {
              nextColor = panel;
              delta = surfaceLight(material, x, y, dist);
              if(y<variant.sketchPatternBottom && ((x+y)%18===0 || (x-y)%18===0))delta+=6;
            }
          }
        } else {
          setPixelSafe(output, ox + x, oy + y, [r, g, b, alpha]);
          continue;
        }

        setPixelSafe(output, ox + x, oy + y, delta ? offsetRgb(nextColor, delta) : nextColor);
      }
    }

    if (useSections) applySectionCompartments(output, info, ox, oy, colors);
    if (roofStyle !== 'none') drawRoof(output, ox, oy, w, topExt, sideExt, roofStyle, colors);
    drawMarks(variant.marks, ox, oy, colors, info, output);
    if (decoration === 'vines') drawVinesOnCorners(output, ox, oy, w, h, topExt, sideExt, outline, accent);
    if (decoration === 'lanterns') drawLanternsOnEaves(output, ox, oy, w, topExt, sideExt, outline, highlight, accent);
    compositeCustomArt(output, variant.art, ox, oy, info, warnings);
    warnings.push(...widgets.paint(output,variant,template,colors,info,ox,oy,prompt,plan));
    const pen = widgets.painter(output, colors);
    const {upper,lower} = source.groups;
    const split = lower.length ? Math.min(...lower.map(c=>c.y))-7 : h;
    if (plan.darkInventory) {
      // Rebuild each bevel from detected vanilla geometry after opaque model layers.
      pen.rect(ox+2,oy+split,w-4,h-split-2,[19,19,24]);
      for (const cell of lower) {
        const x=ox+cell.x,y=oy+cell.y,n=cell.size;
        pen.rect(x,y,n,n,[69,66,59]);
        pen.rect(x,y,n-1,n-1,[3,3,6]);
        pen.rect(x+1,y+1,n-2,n-2,[10,10,14]);
      }
    }
    if (plan.plate) pen.plaque(plan.title, plan.titleStyle, oy);
    if (upper.length && /цепоч|chain\b/i.test(prompt) && /золот|gold/i.test(prompt) && !/без цепоч|no chain/i.test(prompt)) {
      const gems = [];
      for(const [re,c] of [[/алмаз|diamond/i,[44,216,240]],[/изумруд|emerald/i,[24,191,106]],
          [/незерит|netherite/i,[98,78,99]],[/золот|gold/i,[245,173,39]]]) if(re.test(prompt))gems.push(c);
      const gold=[219,151,35],shade=[105,61,17],shine=[255,228,133];
      const y1=Math.min(...upper.map(c=>c.y))-6, y2=Math.max(...upper.map(c=>c.y+c.size))+3;
      const link=(x,y,i,vertical)=>{
        x+=ox;y+=oy;
        const put=(u,v,c)=>pen.dot(x+(vertical?v:u),y+(vertical?u:v),c);
        put(0,-1,i%4?shine:shade);put(0,0,i%4===2?shade:gold);put(0,1,shade);
      };
      const gem=(x,y,i)=>{
        const c=gems[i%gems.length];
        for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++){
          const d=Math.abs(u)+Math.abs(v);
          if(d<=3)pen.dot(ox+x+u,oy+y+v,d===3?[39,25,26]:u===-1&&v===-1?[247,255,255]:
            v===2||u===2?c.map(k=>k>>1):c);
        }
      };
      if(y1>=3 && y2<split && Math.min(...upper.map(c=>c.x))>=6){
        for(const y of [y1,y2]){
          for(let x=3;x<w-3;x++) link(x,y,x,false);
          for(let x=16;x<w-6;x+=24)gem(x,y,(x-16)/24+(y===y1?0:1));
        }
        for(const x of [3,w-4]){
          for(let y=y1;y<=y2;y++)link(x,y,y,true);
          for(let y=y1+9;y<y2-3;y+=16)gem(x,y,(y-y1-9)/16+(x===3?0:1));
        }
      }
    }
    return output;
  }

  const autoSchema = {
    ...schema, required: ['layoutId',...schema.required],
    properties:{layoutId:{type:'string',enum:templates.map(t=>t.id)},...schema.properties}
  };
  const autoInstructions = customInstructions + '\n' + layoutEngine.instructions +
    '\nAUTO LAYOUT. The following rule overrides the sample JSON. Return a root "layoutId" alongside message and variants. Choose one layout for all variants. Default to custom: a blank 192x160 surface, no player preview, crafting or inventory. Build the actual requested elements; never add placeholder panels. Use a preset only if the task calls for its structure. For vanilla containers preserve slots unless the user asks for changes. Choose from:\n' +
    templates.map(t=>t.id+' ('+t.en+', '+t.viewWidth+'x'+t.viewHeight+') '+(t.directions||'')).join('\n');

  function resolveAuto(text,thread){
    const sketch=thread.attachments.find(a=>a.kind==='sketch');
    const prior=thread.entries.slice().reverse().find(e=>e.kind==='gui'&&e.variants?.length)?.variants[0];
    if(sketch?.layoutId)return layout(sketch.layoutId)||auto;
    if(/без (?:макета|шаблона)|с нуля|free layout|from scratch/i.test(text))return layout('custom');
    if(/инвентар[ьяе] игрока|player inventory/i.test(text))return layout('inventory');
    if(/раздатчик|dispenser/i.test(text))return layout('dispenser');
    if(/двойн.{0,6}сундук|double chest/i.test(text))return layout('generic_54');
    if(/сундук|single chest/i.test(text))return layout('chest');
    if(/верстак|crafting table/i.test(text))return layout('crafting_table');
    if(/(?:убер|замен|удал|скро|remove|replace).{0,40}(?:превью игрока|player preview)/i.test(text))return layout('inventory');
    if(!prior && sketch && /черн.{0,12}(?:квадрат|окн|прямоугольник)|black (?:box|square)/i.test(text.replaceAll('ё','е')))return layout('inventory');
    if(prior && (sketch || /^(убер|замен|добав|поменя|передел|остав|измени|remove|replace|add |change )/i.test(text)))
      return layout(prior.layoutId)||auto;
    if(!/меню|панел|интерфейс|menu|panel|slots?|слот/iu.test(text)){
      if(/эмод[зж]и|смайл|\bemoji\b|\bemote\b/iu.test(text))return layout('emoji');
      if(/баннер|\bbanner\b/iu.test(text))return layout('banner');
    }
    if(/секци|раздел[аоы]|sections?|profile panel|профил[ья]|панел|\bpanel\b/iu.test(text))return layout('custom');
    return auto;
  }

  window.BurnStudioTexGenGui = {
    auto, autoSchema, autoInstructions, resolveAuto,
    categories, templates, featuredRefIds, layout, label, refSrc, references, matchReferences,
    paintPreview, templatePreview, extractVisibleBase, sketchNotes, sketchGuide, inspectTemplate, promptGeometryNotes, schema, instructions, customInstructions, summary, render
  };
})();
