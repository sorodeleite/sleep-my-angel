(function () {

var TO = "kauancosta507@gmail.com";
var FEATS = ["library (playlists, busca e filtros)","meditações","scripts (quadro com notas e adesivos)","calendar (tarefinhas e adesivos)","estante (epub, pdf, txt)","modo texto do pdf","cookbook (receitinhas da noite)","afirmações com leitura em voz alta","contador com chuva","áudio em segundo plano","atualizar app"];
var SECTIONS = [
{t:"sobre você",q:[
{k:"Onde conheceu o app",l:"onde você conheceu o sleep my angel?",ty:"r",o:["tiktok","instagram","pinterest","twitter / x","github","youtube","amiga(o)","outro"],other:1},
{k:"Onde usou",l:"onde você usou o app?",ty:"c",o:["celular (android)","computador","navegador"]},
{k:"Frequência",l:"com que frequência você abriu?",ty:"r",o:["só uma vez","algumas vezes","quase todo dia","toda noite"]}]},
{t:"as funcionalidades",s:"de 1 (não gostei) a 5 (amei). o que não usou, deixa em “não usei”.",q:[
{k:"Notas por funcionalidade",l:"o que você achou de cada parte?",ty:"g"},
{k:"Funcionalidade mais usada",l:"qual você mais usou e por quê?",ty:"a"}]},
{t:"experiência geral",q:[
{k:"Visual (1-5)",l:"o que você achou do visual?",ty:"n",lo:"não curti",hi:"lindo demais"},
{k:"Facilidade de uso (1-5)",l:"o app foi fácil de usar?",ty:"n",lo:"me perdi",hi:"super fácil"},
{k:"Ajudou a relaxar ou dormir (1-5)",l:"ele te ajudou a relaxar ou dormir melhor?",ty:"n",lo:"nada",hi:"muito"},
{k:"Nota geral (1-5)",l:"nota geral pro sleep my angel",ty:"n",lo:"precisa melhorar",hi:"perfeito"},
{k:"Recomendaria",l:"você recomendaria pra alguém?",ty:"r",o:["com certeza","talvez","ainda não"]},
{k:"O que mais gostou",l:"o que você mais gostou?",ty:"a"},
{k:"O que menos gostou ou achou confuso",l:"o que você menos gostou ou achou confuso?",ty:"a"}]},
{t:"bugs",s:"beta é pra isso mesmo, pode contar tudo ✧",q:[
{k:"Encontrou bug",l:"você encontrou algum bug ou erro?",ty:"r",o:["não, tudo certinho","sim, um","sim, vários"]},
{k:"Descrição do bug",l:"se sim, o que aconteceu?",h:"o que você estava fazendo, o que deu errado e o que era pra acontecer.",ty:"a"},
{k:"Aparelho e versão",l:"qual aparelho e versão você usa?",h:"ex: Samsung A54, Android 14 / Windows 11 / Chrome",ty:"t"},
{k:"Travou ou perdeu dados",l:"o app travou, fechou sozinho ou perdeu dados?",ty:"r",o:["não","travou","fechou sozinho","perdi notas ou playlists"]}]},
{t:"sugestões, dicas e idiomas",s:"o cantinho das ideias: tudo que você sugerir eu leio com carinho.",q:[
{k:"Ideias e funcionalidades",l:"tem algo que você gostaria que o app tivesse ou fizesse?",ty:"a"},
{k:"Quer ver no app",l:"o que você gostaria de ver no app?",ty:"c",o:["mais sons ambiente","mais temas e cores","versão pra iPhone","lembrete na hora de dormir","diário de sonhos","sincronizar celular e computador"],other:1},
{k:"Idiomas desejados",l:"em quais idiomas você usaria o app?",h:"hoje ele está em português.",ty:"c",o:["inglês","espanhol","francês","italiano","alemão","japonês","coreano","chinês"],other:1},
{k:"Dicas de conteúdo",l:"dicas de meditações, livros, receitinhas ou sons pra adicionar",h:"pode mandar nome, canal ou link.",ty:"a"},
{k:"Dicas de melhoria",l:"dicas de melhoria no visual ou no jeito de usar",ty:"a"},
{k:"Recadinho",l:"mais algum recadinho?",ty:"a"},
{k:"Contato",l:"quer ser avisada da versão nova? deixa seu e-mail ou @",h:"opcional",ty:"t"}]}
];
var G = {};
function el(tag, cls, txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function chip(type, name, val){var l=el("label","chip");var i=el("input");i.type=type;i.name=name;i.value=val;l.appendChild(i);l.appendChild(el("span",null,val));return l}
var n = 0;
function build(q){
  var id = "q"+(n++);
  var box = el("div","q");
  var lab = el("label",null,q.l); box.appendChild(lab);
  if(q.h){box.appendChild(el("div","sub",q.h))}
  var oth = null;
  if(q.ty==="r"||q.ty==="c"){
    var wrap = el("div","chips");
    q.o.forEach(function(o){wrap.appendChild(chip(q.ty==="r"?"radio":"checkbox",id,o))});
    box.appendChild(wrap);
    if(q.other){oth=el("input","other");oth.type="text";oth.placeholder="outro: qual?";oth.setAttribute("aria-label","outro");oth.style.marginTop="8px";box.appendChild(oth)}
    G[q.k]=function(){
      var v=[].slice.call(wrap.querySelectorAll("input:checked")).map(function(x){return x.value});
      if(oth&&oth.value.trim())v.push("outro: "+oth.value.trim());
      return v.join(", ");
    };
  } else if(q.ty==="n"){
    var sc = el("div","scale");
    [1,2,3,4,5].forEach(function(v){sc.appendChild(chip("radio",id,String(v)))});
    box.appendChild(sc);
    var ends = el("div","ends"); ends.appendChild(el("span",null,q.lo)); ends.appendChild(el("span",null,q.hi)); box.appendChild(ends);
    G[q.k]=function(){var c=sc.querySelector("input:checked");return c?c.value:""};
  } else if(q.ty==="g"){
    var sels=[];
    FEATS.forEach(function(f){
      var r=el("div","row"); r.appendChild(el("span","n",f));
      var s=el("select"); s.setAttribute("aria-label",f);
      ["não usei","1","2","3","4","5"].forEach(function(o){var op=el("option",null,o);op.value=o;s.appendChild(op)});
      r.appendChild(s); box.appendChild(r); sels.push([f,s]);
    });
    G[q.k]=function(){
      return sels.filter(function(p){return p[1].value!=="não usei"}).map(function(p){return p[0]+": "+p[1].value}).join("; ");
    };
  } else {
    var f = q.ty==="a"?el("textarea"):el("input"); if(q.ty==="t")f.type="text";
    f.setAttribute("aria-label",q.l); box.appendChild(f);
    G[q.k]=function(){return f.value.trim()};
  }
  return box;
}
var root = document.getElementById("form");
function flap(i){
  var d=el("div","flap");
  d.innerHTML='<svg class="bg" viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,0 100,0 100,16 50,44 0,16" fill="'+(i%2?"var(--pink)":"var(--blue)")+'"/><polyline points="0,16 50,44 100,16" fill="none" stroke="var(--line2)" stroke-width="1" vector-effect="non-scaling-stroke"/></svg><div class="words"><span>Sealed</span><span>With</span><span>My</span><span>Love</span></div><div class="no">#'+String(i+1).padStart(2,"0")+'</div><svg class="hrt" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C4 14 2 9.5 2 7c0-3 2.5-4.5 5-4.5 2 0 4 1 5 3 1-2 3-3 5-3 2.5 0 5 1.5 5 4.5 0 2.5-2 7-10 14z"/></svg>';
  return d;
}
SECTIONS.forEach(function(s,i){
  var sec=el("section"); sec.appendChild(flap(i));
  var b=el("div","body"); sec.appendChild(b);
  b.appendChild(el("h2",null,s.t));
  if(s.s)b.appendChild(el("p","sub",s.s));
  s.q.forEach(function(q){b.appendChild(build(q))});
  root.appendChild(sec);
});
var sendSec=document.getElementById("send");
sendSec.insertBefore(flap(SECTIONS.length),sendSec.firstChild);
function collect(){
  var out=[];
  Object.keys(G).forEach(function(k){var v=G[k]();if(v)out.push("• "+k+"\n  "+v)});
  return out;
}
function text(){
  var out=["✧ sleep my angel — avaliação da beta ✧"];
  SECTIONS.forEach(function(s){
    var blocks=[];
    s.q.forEach(function(q){
      var v=G[q.k]();if(!v)return;
      if(q.ty==="g"){blocks.push(q.l+"\n"+v.split("; ").map(function(x){return "   ◦ "+x}).join("\n"))}
      else if(q.ty==="a"){blocks.push(q.l+"\n   “"+v.replace(/\n/g,"\n   ")+"”")}
      else if(q.ty==="n"){blocks.push(q.l+"\n   → "+v+" de 5")}
      else{blocks.push(q.l+"\n   → "+v)}
    });
    if(blocks.length)out.push("━━━━  "+s.t+"  ━━━━\n\n"+blocks.join("\n\n"));
  });
  return out.join("\n\n\n");
}
var msg=document.getElementById("msg");
var mail=document.getElementById("mail");
mail.addEventListener("click",function(e){
  if(!collect().length){e.preventDefault();msg.textContent="responde pelo menos uma perguntinha primeiro ✧";return}
  var body=text();
  if(body.length>1800){body=body.slice(0,1800)+"\n…(cortado: use o botão copiar respostas pra mandar tudo)"}
  mail.href="mailto:"+TO+"?subject="+encodeURIComponent("sleep my angel: avaliação da beta")+"&body="+encodeURIComponent(body);
  try { sessionStorage.setItem("sma_evaluation_mail_pending", "1"); } catch (error) {}
  msg.textContent="abrindo seu app de e-mail… se nada abrir, use “copiar respostas” ✧";
});
var KEY = "COLE_SUA_CHAVE_AQUI";
var go=document.getElementById("go");
if(KEY.indexOf("COLE")===0){go.style.display="none";mail.className="btn"}
go.addEventListener("click",function(){
  if(!collect().length){msg.textContent="responde pelo menos uma perguntinha primeiro ✧";return}
  var nota=G["Nota geral (1-5)"]();
  var payload={access_key:KEY,subject:"sleep my angel: nova avaliação"+(nota?" ("+nota+"/5)":""),from_name:"sleep my angel ✧",message:text()};
  var c=G["Contato"]();
  if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c))payload.replyto=c;
  go.disabled=true;msg.textContent="enviando…";
  fetch("https://api.web3forms.com/submit",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(payload)})
    .then(function(r){return r.json()})
    .then(function(j){if(!j.success)throw new Error("fail");msg.textContent="enviado! obrigada pelo carinho, boa noite ✧";go.textContent="enviado ✧"})
    .catch(function(){go.disabled=false;msg.textContent="não consegui enviar. tente de novo ou use o e-mail ✧"});
});
document.getElementById("copy").addEventListener("click",function(){
  if(!collect().length){msg.textContent="responde pelo menos uma perguntinha primeiro ✧";return}
  var t=text();
  function fb(){
    var ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();
    var ok=false;try{ok=document.execCommand("copy")}catch(x){}
    document.body.removeChild(ta);
    msg.textContent=ok?"copiado! cola numa mensagem pra "+TO+" ✧":"não consegui copiar, tente de novo";
  }
  try{
    navigator.clipboard.writeText(t).then(function(){msg.textContent="copiado! cola numa mensagem pra "+TO+" ✧"},fb);
  }catch(x){fb()}
});

  (function () {

  var mailLeftApp = false;
  function showMailThanks() {
    var pending = false;
    try {
      pending = sessionStorage.getItem("sma_evaluation_mail_pending") === "1";
      if (pending) sessionStorage.removeItem("sma_evaluation_mail_pending");
    } catch (error) {}
    if (!pending || !mailLeftApp) return;
    mailLeftApp = false;
    var formMain = document.querySelector(".evaluation-screen > main");
    var thanks = document.getElementById("evaluation-thanks");
    if (formMain) formMain.hidden = true;
    if (thanks) {
      thanks.hidden = false;
      document.getElementById("thanks-back")?.focus();
    }
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) mailLeftApp = true;
    else showMailThanks();
  });
  window.addEventListener("blur", function () {
    mailLeftApp = true;
  });
  window.addEventListener("focus", function () {
    window.setTimeout(showMailThanks, 450);
  });

  const overlay = document.getElementById('evaluation-overlay');
  const open = document.getElementById('open-evaluation');
  const close = document.getElementById('close-evaluation');
  if (!overlay || !open || !close) return;
  function show() {
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    close.focus();
  }
  function hide() {
    overlay.hidden = true;
    document.body.style.overflow = '';
    open.focus();
  }
  open.addEventListener('click', function (event) {
    event.preventDefault();
    show();
  });
  close.addEventListener('click', hide);
  document.getElementById('thanks-back')?.addEventListener('click', hide);
  overlay.addEventListener('click', function (event) {
    if (event.target === overlay) hide();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !overlay.hidden) hide();
  });
  })();
})();
