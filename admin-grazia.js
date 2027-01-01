"use strict";
(function(){
  const OWNER="grazimirian30-bit";
  const REPO="grazia-babys-site";
  const BRANCH="main";
  const API="https://api.github.com";
  const REMOTE_IMAGES="https://raw.githubusercontent.com/grazimirian30-bit/grazia-babys-site/main/";
  let token=null, doc=null, sha=null, changed=false, products=[], uploads=new Map(), busy=false;
  const $=id=>document.getElementById(id);
  const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const reais=n=>Number(n||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
  const number=v=>Number.isFinite(Number(v))?Number(v):0;
  const clone=v=>JSON.parse(JSON.stringify(v));
  function photo(path){
    const s=String(path||"");
    if(/^https:\/\//i.test(s))return s;
    if(/^uploads\/produtos_novos\//i.test(s))return new URL("imagens/grazia/"+s.split("/").pop(),location.href).href;
    if(/^uploads\/capas\//i.test(s))return new URL("Gemini_Generated_Image_hs4alzhs4alzhs4a.jpeg",location.href).href;
    if(/^imagens\//i.test(s)||/^\.?\//.test(s))return new URL(s,location.href).href;
    if(/^(img\/)/i.test(s))return REMOTE_IMAGES+s;
    if(/^[a-z0-9_.\/-]+$/i.test(s))return REMOTE_IMAGES+s;
    return "";
  }
  function toBase64(text){const bytes=new TextEncoder().encode(text);let str="";for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));return btoa(str)}
  function fromBase64(text){const raw=atob(String(text||"").replace(/\s/g,""));return new TextDecoder().decode(Uint8Array.from(raw,c=>c.charCodeAt(0)))}
  function showMessage(message,error=false){const el=$("message");el.textContent=message;el.classList.toggle("error",error);el.hidden=false}
  function setBusy(value){busy=value;for(const id of ["loginBtn","saveBtn","saveBottomBtn","addBtn","reloadBtn","uploadPhotoBtn"])$(id).disabled=value||(id.startsWith("save")&&!changed)}
  function markDirty(){changed=true;$("dirtyNotice").hidden=false;$("lastSync").textContent="Alterações pendentes de publicação.";for(const id of ["saveBtn","saveBottomBtn"])$(id).disabled=busy}
  function clean(){changed=false;uploads.clear();$("dirtyNotice").hidden=true;$("lastSync").textContent="Catálogo sincronizado com o GitHub.";for(const id of ["saveBtn","saveBottomBtn"])$(id).disabled=true}
  function loginInfo(message,error=false){const el=$("loginMessage");el.textContent=message;el.classList.toggle("error",error);el.hidden=!message}
  async function request(method,path,body){
    if(!token)throw new Error("É necessário entrar novamente.");
    let response;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),120000);
    try{
      response=await fetch(API+path,{method,headers:{"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28",...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined,cache:"no-store",referrerPolicy:"no-referrer",signal:controller.signal});
    }catch(err){
      if(err.name==="AbortError")throw new Error("A conexão com o GitHub demorou demais. Abra o painel no Chrome e confira a internet.");
      throw new Error("Não foi possível acessar a API do GitHub. Verifique sua conexão e tente abrir o painel no Chrome ou outro navegador.");
    }finally{clearTimeout(timeout)}
    let data={};try{data=await response.json()}catch(e){}
    if(!response.ok){
      const msg=response.status===401?"O GitHub rejeitou esse token: ele pode estar incompleto, inválido ou expirado.":response.status===403?"O GitHub recusou o acesso. Verifique se o token está ativo e tem Contents: Read and write para o repositório grazia-babys-site.":response.status===404?"O GitHub não encontrou esse recurso para o token. Selecione o repositório grazia-babys-site nas configurações do token.":response.status===409?"Conflito de atualização. Recarregue o painel e tente novamente.":response.status===422?(data.message||"O GitHub não aceitou o arquivo. Confira o tamanho do vídeo, o nome do arquivo e as permissões do token."):(data.message||"Falha ao comunicar com o GitHub.");
      throw new Error(msg+" (HTTP "+response.status+")");
    }
    return data;
  }
  const contentPath=path=>"/repos/"+OWNER+"/"+REPO+"/contents/"+path.split("/").map(encodeURIComponent).join("/");
  async function loadCatalog(){
    const result=await request("GET",contentPath("catalogo-grazia.json")+"?ref="+BRANCH);
    if(result.encoding!=="base64"||!result.sha)throw new Error("O formato do catálogo no GitHub é inesperado.");
    const parsed=JSON.parse(fromBase64(result.content));
    if(!Array.isArray(parsed.produtos))throw new Error("O catálogo não contém uma lista de produtos.");
    doc=parsed;sha=result.sha;products=clone(parsed.produtos);clean();render();
  }
  function status(p){return p.esgotado===true?"sold":p.oculto===true?"hidden":"available"}
  function render(){
    $("statTotal").textContent=products.length;
    $("statSold").textContent=products.filter(p=>p.esgotado===true).length;
    $("statHidden").textContent=products.filter(p=>p.oculto===true).length;
    $("statActive").textContent=products.filter(p=>p.esgotado!==true&&p.oculto!==true).length;
    const q=$("search").value.trim().toLocaleLowerCase("pt-BR"),filter=$("filter").value;
    const filtered=products.filter(p=>{
      const s=[p.nome,p.descricao,p.categoria,p.cor,p.tamanho].join(" ").toLocaleLowerCase("pt-BR");
      return (!q||s.includes(q))&&(filter==="all"||status(p)===filter||(filter==="hidden"&&p.oculto===true));
    });
    const root=$("products");
    root.innerHTML=filtered.length?filtered.map(p=>{
      const sold=p.esgotado===true,hidden=p.oculto===true;
      return '<article class="product-row '+(sold?'sold ':'')+(hidden?'hidden-product':'')+'">'
        +'<div class="thumb">'+(photo(p.imagem_principal)?'<img src="'+esc(photo(p.imagem_principal))+'" alt="" loading="lazy">':'🧸')+'</div>'
        +'<div class="product-info"><h3>'+esc(p.nome||"Peça sem nome")+'</h3>'
        +'<p>'+esc(p.categoria||"Sem categoria")+' · '+esc(p.tamanho||"Tam. a confirmar")+'</p>'
        +'<div class="price">'+(p.preco_promocional>0||p.preco!==null&&p.preco!==undefined?reais(p.preco_promocional>0?p.preco_promocional:p.preco):'Preço a definir')+'</div>'
        +'<div class="pills"><span class="pill '+(sold?'bad':'ok')+'">'+(sold?'Esgotado':'Disponível')+'</span>'
        +(hidden?'<span class="pill gray">Oculto</span>':'')
        +(p.destaque?'<span class="pill">Destaque</span>':'')
        +'</div><div class="product-actions">'
        +'<button type="button" class="ghost" data-action="edit" data-id="'+esc(p.id)+'">Editar</button>'
        +'<button type="button" class="ghost '+(sold?'restore-action':'sold-action')+'" data-action="sold" data-id="'+esc(p.id)+'">'+(sold?'↶ Repor':'✕ Esgotado')+'</button>'
        +'<button type="button" class="ghost" data-action="hide" data-id="'+esc(p.id)+'">'+(hidden?'Mostrar':'Ocultar')+'</button>'
        +'<button type="button" class="ghost" data-action="delete" data-id="'+esc(p.id)+'">Excluir</button>'
        +'</div></div></article>';
    }).join(""):'<p class="empty">Nenhum produto encontrado com estes filtros.</p>';
  }
  function renderStock(){
    const root=$("stockList");
    const ordered=products.slice().sort((a,b)=>String(a.nome||"").localeCompare(String(b.nome||""),"pt-BR"));
    root.innerHTML=ordered.length?ordered.map(p=>{
      const qty=Math.max(0,Math.floor(number(p.estoque)));
      const details=[p.categoria,p.cor,p.tamanho].filter(Boolean).join(" · ");
      return '<article class="stock-item"><div><b>'+esc(p.nome||"Peça sem nome")+'</b><small>'+esc(details||"Sem variação informada")+'</small></div><strong>'+qty+' un.</strong></article>';
    }).join(""):'<p class="stock-empty">Nenhuma peça cadastrada no estoque.</p>';
  }
  function getProduct(id){return products.find(p=>String(p.id)===String(id))}
  function toggleSold(p){if(!p)return;p.esgotado=p.esgotado!==true;if(p.esgotado){p.estoque=0}else if(number(p.estoque)<=0){p.estoque=1}markDirty();render();renderStock()}
  function toggleHidden(p){if(!p)return;p.oculto=p.oculto!==true;markDirty();render()}
  function deleteProduct(p){
    if(!p||busy)return;
    if(!confirm("Excluir a mercadoria \""+String(p.nome||"sem nome")+"\" do catálogo? A exclusão será publicada apenas quando você clicar em Publicar alterações."))return;
    products=products.filter(item=>String(item.id)!==String(p.id));
    uploads.delete(String(p.id));
    markDirty();render();renderStock();
    showMessage("Mercadoria removida da lista. Clique em Publicar alterações para confirmar no site.");
  }
  function updatePhotoPreview(path){
    const preview=$("fImagePreview"),empty=$("fImagePreviewEmpty"),url=photo(path);
    preview.hidden=!url;empty.hidden=!!url;preview.removeAttribute("src");
    if(url){preview.src=url;preview.onerror=()=>{preview.hidden=true;empty.hidden=false;empty.textContent="Não foi possível carregar esta foto. Confira o arquivo no catálogo.";};preview.onload=()=>{preview.hidden=false;empty.hidden=true;};}
  }
  function setForm(p){
    $("editId").value=p?String(p.id):"";
    $("formTitle").textContent=p?"Editar produto":"Cadastrar nova peça";
    $("fName").value=p?.nome||"";$("fPrice").value=p?.preco??"";
    $("fPromo").value=p?.preco_promocional??"";
    const categorySelect=$("fCategory");
    const knownCategories=new Set(Array.from(categorySelect.options).map(option=>option.value));
    const catalogCategories=[...(Array.isArray(doc?.categorias)?doc.categorias.map(item=>item.nome):[]),...products.map(item=>item.categoria).filter(Boolean)];
    catalogCategories.forEach(category=>{
      if(!knownCategories.has(category)){
        const option=document.createElement("option");option.value=category;option.textContent=category;categorySelect.appendChild(option);knownCategories.add(category);
      }
    });
    const selectedCategory=p?.categoria||"Outros";
    if(!knownCategories.has(selectedCategory)){
      const option=document.createElement("option");option.value=selectedCategory;option.textContent=selectedCategory;categorySelect.appendChild(option);
    }
    categorySelect.value=selectedCategory;
    $("fSize").value=p?.tamanho||"";$("fColor").value=p?.cor||"";
    $("fQty").value=p?.estoque??1;
    $("fDescription").value=p?.descricao||"";
    const currentPhoto=p?.imagem_principal||"",photoSelect=$("fImage");
    const allPhotos=new Map();
    products.forEach(item=>{
      [item.imagem_principal,...(Array.isArray(item.imagens)?item.imagens:[])].filter(Boolean).forEach(path=>{
        if(!allPhotos.has(path))allPhotos.set(path,item.nome||"Foto cadastrada");
      });
    });
    photoSelect.innerHTML='<option value="">Manter a foto atual</option>';
    allPhotos.forEach((name,path)=>{
      const option=document.createElement("option");option.value=path;option.textContent=name+" — "+path;photoSelect.appendChild(option);
    });
    if(currentPhoto&&!allPhotos.has(currentPhoto)){
      const extra=document.createElement("option");extra.value=currentPhoto;extra.textContent="Foto atual — "+currentPhoto;photoSelect.appendChild(extra);
    }
    photoSelect.value=currentPhoto;
    updatePhotoPreview(currentPhoto);
    $("fFile").value="";
    $("galleryInfo").textContent=(Array.isArray(p?.imagens)?p.imagens.length:0)+(p?.imagem_principal?1:0)+" imagem(ns) já cadastrada(s). As novas fotos serão acrescentadas à galeria.";
    $("fSold").checked=p?.esgotado===true;
    $("fHidden").checked=p?.oculto===true;
    $("fFeatured").checked=!!p?.destaque;
    $("editorDialog").showModal();
  }
  function closeEditor(){$("editorDialog").close()}
  function applyForm(event){
    event.preventDefault();
    const oldId=$("editId").value;
    const isNew=!oldId;
    const p=isNew?{id:Math.max(0,...products.map(x=>number(x.id)))+1}:getProduct(oldId);
    if(!p)return false;
    const name=$("fName").value.trim();
    const price=$("fPrice").value===""?null:Number($("fPrice").value),promo=$("fPromo").value===""?null:Number($("fPromo").value);
    if(!name||(price!==null&&(!Number.isFinite(price)||price<0))||promo!==null&&(!Number.isFinite(promo)||promo<0)){showMessage("Confira o nome e os valores do produto.",true);return false}
    const files=Array.from($("fFile").files||[]);
    if(files.some(file=>!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>2*1024*1024)){showMessage("Cada foto deve ser JPG, PNG ou WebP e ter até 2 MB.",true);return false}
    p.nome=name;p.preco=price;p.preco_promocional=promo;
    p.categoria=$("fCategory").value;
    p.tamanho=$("fSize").value.trim();
    p.cor=$("fColor").value.trim();
    p.descricao=$("fDescription").value.trim();
    const selectedImage=$("fImage").value.trim();
    if(selectedImage&&products.some(item=>String(item.id)!==String(p.id)&&item.imagem_principal===selectedImage)){
      showMessage("Esta foto já está associada a outra peça. Escolha uma imagem diferente para não repetir no catálogo.",true);return false;
    }
    p.imagem_principal=selectedImage||p.imagem_principal||"";
    p.imagens=Array.isArray(p.imagens)?p.imagens.slice():[];
    if(p.imagem_principal&&!p.imagens.includes(p.imagem_principal))p.imagens.unshift(p.imagem_principal);
    p.esgotado=$("fSold").checked;p.oculto=$("fHidden").checked;p.destaque=$("fFeatured").checked?1:0;
    p.estoque=Math.max(0,Math.floor(number($("fQty").value)));
    if(p.esgotado)p.estoque=0;
    if(!p.esgotado&&p.estoque===0)p.estoque=1;
    if(isNew){p.slug="peca-"+p.id;p.promocao=0;products.unshift(p)}
    if(files.length)uploads.set(String(p.id),files);
    markDirty();closeEditor();render();showMessage(files.length?"Foto selecionada. Toque em “Carregar imagem” para enviar ao GitHub.":"Produto atualizado na tela. Clique em “Publicar alterações” para gravar no site.");return true;
  }
  async function uploadPhotos(){
    let total=0;
    for(const [id,files] of uploads.entries()){
      const p=getProduct(id);if(!p)throw new Error("Não encontrei o produto para associar a foto selecionada.");
      if(!Array.isArray(p.imagens))p.imagens=[];
      for(const file of files){
        const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
        const filename="imagens/grazia/"+p.id+"-"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+"."+ext;
        const data=await new Promise((resolve,reject)=>{
          const reader=new FileReader();
          reader.onload=()=>{const result=String(reader.result||"");if(!result.includes(","))reject(new Error("Não foi possível preparar a imagem. Tente escolher a foto novamente."));else resolve(result.split(",")[1]);};
          reader.onerror=()=>reject(new Error("Não foi possível ler a foto do celular. Tente outra imagem."));
          reader.readAsDataURL(file);
        });
        showMessage("Enviando foto "+(total+1)+" de "+Array.from(uploads.values()).reduce((n,list)=>n+list.length,0)+" para o GitHub…");
        await request("PUT",contentPath(filename),{message:"foto: galeria do produto "+p.id+" Grazia Babys",content:data,branch:BRANCH});
        if(!p.imagens.includes(filename))p.imagens.push(filename);
        // A foto recém-enviada passa a ser a foto principal do produto editado.
        p.imagem_principal=filename;
        total++;
      }
    }
    return total;
  }
  async function save(){
    if(!changed||busy)return;
    setBusy(true);
    showMessage(uploads.size?"Preparando o envio das fotos e do catálogo…":"Publicando suas alterações no GitHub…");
    try{
      const uploaded=await uploadPhotos();
      const next=clone(doc);next.produtos=products;
      const response=await request("PUT",contentPath("catalogo-grazia.json"),{message:"catalogo: atualizar peças adultas pelo painel Grazia 12+",content:toBase64(JSON.stringify(next,null,2)+"\n"),sha,branch:BRANCH});
      if(!response.content?.sha)throw new Error("O GitHub não confirmou a atualização.");
      doc=next;sha=response.content.sha;clean();render();renderStock();
      showMessage(uploaded>0?"✅ Imagem carregada com sucesso! "+uploaded+" foto(s) enviada(s) e vinculada(s) ao produto. O site público será atualizado após a publicação do GitHub Pages.":"✅ Catálogo salvo no GitHub! O site público será atualizado após a publicação do GitHub Pages.");
    }catch(error){showMessage("Não foi possível concluir o envio. "+(error.message||"Tente novamente."),true)}
    finally{setBusy(false)}
  }
  async function enter(event){
    event.preventDefault();if(busy)return;
    const candidate=$("token").value.trim().replace(/^Bearer\s+/i,"");
    if(!candidate){return}
    token=candidate;setBusy(true);
    loginInfo("Verificando seu token com o GitHub…");
    try{
      const user=await request("GET","/user");
      if(String(user.login||"").toLowerCase()!==OWNER.toLowerCase())throw new Error("Este token pertence à conta "+String(user.login||"desconhecida")+". O catálogo pertence à conta "+OWNER+". Gere o token estando conectada à conta correta.");
      loginInfo("Conta confirmada: "+OWNER+". Conferindo a permissão de edição do catálogo…");
      const repository=await request("GET","/repos/"+OWNER+"/"+REPO);
      if(repository.permissions?.push===false)throw new Error("A conta foi identificada, mas esse token está sem permissão de escrita. Edite o token e libere Repository permissions → Contents → Read and write, somente para grazia-babys-site.");
      await loadCatalog();
      $("token").value="";loginInfo("");
      $("loginArea").hidden=true;$("dashboard").hidden=false;$("logoutBtn").hidden=false;
      showMessage("Bem-vinda! Edite as peças e publique no GitHub quando estiver pronta.");
    }catch(error){token=null;loginInfo(error.message||"Não foi possível entrar. Confira a configuração do token.",true)}
    finally{setBusy(false)}
  }
  function exit(){
    if(changed&&!confirm("Existem alterações não publicadas. Deseja sair mesmo assim?"))return;
    token=null;doc=null;sha=null;products=[];uploads.clear();clean();
    $("loginArea").hidden=false;$("dashboard").hidden=true;$("logoutBtn").hidden=true;$("message").hidden=true;
  }
  async function reload(){
    if(changed&&!confirm("Descartar suas alterações não publicadas e recarregar o catálogo do GitHub?"))return;
    setBusy(true);
    try{await loadCatalog();showMessage("Catálogo atualizado com a versão mais recente do GitHub.")}
    catch(err){showMessage(err.message,true)}
    finally{setBusy(false)}
  }
  $("loginForm").addEventListener("submit",enter);
  $("showToken").addEventListener("click",()=>{$("token").type=$("token").type==="password"?"text":"password"});
  $("logoutBtn").addEventListener("click",exit);
  $("saveBtn").addEventListener("click",save);
  $("saveBottomBtn").addEventListener("click",save);
  $("reloadBtn").addEventListener("click",reload);
  $("stockBtn").addEventListener("click",()=>{const panel=$("stockPanel");panel.hidden=!panel.hidden;if(!panel.hidden){renderStock();panel.scrollIntoView({behavior:"smooth",block:"start"});$("stockBtn").textContent="✕ Fechar estoque";}else{$("stockBtn").textContent="📦 Estoque Grazia";}});
  $("search").addEventListener("input",render);
  $("filter").addEventListener("change",render);
  $("addBtn").addEventListener("click",()=>setForm(null));
  $("products").addEventListener("click",e=>{
    const button=e.target.closest("button[data-action]");if(!button)return;
    const p=getProduct(button.dataset.id);
    if(button.dataset.action==="edit")setForm(p);
    if(button.dataset.action==="sold")toggleSold(p);
    if(button.dataset.action==="hide")toggleHidden(p);
    if(button.dataset.action==="delete")deleteProduct(p);
  });
  $("productForm").addEventListener("submit",applyForm);
  $("fImage").addEventListener("change",()=>updatePhotoPreview($("fImage").value||getProduct($("editId").value)?.imagem_principal||""));
  $("fFile").addEventListener("change",()=>{
    const files=Array.from($("fFile").files||[]);if(!files.length)return;
    const file=files[0],preview=$("fImagePreview"),empty=$("fImagePreviewEmpty");
    if(files.some(item=>!["image/jpeg","image/png","image/webp"].includes(item.type)||item.size>2*1024*1024)){
      $("uploadSelectionInfo").textContent="Formato ou tamanho inválido. Use JPG, PNG ou WebP de até 2 MB por foto.";
      $("fFile").value="";return;
    }
    if(preview.dataset.objectUrl)URL.revokeObjectURL(preview.dataset.objectUrl);
    const objectUrl=URL.createObjectURL(file);preview.dataset.objectUrl=objectUrl;
    preview.src=objectUrl;preview.hidden=false;empty.hidden=true;
    $("uploadSelectionInfo").textContent=files.length+" foto(s) selecionada(s). Toque em “Carregar imagem” para iniciar o envio.";
  });
  $("uploadPhotoBtn").addEventListener("click",()=>{
    if(busy)return;
    const files=Array.from($("fFile").files||[]);
    if(!files.length){showMessage("Selecione uma foto antes de tocar em Carregar imagem.",true);$("fFile").focus();return;}
    if(applyForm({preventDefault(){}}))save();
  });
  $("closeModalBtn").addEventListener("click",closeEditor);
  $("cancelModalBtn").addEventListener("click",closeEditor);
  window.addEventListener("beforeunload",e=>{if(changed){e.preventDefault();e.returnValue=""}});

  let homepageVideoObjectUrl=null;
  $("homepageVideoFile").addEventListener("change",()=>{
    const file=$("homepageVideoFile").files?.[0],preview=$("homepageVideoPreview"),empty=$("videoPreviewEmpty"),info=$("videoUploadInfo"),button=$("publishVideoBtn");
    button.disabled=true;
    if(homepageVideoObjectUrl){URL.revokeObjectURL(homepageVideoObjectUrl);homepageVideoObjectUrl=null}
    if(!file){preview.removeAttribute("src");preview.load();empty.hidden=false;info.textContent="O vídeo atual será substituído quando o envio terminar.";return}
    if(file.type!=="video/mp4"&&!/\.mp4$/i.test(file.name)){info.textContent="Formato inválido. Selecione um arquivo MP4.";return}
    if(file.size>50*1024*1024){info.textContent="O vídeo ultrapassa o limite de 50 MB. Escolha um arquivo menor.";return}
    homepageVideoObjectUrl=URL.createObjectURL(file);preview.src=homepageVideoObjectUrl;preview.load();empty.hidden=true;button.disabled=false;
    info.textContent=file.name+" — "+(file.size/1024/1024).toFixed(1)+" MB. Confira a prévia e publique quando estiver pronta.";
  });
  $("publishVideoBtn").addEventListener("click",async()=>{
    const file=$("homepageVideoFile").files?.[0];if(!file||busy)return;
    if(file.size>50*1024*1024){showMessage("O vídeo deve ter até 50 MB.",true);return}
    setBusy(true);$("publishVideoBtn").disabled=true;$("videoUploadInfo").textContent="Preparando o vídeo para envio…";
    try{
      const base64=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>{const value=String(reader.result||"");if(!value.includes(","))reject(new Error("Não foi possível preparar o vídeo."));else resolve(value.split(",")[1]);};
        reader.onerror=()=>reject(new Error("Não foi possível ler o vídeo do dispositivo."));
        reader.readAsDataURL(file);
      });
      const path="videos/destaque.mp4";let existingSha;
      try{const existing=await request("GET",contentPath(path)+"?ref="+BRANCH);existingSha=existing.sha;}
      catch(err){if(!String(err.message).includes("HTTP 404"))throw err;}
      const body={message:"video: atualizar vídeo Grazia 12+",content:base64,branch:BRANCH};
      if(existingSha)body.sha=existingSha;
      await request("PUT",contentPath(path),body);
      $("videoUploadInfo").textContent="✅ Vídeo enviado! A página inicial será atualizada em instantes.";
      showMessage("Vídeo publicado no repositório. O site público será atualizado após a publicação do GitHub Pages.");
      $("homepageVideoFile").value="";
    }catch(err){
      $("videoUploadInfo").textContent="Não foi possível publicar: "+(err.message||"Tente novamente.");
      showMessage("Falha ao publicar o vídeo. "+(err.message||"Tente novamente."),true);
      $("publishVideoBtn").disabled=false;
    }finally{setBusy(false)}
  });

  window.__graziaAdminReady=true;
})();