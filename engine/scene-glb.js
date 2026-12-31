// glTF 2.0 binary, Y up. One Minecraft block is one metre.
// Keep joint frames rigid and bake non-uniform scales into the local vertices.
(() => {
  'use strict';
  const zero = [0,0,0], identity = [[1,0,0],[0,1,0],[0,0,1]];
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub = (a,b) => a.map((n,i)=>n-b[i]);
  const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
  const unit = a => { const length=Math.hypot(...a)||1; return a.map(n=>n/length); };
  const rotateInto = (frame,v) => frame.axes.map(axis=>dot(axis,v));
  const local = (frame,p) => rotateInto(frame,sub(p,frame.center)).map(n=>n/16);
  const title = id => String(id).replace(/^minecraft:/,'').replace(/([a-z])([A-Z])/g,'$1 $2')
    .replace(/[_-]/g,' ').replace(/\b[a-z]/g,s=>s.toUpperCase());
  const align = n => Math.ceil(n/4)*4;

  async function encodeScene(scene, size, name) {
    const doc = {
      asset:{version:'2.0',generator:'BurnStudio Scene Creator'},scene:0,
      scenes:[{name,nodes:[]}], nodes:[], meshes:[], materials:[], textures:[], images:[],
      samplers:[{magFilter:9728,minFilter:9728,wrapS:33071,wrapT:33071}],
      accessors:[],bufferViews:[],buffers:[],cameras:[]
    };
    const chunks=[], textures=new Map(), materials=new Map(), groups=new Map();
    let length=0;
    function buffer(bytes,target) {
      const index=doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:bytes.byteLength,target})-1;
      chunks.push(new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength));
      length+=align(bytes.byteLength);
      if(length>256*1024*1024)throw Error('GLB > 256 MB');
      return index;
    }
    function accessor(data,type,components,min,max) {
      const floats=data instanceof Float32Array;
      const componentType=floats?5126:data instanceof Uint16Array?5123:5125;
      return doc.accessors.push({bufferView:buffer(data,floats?34962:34963),
        componentType,count:data.length/components,type,min,max})-1;
    }
    function node(label,parent,center=zero,axes=identity,extras) {
      const json={name:label,extras};
      if(parent){
        json.matrix=[...axes.flatMap(axis=>[...rotateInto(parent,axis),0]),...local(parent,center),1];
      }
      const id=doc.nodes.push(json)-1;
      (parent?(parent.json.children??=[]):doc.scenes[0].nodes).push(id);
      return {id,json,center,axes};
    }
    function group(key) {
      if(!groups.has(key))groups.set(key,node(key,null));
      return groups.get(key);
    }
    function material(image,label,alphaMode) {
      if(!textures.has(image)){
        const source=doc.images.push({name:label,mimeType:'image/png'})-1;
        textures.set(image,doc.textures.push({name:label,sampler:0,source})-1);
      }
      const index=textures.get(image),key=index+'/'+alphaMode;
      if(!materials.has(key)){
        materials.set(key,doc.materials.push({
          name:label+' · '+alphaMode,alphaMode,doubleSided:true,
          ...(alphaMode==='MASK'?{alphaCutoff:0.25}:{}),
          pbrMetallicRoughness:{baseColorTexture:{index},metallicFactor:0,roughnessFactor:0.85}
        })-1);
      }
      return materials.get(key);
    }

    // Split UV seams and hard edges, but share the two triangles of each face.
    function geometry(frame,vertices,point,normal,materialId) {
      if(!vertices.length)return;
      const positions=[],normals=[],uv=[],indices=[],unique=new Map();
      const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
      for(let i=0;i<vertices.length;i+=8){
        const p=local(frame,point([vertices[i],vertices[i+1],vertices[i+2]]));
        const n=unit(rotateInto(frame,normal([vertices[i+3],vertices[i+4],vertices[i+5]])));
        const u=vertices[i+6],v=vertices[i+7];
        const key=[...p,...n,u,v].join();
        if(!unique.has(key)){
          unique.set(key,positions.length/3);
          positions.push(...p);normals.push(...n);uv.push(u,v);
          for(let a=0;a<3;a++){
            min[a]=Math.min(min[a],Math.fround(p[a]));
            max[a]=Math.max(max[a],Math.fround(p[a]));
          }
        }
        indices.push(unique.get(key));
      }
      for(let i=0;i<indices.length;i+=3){
        const [a,b,c]=indices.slice(i,i+3).map(k=>positions.slice(k*3,k*3+3));
        const j=indices[i]*3;
        if(dot(cross(sub(b,a),sub(c,a)),normals.slice(j,j+3))<0)
          [indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
      }
      const attributes={
        POSITION:accessor(new Float32Array(positions),'VEC3',3,min,max),
        NORMAL:accessor(new Float32Array(normals),'VEC3',3),
        TEXCOORD_0:accessor(new Float32Array(uv),'VEC2',2)
      };
      const indexData=unique.size<65535?new Uint16Array(indices):new Uint32Array(indices);
      frame.json.mesh??=doc.meshes.push({name:frame.json.name,primitives:[]})-1;
      doc.meshes[frame.json.mesh].primitives.push({attributes,indices:accessor(indexData,'SCALAR',1),material:materialId});
    }
    let root,parts,current,model,mob;
    const blockMeshes=new Map();
    const capture={
      character(ch,center,axes) {
        const label=ch.name || 'Player';
        root=node(label+' #'+ch.id,group('Characters'),center,axes,{characterId:ch.id});
        parts=new Map();
      },
      limb(part,center,axes,verts,point,normal,skin,overlay) {
        const label=root.json.name+' / '+title(part.id);
        if(!parts.has(part.id))parts.set(part.id,node(label,parts.get(part.parent)||root,center,axes));
        const parent=parts.get(part.id);
        const frame=overlay?node(label+' / Outer',parent,center,axes):parent;
        geometry(frame,verts,point,normal,material(skin,root.json.name+' Skin',overlay?'MASK':'OPAQUE'));
      },
      mob(instance,definition) {
        mob=instance;model=definition;parts=new Map();
      },
      part(id,center,axes) {
        if(id==='root'){
          const category=mob.model.startsWith('item:')?'Items':model.imported?'Models':'Mobs';
          root=node(scene.mobName(mob.model)+' #'+mob.id,group(category),center,axes,{model:mob.model,instanceId:mob.id});
          current=root;
        }else{
          const part=model.parts.find(p=>p.id===id);
          const label=part?.name || title(id);
          current=node(root.json.name+' / '+label,parts.get(part?.parent)||root,center,axes);
        }
        parts.set(id,current);
      },
      surface(vertices,point,normal,image,alpha) {
        geometry(current,vertices,point,normal,material(image,model.imported?root.json.name:'Mob Atlas',alpha));
      },
      block(block,frame,image,vertices) {
        const label=title(block.id)+' ['+block.cell.join(', ')+']';
        const obj=node(label,group('Blocks'),frame.pivot,frame.localAxes,{blockId:block.id,cell:block.cell});
        const mat=material(image,'Block Atlas','MASK');
        // Share binary buffers, but give each block a unique mesh for independent edits.
        const key=block.transform?null:mat+':'+block.id+':'+vertices.map((v,i)=>i%8<3?v-frame.pivot[i%8]:v).join();
        if(key && blockMeshes.has(key)){
          const {primitives}=doc.meshes[blockMeshes.get(key)];
          obj.json.mesh=doc.meshes.push({name:label,primitives})-1;
        }else {
          geometry(obj,vertices,v=>v,v=>v,mat);
          if(key)blockMeshes.set(key,obj.json.mesh);
        }
      }
    };
    const cam=window.BurnStudioSceneRenderer.captureGeometry(scene,size,capture);
    const yfov=2*Math.atan(Math.tan(cam.fov*Math.PI/360)/(scene.crop?.zoom||1));
    const ymag=cam.distance*Math.tan(yfov/2)/16;
    const camera=node('Export Camera',group('Cameras'),cam.eye,[cam.right,cam.up,cam.forward.map(v=>-v)],
      {width:size.width,height:size.height,offsetX:scene.crop?.offsetX||0,offsetY:scene.crop?.offsetY||0});
    const range={znear:0.5/16,zfar:800/16};
    camera.json.camera=doc.cameras.push({name:camera.json.name,...(cam.ortho?
      {type:'orthographic',orthographic:{xmag:ymag*cam.aspect,ymag,...range}}:
      {type:'perspective',perspective:{aspectRatio:cam.aspect,yfov,...range}})})-1;
    if(!doc.meshes.length)throw Error(scene.emptyMessage);
    for(const [image,index] of textures){
      const canvas=document.createElement('canvas');
      canvas.width=image.width;canvas.height=image.height;
      const ctx=canvas.getContext('2d');
      if(image instanceof ImageData)ctx.putImageData(image,0,0);
      else ctx.drawImage(image,0,0);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      doc.images[index].bufferView=buffer(new Uint8Array(await blob.arrayBuffer()));
    }
    doc.buffers.push({byteLength:length});
    const json=new TextEncoder().encode(JSON.stringify(doc)), padded=align(json.length);
    if(28+padded+length>256*1024*1024)throw Error('GLB > 256 MB');
    const bytes=new Uint8Array(28+padded+length),header=new DataView(bytes.buffer);
    const u32=(offset,n)=>header.setUint32(offset,n,true);
    u32(0,0x46546c67);u32(4,2);u32(8,bytes.length);
    u32(12,padded);u32(16,0x4e4f534a);
    bytes.fill(32,20,20+padded);bytes.set(json,20);
    u32(20+padded,length);u32(24+padded,0x004e4942);
    let offset=28+padded;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=align(chunk.byteLength);}
    return bytes;
  }
  window.BurnStudioSceneGLB={encodeScene};
})();

