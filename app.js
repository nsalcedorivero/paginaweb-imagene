(() => {
"use strict";
const $ = s => document.querySelector(s);
const OPENVERSE = "https://api.openverse.org/v1/images/";
const TEXT_API = "https://text.pollinations.ai/";
const IMAGE_API = "https://image.pollinations.ai/prompt/";
const state = {page:1,pages:1,query:"",effective:"",loading:false,token:0,current:null};
const sizes = {square:[1024,1024],wide:[1344,768],tall:[768,1344]};
const styles = {photo:"photorealistic, natural light, high detail",illustration:"digital illustration, clean shapes, vibrant colors",watercolor:"watercolor painting, soft washes, paper texture",render3d:"3D render, soft studio lighting, high detail",minimal:"minimalist flat design, simple shapes, limited color palette"};
let toastTimer;

function status(id,msg,error=false){const node=$(id);node.textContent=msg;node.classList.toggle("error",error)}
function toast(msg){const n=$("#toast");n.textContent=msg;n.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.hidden=true,2400)}
function clean(s){return String(s||"").trim().replace(/^["'“«`]+|["'”»`]+$/g,"").split("\n")[0].slice(0,400)}
async function request(url,options={},timeout=20000){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);try{return await fetch(url,{...options,signal:controller.signal})}finally{clearTimeout(timer)}}
async function improveText(task,text){const instruction=task==="search"?"Convert this image search into 2 to 5 concise English keywords, no quotes. Return only the keywords: ":"Rewrite this idea as a detailed image-generation prompt in English, describing subject, composition, lighting and style, maximum 40 words. Return only the prompt: ";const r=await request(TEXT_API+encodeURIComponent(instruction+text)+"?model=openai",{},25000);if(!r.ok)throw Error("El servicio de IA no está disponible ahora.");return clean(await r.text())}
function licenseLabel(r){const l=(r.license||"").toLowerCase();if(l==="cc0")return "CC0 · Creative Commons";if(l==="pdm")return "Dominio público";return ("Creative Commons "+l.toUpperCase()+" "+(r.license_version||"")).trim()}
function card(item,target){const figure=document.createElement("figure");figure.className="card";const button=document.createElement("button");button.className="thumb";button.type="button";button.setAttribute("aria-label","Ver "+item.title);const img=new Image();img.loading="lazy";img.decoding="async";img.src=item.thumb;img.alt=item.title;img.onerror=()=>figure.remove();button.append(img);button.addEventListener("click",()=>openViewer(item));const cap=document.createElement("figcaption");cap.className="caption";const title=document.createElement("strong");title.textContent=item.title;const sub=document.createElement("small");sub.textContent=item.ai?"Creada con IA":item.author+" · "+item.license;cap.append(title,sub);figure.append(button,cap);$(target).prepend(figure)}
function openViewer(item){state.current=item;$("#viewImg").src=item.full;$("#viewImg").alt=item.title;$("#viewTitle").textContent=item.title;$("#viewAuthor").textContent=item.ai?"Imagen creada con inteligencia artificial":"Autor: "+item.author;const lic=$("#viewLicense");lic.textContent=item.license;if(item.licenseUrl){lic.href=item.licenseUrl;lic.hidden=false}else{lic.removeAttribute("href");lic.hidden=true}$("#viewSource").textContent="Fuente: "+item.source;$("#openOriginal").href=item.full;const source=$("#sourcePage");source.hidden=!item.landing;if(item.landing)source.href=item.landing;$("#downloadImage").hidden=!item.ai;$("#copyCredit").hidden=item.ai;$("#viewer").showModal()}
$("#closeViewer").addEventListener("click",()=>$("#viewer").close());$("#viewer").addEventListener("click",e=>{if(e.target===$("#viewer"))$("#viewer").close()});$("#viewer").addEventListener("close",()=>$("#viewImg").removeAttribute("src"));
$("#copyCredit").addEventListener("click",async()=>{const i=state.current;if(!i)return;const credit=i.attribution||`"${i.title}" por ${i.author}. Licencia: ${i.license}. Fuente: ${i.landing||i.full}`;try{await navigator.clipboard.writeText(credit);toast("Atribución copiada")}catch{toast("No fue posible copiar la atribución")}});
$("#downloadImage").addEventListener("click",async()=>{const i=state.current;if(!i)return;try{const r=await request(i.full,{},60000);if(!r.ok)throw Error();const blob=await r.blob();const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="contacto-imagen.png";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}catch{window.open(i.full,"_blank","noopener")}});

function selectTab(create){
  $("#panelSearch").hidden=create;
  $("#panelCreate").hidden=!create;
  $("#tabSearch").setAttribute("aria-selected",String(!create));
  $("#tabCreate").setAttribute("aria-selected",String(create));
  $("#tabSearch").tabIndex=create?-1:0;
  $("#tabCreate").tabIndex=create?0:-1;
}
$("#tabSearch").addEventListener("click",()=>selectTab(false));
$("#tabCreate").addEventListener("click",()=>selectTab(true));
document.querySelectorAll('[role="tab"]').forEach((tab,index,all)=>{
  tab.addEventListener("keydown",event=>{
    if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
    event.preventDefault();
    let next=index;
    if(event.key==="ArrowRight")next=(index+1)%all.length;
    if(event.key==="ArrowLeft")next=(index-1+all.length)%all.length;
    if(event.key==="Home")next=0;
    if(event.key==="End")next=all.length-1;
    all[next].focus();
    all[next].click();
  });
});

async function search(reset=true,skipAI=false){if(state.loading)return;const token=++state.token;if(reset){state.query=$("#query").value.trim();if(!state.query)return;state.page=1;state.effective=state.query;$("#results").replaceChildren();$("#moreWrap").hidden=true;$("#smartNote").hidden=true;status("#searchStatus","Buscando imágenes...")}else{state.page++;$("#moreBtn").disabled=true}state.loading=true;
try{if(reset&&$("#smartSearch").checked&&!skipAI){try{const optimized=await improveText("search",state.query);if(token!==state.token)return;if(optimized)state.effective=optimized;if(optimized&&optimized.toLowerCase()!==state.query.toLowerCase()){const note=$("#smartNote");note.textContent="Búsqueda optimizada: "+optimized+" · ";const btn=document.createElement("button");btn.className="btn";btn.textContent="Usar texto original";btn.addEventListener("click",()=>search(true,true));note.append(btn);note.hidden=false}}catch{}}
const p=new URLSearchParams({q:state.effective,page:String(state.page),page_size:"20",mature:"false"});for(const [id,key] of [["category","category"],["aspect","aspect_ratio"],["usage","license_type"]])if($( "#"+id).value)p.set(key,$("#"+id).value);
const r=await request(OPENVERSE+"?"+p.toString(),{headers:{Accept:"application/json"}},18000);if(token!==state.token)return;if(!r.ok){
  if(r.status===429)throw Error("Openverse recibió demasiadas solicitudes (429). Espera un minuto y vuelve a intentar.");
  if(r.status===400)throw Error("Openverse rechazó algún filtro de búsqueda (400). Quita los filtros e inténtalo de nuevo.");
  if(r.status===401||r.status===403)throw Error("Openverse no autorizó la consulta ("+r.status+"). Inténtalo más tarde.");
  throw Error("El buscador respondió con el error "+r.status+". Comprueba tu conexión e inténtalo de nuevo.");
}const data=await r.json();const items=data.results||[];items.forEach(x=>card({title:x.title||"Imagen sin título",author:x.creator||"Autor desconocido",thumb:x.thumbnail||x.url,full:x.url,landing:x.foreign_landing_url,license:licenseLabel(x),licenseUrl:x.license_url,source:x.source||x.provider||"Openverse",attribution:x.attribution,ai:false},"#results"));state.pages=data.page_count||1;status("#searchStatus",items.length?`${Number(data.result_count||items.length).toLocaleString("es-CO")} resultados para “${state.effective}”.`:"No encontramos imágenes. Prueba otra búsqueda o cambia los filtros.");$("#moreWrap").hidden=!(items.length&&state.page<state.pages)
}catch(err){if(token!==state.token)return;status("#searchStatus",err.name==="AbortError"?"La búsqueda tardó demasiado. Inténtalo otra vez.":(err instanceof TypeError?"No se pudo conectar con Openverse. Revisa tu internet o inténtalo desde otro navegador.":err.message),true);if(!reset)state.page=Math.max(1,state.page-1)}finally{if(token===state.token){state.loading=false;$("#moreBtn").disabled=false}}}
$("#searchForm").addEventListener("submit",e=>{e.preventDefault();search(true)});$("#moreBtn").addEventListener("click",()=>search(false));["category","aspect","usage"].forEach(id=>$("#"+id).addEventListener("change",()=>{if($("#query").value.trim())search(true)}));document.querySelectorAll(".chip").forEach(b=>b.addEventListener("click",()=>{$("#query").value=b.textContent;search(true)}));

function remember(text){let list=[];try{list=JSON.parse(localStorage.getItem("contacto.recent")||"[]")}catch{}list=[text,...list.filter(x=>x!==text)].slice(0,5);try{localStorage.setItem("contacto.recent",JSON.stringify(list))}catch{}renderRecent()}
function renderRecent(){let list=[];try{list=JSON.parse(localStorage.getItem("contacto.recent")||"[]")}catch{}const box=$("#recent");box.replaceChildren();box.hidden=!list.length;if(!list.length)return;const label=document.createElement("span");label.className="hint";label.textContent="Ideas recientes:";box.append(label);list.forEach(t=>{const b=document.createElement("button");b.type="button";b.textContent=t;b.addEventListener("click",()=>$("#prompt").value=t);box.append(b)})}
renderRecent();
let stopGeneration = false;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function loadGeneratedImage(url, timeoutMs=120000){
  await new Promise((resolve,reject)=>{
    const img = new Image();
    const timer = setTimeout(()=>reject(new Error("Tiempo de espera agotado")),timeoutMs);
    img.onload = ()=>{clearTimeout(timer);resolve()};
    img.onerror = ()=>{clearTimeout(timer);reject(new Error("El proveedor no pudo cargar la imagen"))};
    img.src = url;
  });
}

async function createImages(){
  const prompt = $("#prompt").value.trim();
  if(!prompt){$("#prompt").focus();status("#genStatus","Escribe una descripción para comenzar.",true);return}
  const btn=$("#generateBtn"), improve=$("#improveBtn"), stop=$("#stopBtn");
  const aspect=$("#genAspect").value, [w,h]=sizes[aspect];
  const n=Math.min(1000,Math.max(1,parseInt($("#count").value,10)||1));
  const style=styles[$("#style").value]||"";
  const full=style?prompt+", "+style:prompt;
  let next=0, ok=0, failed=0;
  stopGeneration=false;
  remember(prompt);
  btn.disabled=true; improve.disabled=true; stop.hidden=false; stop.disabled=false;
  btn.textContent="Generando lote...";
  status("#genStatus",`Preparando ${n.toLocaleString("es-CO")} imágenes. Se procesarán de dos en dos...`);

  stop.onclick=()=>{
    stopGeneration=true;
    stop.disabled=true;
    stop.textContent="Deteniendo...";
    status("#genStatus",`Deteniendo la cola. Se terminarán las solicitudes que ya están en curso...`);
  };

  async function worker(){
    while(!stopGeneration){
      const index=next++;
      if(index>=n)return;
      const seed=Math.floor(Math.random()*1e9);
      const url=IMAGE_API+encodeURIComponent(full)+`?width=${w}&height=${h}&seed=${seed}&nologo=true&model=flux`;
      try{
        await loadGeneratedImage(url);
        if(!stopGeneration || index < next){
          card({title:`${prompt} · ${index+1}`,author:"IA",thumb:url,full:url,landing:null,license:"Generada con IA",licenseUrl:null,source:"Pollinations",ai:true},"#generated");
          ok++;
        }
      }catch(error){
        failed++;
      }
      const done=ok+failed;
      status("#genStatus",`Progreso: ${done.toLocaleString("es-CO")} / ${n.toLocaleString("es-CO")} · Correctas: ${ok.toLocaleString("es-CO")} · Fallidas: ${failed.toLocaleString("es-CO")}`);
      // Pequeña pausa para no saturar el navegador ni el servicio externo.
      if(!stopGeneration) await sleep(500);
    }
  }

  try{
    const workers=Array.from({length:Math.min(2,n)},()=>worker());
    await Promise.all(workers);
    const done=ok+failed;
    if(stopGeneration){
      status("#genStatus",`Generación detenida. Se crearon ${ok} imágenes y fallaron ${failed}. Puedes iniciar otro lote cuando quieras.`);
    }else if(ok){
      status("#genStatus",`Lote terminado: ${ok} imágenes creadas${failed?` y ${failed} fallidas`:""}. Puedes iniciar otro lote.`);
    }else{
      status("#genStatus","No fue posible generar imágenes. El servicio puede estar temporalmente limitado; inténtalo más tarde.",true);
    }
  }finally{
    btn.disabled=false; improve.disabled=false; stop.hidden=true; stop.disabled=false;
    stop.textContent="Detener generación"; btn.textContent="Generar lote →";
  }
}
$("#generateBtn").addEventListener("click",createImages);
$("#improveBtn").addEventListener("click",async()=>{const value=$("#prompt").value.trim();if(!value){status("#genStatus","Escribe primero una idea para mejorarla.");return}const b=$("#improveBtn");b.disabled=true;b.textContent="Mejorando...";try{const result=await improveText("prompt",value);if(result)$("#prompt").value=result;status("#genStatus","Descripción mejorada. Puedes editarla antes de generar.")}catch(e){status("#genStatus",e.message||"No se pudo mejorar el texto.",true)}finally{b.disabled=false;b.textContent="✦ Mejorar descripción"}});
$("#prompt").addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();createImages()}});
document.addEventListener("keydown",e=>{if(e.key==="/"&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&!$("#viewer").open){e.preventDefault();selectTab(false);$("#query").focus()}});
})();
