const picker=document.querySelector('#picker'),drop=document.querySelector('#drop'),filesBox=document.querySelector('#files'),empty=document.querySelector('#empty'),count=document.querySelector('#count'),format=document.querySelector('#format'),convertBtn=document.querySelector('#convert'),status=document.querySelector('#status');
const folderList=document.querySelector('#folderList'),newFolderBtn=document.querySelector('#newFolder');
let items=[],folders=[],currentFolder='root',chosen=null,id=Date.now(),folderId=Date.now()+1,db;
const DB_NAME='NovaMarketArchivos',STORE='archivos',FOLDER_STORE='carpetas';
const size=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB';
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,2);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:'id'});if(!d.objectStoreNames.contains(FOLDER_STORE))d.createObjectStore(FOLDER_STORE,{keyPath:'id'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function transaction(storeName,mode,fn){return new Promise((resolve,reject)=>{const tx=db.transaction(storeName,mode),s=tx.objectStore(storeName),req=fn(s);tx.oncomplete=()=>resolve(req?.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
async function saveFile(item){await transaction(STORE,'readwrite',s=>s.put({id:item.id,name:item.file.name,type:item.file.type,size:item.file.size,lastModified:item.file.lastModified,blob:item.file,folderId:item.folderId||'root'}))}
async function loadFiles(){try{db=await openDB();const [rows,dirs]=await Promise.all([transaction(STORE,'readonly',s=>s.getAll()),transaction(FOLDER_STORE,'readonly',s=>s.getAll())]);folders=dirs;items=rows.map(x=>({id:x.id,file:new File([x.blob],x.name,{type:x.type,lastModified:x.lastModified}),folderId:x.folderId||'root'}));renderFolders();render();status.textContent='Tus archivos y carpetas guardados están disponibles en este dispositivo.'}catch(e){status.textContent='No se pudo activar el almacenamiento local.';render()}}
async function add(fs){for(const file of [...fs]){const item={id:++id,file,folderId:currentFolder==='all'?'root':currentFolder};items.push(item);try{await saveFile(item)}catch(e){status.textContent='No se pudo guardar '+file.name+'. Puede que no haya espacio.'}}renderFolders();render()}
picker.onchange=e=>{add(e.target.files);picker.value=''};
['dragover','dragenter'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('over')}));
drop.ondrop=e=>add(e.dataTransfer.files);
function download(blob,name){let u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function renderFolders(){
  folderList.innerHTML='';
  folderList.append(folderButton('root','📂','Sin carpeta',items.filter(x=>x.folderId==='root').length));
  folderList.append(folderButton('all','📁','Todos los archivos',items.length));
  folders.forEach(f=>{
    const entry=document.createElement('div');entry.className='folder-entry';
    entry.append(folderButton(f.id,'📁',f.name,items.filter(x=>x.folderId===f.id).length));
    const del=document.createElement('button');del.type='button';del.className='delete-folder';del.textContent='Eliminar carpeta';
    del.onclick=()=>deleteFolder(f.id,f.name);
    entry.append(del);folderList.append(entry);
  });
  document.querySelector('#folderCaption').textContent=currentFolder==='all'?'Mostrando todos los archivos':currentFolder==='root'?'Mostrando archivos sin carpeta':'Carpeta: '+(folders.find(f=>f.id===currentFolder)?.name||'Carpeta');
}
async function deleteFolder(folderKey,name){
  if(!confirm('¿Eliminar la carpeta "'+name+'"? Los archivos que contiene se conservarán en "Sin carpeta".'))return;
  const affected=items.filter(x=>x.folderId===folderKey);
  for(const item of affected){item.folderId='root';await saveFile(item)}
  folders=folders.filter(f=>f.id!==folderKey);
  await transaction(FOLDER_STORE,'readwrite',s=>s.delete(folderKey));
  if(currentFolder===folderKey)currentFolder='root';
  chosen=null;select(null);renderFolders();render();
  status.textContent='Carpeta eliminada. Sus archivos se conservaron en "Sin carpeta".';
}
function folderButton(id,emoji,name,n){
  let b=document.createElement('button');b.className='folder-chip'+(currentFolder===id?' active':'');b.type='button';
  b.innerHTML=`<span>${emoji}</span><b></b><small></small>`;
  b.querySelector('b').textContent=name;b.querySelector('small').textContent=n+' archivos';
  b.onclick=()=>{currentFolder=id;chosen=null;select(null);renderFolders();render()};
  return b
}
newFolderBtn.onclick=async()=>{let name=prompt('Nombre de la nueva carpeta:');if(!name||!name.trim())return;name=name.trim();if(folders.some(f=>f.name.toLowerCase()===name.toLowerCase())){alert('Ya existe una carpeta con ese nombre.');return}const folder={id:'folder-'+(++folderId),name};folders.push(folder);await transaction(FOLDER_STORE,'readwrite',s=>s.put(folder));currentFolder=folder.id;renderFolders();render();status.textContent='Carpeta creada. Los próximos archivos que cargues se guardarán aquí.'};
function render(){let q=document.querySelector('#search').value.toLowerCase();filesBox.innerHTML='';let shown=items.filter(x=>(currentFolder==='all'||x.folderId===currentFolder)&&x.file.name.toLowerCase().includes(q));empty.style.display=shown.length?'none':'grid';count.textContent=shown.length;shown.forEach(x=>{let f=x.file,row=document.createElement('div');row.className='file';let ico=document.createElement('div');ico.className='ico';ico.textContent=f.type.startsWith('image/')?'🖼️':f.type.startsWith('audio/')?'🎵':f.type.startsWith('video/')?'🎬':f.name.toLowerCase().endsWith('.pdf')?'📕':'📄';let meta=document.createElement('div');meta.className='meta';let b=document.createElement('b');b.textContent=f.name;let sm=document.createElement('small');sm.textContent=(f.type||'Tipo no identificado')+' · '+size(f.size);meta.append(b,sm);let act=document.createElement('div');act.className='actions';let d=document.createElement('button');d.className='dl';d.textContent='Descargar';d.onclick=()=>download(f,f.name);let c=document.createElement('button');c.textContent=chosen===x.id?'Seleccionado':'Convertir';c.onclick=()=>select(x.id);let move=document.createElement('select');move.className='move-select';move.setAttribute('aria-label','Mover a carpeta');[['root','Sin carpeta'],...folders.map(v=>[v.id,v.name])].forEach(([v,n])=>move.add(new Option('Mover: '+n,v)));move.value=x.folderId;move.onchange=async()=>{x.folderId=move.value;await saveFile(x);renderFolders();render()};let r=document.createElement('button');r.textContent='Eliminar';r.onclick=async()=>{items=items.filter(y=>y.id!==x.id);await transaction(STORE,'readwrite',s=>s.delete(x.id));if(chosen===x.id)select(null);renderFolders();render()};act.append(d,c,move,r);row.append(ico,meta,act);filesBox.append(row)})}
function select(n){chosen=n;let x=items.find(y=>y.id===n);format.innerHTML='';if(!x){format.disabled=convertBtn.disabled=true;format.add(new Option('Seleccioná un archivo',''));return}let f=x.file,ext=f.name.split('.').pop().toLowerCase(),opts=f.type.startsWith('image/')?[['png','PNG'],['jpeg','JPG'],['webp','WebP']]:['txt','csv','json','html','md'].includes(ext)||f.type.startsWith('text/')?[['txt','TXT'],['html','HTML'],['json','JSON']]:[['original','Formato original']];opts.forEach(o=>format.add(new Option(o[1],o[0])));format.disabled=convertBtn.disabled=false}
function esc(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
convertBtn.onclick=async()=>{let x=items.find(y=>y.id===chosen);if(!x)return;let f=x.file,k=format.value,ext=f.name.split('.').pop().toLowerCase();try{if(k==='original'){download(f,f.name);status.textContent='Archivo original descargado.';return}if(['png','jpeg','webp'].includes(k)){let img=await createImageBitmap(f),c=document.createElement('canvas');c.width=img.width;c.height=img.height;let ctx=c.getContext('2d');if(k==='jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height)}ctx.drawImage(img,0,0);let blob=await new Promise(res=>c.toBlob(res,'image/'+k,.92));if(!blob)throw Error('No se pudo convertir la imagen');download(blob,f.name.replace(/\.[^.]+$/,'')+'.'+(k==='jpeg'?'jpg':k));img.close();status.textContent='Imagen convertida y descargada.';return}let t=await f.text(),out=t,mime='text/plain;charset=utf-8';if(k==='json'){if(ext==='json')out=JSON.stringify(JSON.parse(t),null,2);else if(ext==='csv'){let [head,...rows]=t.trim().split(/\r?\n/),keys=head.split(',');out=JSON.stringify(rows.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[keys[i],v]))),null,2)}else out=JSON.stringify({contenido:t},null,2);mime='application/json'}if(k==='html'){out='<!doctype html><meta charset="utf-8"><pre>'+esc(t)+'</pre>';mime='text/html'}download(new Blob([out],{type:mime}),f.name.replace(/\.[^.]+$/,'')+'.'+k);status.textContent='Archivo convertido y descargado.'}catch(e){status.textContent='No se pudo convertir: '+e.message}};
document.querySelector('#search').oninput=render;
document.querySelector('#clear').onclick=async()=>{if(!confirm('¿Eliminar todos los archivos guardados? Las carpetas se conservarán.'))return;items=[];chosen=null;await transaction(STORE,'readwrite',s=>s.clear());select(null);renderFolders();render();status.textContent='Se eliminaron todos los archivos.'};
loadFiles();
