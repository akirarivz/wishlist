import { createWheel } from "./wheel-picker.js";
import { createBalloonDigits } from "./balloon-digits.js";

const digits = Array.from({length:10}, (_,value)=>({value,label:String(value)}));
const months = Array.from({length:12}, (_,i)=>({value:i+1,label:new Intl.DateTimeFormat("en",{month:"long",timeZone:"UTC"}).format(new Date(Date.UTC(2024,i,1)))}));
const palettes = [
  ["#c8b5f0","#f8bad5","#251b4b","Georgia"],
  ["#f6d7a4","#ed9e97","#4b2430","Trebuchet MS"],
  ["#92c8d1","#b4b1e9","#20304a","Georgia"],
  ["#c4ddad","#ebd3a0","#253c28","Arial"],
  ["#eab6c3","#a9a9db","#3f244a","Arial Black"],
];
const escape = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const daysIn = (y,m) => new Date(y,m,0).getDate();
function ageOf(d) {
  const n=new Date();
  return n.getFullYear()-d.year-(n.getMonth()+1<d.month || n.getMonth()+1===d.month&&n.getDate()<d.day ? 1:0);
}
function validDate(d) {
  const x=new Date(d.year,d.month-1,d.day), age=ageOf(d);
  return x.getFullYear()===d.year&&x.getMonth()+1===d.month&&x.getDate()===d.day&&age>=0&&age<=99;
}
function avatarBlob(avatar,name) {
  if(avatar.kind==="photo") return Promise.resolve(avatar.file);
  const c=document.createElement("canvas");c.width=c.height=512;
  const x=c.getContext("2d"), [a,b,ink,font]=avatar.palette, g=x.createLinearGradient(0,0,512,512);
  g.addColorStop(0,a);g.addColorStop(1,b);x.fillStyle=g;x.fillRect(0,0,512,512);
  x.fillStyle=ink;x.textAlign="center";x.textBaseline="middle";x.font="bold 300px "+font;
  x.fillText(name[0].toUpperCase(),256,278);
  return new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(new Error("Could not create avatar.")),"image/png"));
}

export function createAccountAuth({sb,onReady,onSignedOut,saveRegistration,openSheet,closeSheets,toggleTheme}) {
  const sheet=document.getElementById("form"), $=id=>document.getElementById(id);
  let state,busy=false,activeId=null,activating=null,epoch=0,returnFocus=null,pending=null;
  function reset(mode) {
    const n=new Date();
    state={mode,step:0,username:"",pin:[null,null,null,null],date:{year:n.getFullYear()-25,month:n.getMonth()+1,day:n.getDate()},avatar:null,message:""};
  }
  reset("login");
  const claimKey="wishlist.guest-claim";
  const readClaim=()=>{try{return sessionStorage.getItem(claimKey)}catch{return null}};
  const saveClaim=v=>{try{v?sessionStorage.setItem(claimKey,v):sessionStorage.removeItem(claimKey)}catch{}};
  async function prepareClaim() {
    const {data,error}=await sb.auth.getSession();if(error)throw error;
    if(!data.session?.user.is_anonymous)return;
    const r=await sb.rpc("wishlist_guest_claim_token");
    if(r.error)throw new Error("Could not preserve your wishes. Try again.");
    saveClaim(r.data);
  }
  function authError(e) {
    if(["user_already_exists","email_exists"].includes(e.code)||/already registered/i.test(e.message||""))return "This nickname is taken. Sign in or choose another.";
    if(e.code==="invalid_credentials")return "The nickname or PIN is incorrect.";
    if(e.status===429)return "Too many attempts. Please wait and try again.";
    if(["signup_disabled","email_not_confirmed"].includes(e.code))return "Registration is unavailable. Please contact the site owner.";
    return "Could not connect. Check your connection and try again.";
  }
  async function restore(registration=null) {
    if(activating)return activating;
    const revision=epoch;
    activating=(async()=>{
      const {data,error}=await sb.auth.getSession();if(error)throw error;
      if(!data.session||data.session.user.is_anonymous)return false;
      if(activeId===data.session.user.id)return true;
      const verified=await sb.auth.getUser();
      if(verified.error||!verified.data.user?.email||verified.data.user.is_anonymous)return false;
      const profile=await sb.rpc("wishlist_profile",{p_claim_token:readClaim()});
      if(profile.error&&/Guest claim expired/.test(profile.error.message||""))saveClaim(null);
      if(profile.error||!profile.data)throw new Error("Your profile could not be loaded. Please try again.");
      saveClaim(null);
      if(revision!==epoch)return false;
      if(registration)await saveRegistration(verified.data.user,profile.data,registration);
      if(revision!==epoch)return false;
      await onReady(verified.data.user,profile.data);
      if(revision!==epoch)return false;
      activeId=data.session.user.id;return true;
    })();
    try{return await activating}finally{activating=null}
  }
  function showMessage(value) {
    state.message=value;
    const el=$("a-message");if(el){el.textContent=value;el.focus({preventScroll:true})}
  }
  const actionLabel=()=>state.mode==="login"?"Enter":state.step===2?"Add a Wish":"Next";
  function setBusy(v) {
    busy=v;sheet.setAttribute("aria-busy",String(v));
    sheet.querySelectorAll("button,input").forEach(el=>el.disabled=v);
    sheet.querySelectorAll(".account-wheel").forEach(el=>el.tabIndex=v?-1:0);
    if($("a-submit"))$("a-submit").textContent=v?"Please wait…":actionLabel();
  }
  function updatePin() {
    $("a-pin-display").textContent=state.pin.map(n=>n===null?"○":n).join("  ");
    $("a-submit").disabled=state.pin.includes(null)||!/^[a-z0-9_]{3,24}$/.test(state.username.trim().toLowerCase());
  }
  function updateAge() {
    const age=ageOf(state.date);
    $("a-age-number").replaceChildren(createBalloonDigits(Math.max(0,Math.min(99,age)),"Age "+age));
    $("a-submit").disabled=!validDate(state.date);
    $("a-date-error").textContent=validDate(state.date)?"":"Choose a date that makes your age 0–99.";
  }
  function updateAvatar() {
    const el=$("a-avatar-preview");if(!el)return;
    if(state.avatar?.kind==="photo"){el.style.background="var(--chip)";el.innerHTML='<img src="'+escape(state.avatar.url)+'" alt="Selected avatar">'}
    else if(state.avatar?.kind==="random"){
      const [a,b,ink,font]=state.avatar.palette;
      el.style.background="linear-gradient(135deg,"+a+","+b+")";el.style.color=ink;el.style.fontFamily=font;
      el.textContent=(state.username[0]||"?").toUpperCase();
    }else{el.style.background="var(--chip)";el.textContent="+"}
  }
  function randomAvatar() {
    if(state.avatar?.url)URL.revokeObjectURL(state.avatar.url);
    state.avatar={kind:"random",palette:palettes[Math.floor(Math.random()*palettes.length)]};updateAvatar();
  }
  function render() {
    const register=state.mode==="register",step=state.step;
    const texts=register?[
      ["Create account","Pick a nickname and a 4-digit PIN you’ll remember."],
      ["Birthday","Add your birthday so friends know what you’d want and when."],
      ["Avatar","Upload an avatar or tap Random Avatar to create one."]
    ][step]:["Sign in","Enter your nickname and choose your 4-digit PIN."];
    sheet.classList.add("account-sheet");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-labelledby","a-title");
    let html='<div class="account-head"><div><h2 id="a-title">'+texts[0]+'</h2><p>'+texts[1]+'</p></div><button id="a-theme" type="button" aria-label="Switch light or dark theme">◐</button><button id="a-close" type="button" aria-label="Close account access">×</button></div>';
    if(step===0)html+='<div class="account-credentials"><label class="account-name"><span class="sr-only">Nickname</span><input id="a-username" type="text" placeholder="Username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" value="'+escape(state.username)+'" aria-describedby="a-name-help a-message"></label><p class="sr-only" id="a-name-help">3 to 24 Latin letters, digits, or underscores</p><div class="account-pin-wheels" id="a-pin-wheels"></div><div class="account-pin-display" id="a-pin-display" aria-label="Selected PIN digits"></div></div>';
    if(register&&step===1)html+='<div class="account-birthday"><div class="account-age" id="a-age-number" aria-live="polite"></div><div class="account-date-wheels" id="a-date-wheels"></div><p class="account-date-error" id="a-date-error" role="status"></p></div>';
    if(register&&step===2)html+='<div class="account-avatar-step"><button id="a-avatar-upload" type="button" aria-label="Upload an avatar"><span id="a-avatar-preview"></span><span class="account-avatar-plus" aria-hidden="true">+</span></button><input id="a-avatar-file" type="file" accept="image/jpeg,image/png,image/webp" hidden><button id="a-avatar-random" type="button">Random Avatar</button></div>';
    if(register)html+='<div class="account-progress" aria-label="Step '+(step+1)+' of 3">'+[0,1,2].map(i=>'<span class="'+(i===step?"current":"")+'"></span>').join("")+'</div>';
    html+='<p class="account-message" id="a-message" role="alert" tabindex="-1">'+escape(state.message)+'</p><button class="account-primary" id="a-submit" type="button">'+actionLabel()+'</button>';
    html+=step===0?'<button class="account-switch" id="a-switch" type="button">'+(register?"Already have an account? Sign in":"or Create account")+'</button>':'<button class="account-back" id="a-back" type="button">Back</button>';
    sheet.innerHTML=html;
    $("a-theme").onclick=toggleTheme;$("a-close").onclick=()=>{if(!busy)closeSheets()};$("a-submit").onclick=advance;
    if(step===0){
      $("a-username").oninput=e=>{state.username=e.target.value;updatePin()};
      $("a-username").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();advance()}};
      $("a-switch").onclick=()=>{const name=state.username;reset(register?"login":"register");state.username=name;render()};
      state.pin.forEach((v,i)=>$("a-pin-wheels").append(createWheel({label:"PIN digit "+(i+1)+" of 4",values:digits,value:v??5,loop:true,onChange(n,touched){if(touched){state.pin[i]=n;updatePin()}}}).element));
      updatePin();
    }else if(step===1){
      const now=new Date();let dayWheel;
      const update=(part,v)=>{state.date[part]=v;state.date.day=Math.min(state.date.day,daysIn(state.date.year,state.date.month));if(part!=="day")dayWheel.setValue(state.date.day);updateAge()};
      dayWheel=createWheel({label:"Birth day",values:Array.from({length:31},(_,i)=>({value:i+1,label:String(i+1)})),value:state.date.day,loop:true,onChange:v=>update("day",Math.min(v,daysIn(state.date.year,state.date.month)))});
      const monthWheel=createWheel({label:"Birth month",values:months,value:state.date.month,loop:true,onChange:v=>update("month",v)});
      const years=Array.from({length:101},(_,i)=>({value:now.getFullYear()-100+i,label:String(now.getFullYear()-100+i)}));
      const yearWheel=createWheel({label:"Birth year",values:years,value:state.date.year,onChange:v=>update("year",v)});
      $("a-date-wheels").append(dayWheel.element,monthWheel.element,yearWheel.element);updateAge();
    }else{
      if(!state.avatar)randomAvatar();else updateAvatar();
      $("a-avatar-random").onclick=randomAvatar;$("a-avatar-upload").onclick=()=>$("a-avatar-file").click();
      $("a-avatar-file").onchange=e=>{
        const file=e.target.files?.[0];if(!file)return;
        if(!/^image\/(jpeg|png|webp)$/.test(file.type)){showMessage("Choose a JPG, PNG, or WebP image.");return}
        if(state.avatar?.url)URL.revokeObjectURL(state.avatar.url);
        state.avatar={kind:"photo",file,url:URL.createObjectURL(file)};updateAvatar();
      };
    }
    if($("a-back"))$("a-back").onclick=()=>{state.message="";state.step--;render()};
    sheet.onkeydown=e=>{
      if(e.key==="Escape"){e.preventDefault();if(!busy)closeSheets();return}
      if(e.key!=="Tab")return;
      const items=[...sheet.querySelectorAll("button:not([disabled]),input:not([disabled]):not([hidden]),.account-wheel[tabindex='0']")].filter(el=>el.offsetParent!==null);
      if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus()}
      else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus()}
    };
    ($("a-username")||$("a-date-wheels")?.firstElementChild||$("a-avatar-upload"))?.focus({preventScroll:true});
  }
  async function advance() {
    if(busy)return;
    if(state.step===0){
      state.username=$("a-username").value.trim().toLowerCase();
      if(!/^[a-z0-9_]{3,24}$/.test(state.username)){showMessage("Use 3–24 Latin letters, digits, or underscores.");$("a-username").focus();return}
      if(state.pin.includes(null)){showMessage("Choose all four PIN digits.");$("a-pin-wheels").firstElementChild.focus();return}
      if(state.mode==="register"){state.step=1;state.message="";render();return}
    }else if(state.step===1){
      if(!validDate(state.date)){showMessage("Choose a date that makes your age 0–99.");return}
      state.step=2;state.message="";render();return;
    }
    await submit();
  }
  async function submit() {
    setBusy(true);
    try{
      if(state.mode==="register"&&!pending)await prepareClaim();
      if(!pending){
        const raw="wishlist-pin-v1:"+state.username+":"+state.pin.join("");
        const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw));
        // Native Auth requires a longer password. This does not add PIN entropy.
        const password=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
        const email=state.username+"@wishlist.invalid";
        const result=state.mode==="register"
          ?await sb.auth.signUp({email,password,options:{data:{display_name:state.username,username:state.username,credential_version:"pin-v1"}}})
          :await sb.auth.signInWithPassword({email,password});
        if(result.error)throw new Error(authError(result.error));
        if(state.mode==="register"&&result.data.user?.identities?.length===0)throw new Error("This nickname is taken. Sign in or choose another.");
        if(!result.data.session)throw new Error("Registration is unavailable. Please contact the site owner.");
        if(state.mode==="register"){
          const d=state.date;
          pending={birthday:d.year+"-"+String(d.month).padStart(2,"0")+"-"+String(d.day).padStart(2,"0"),avatar:state.avatar,username:state.username};
        }
      }
      const registration=pending?{birthday:pending.birthday,avatarBlob:await avatarBlob(pending.avatar,pending.username)}:null;
      if(!await restore(registration))throw new Error("Your profile could not be loaded. Please try again.");
      pending=null;setBusy(false);closeSheets();
    }catch(error){showMessage(error.message||"Could not connect. Please try again.")}
    finally{setBusy(false)}
  }
  const api={
    restore,isBusy:()=>busy,
    open(mode="login"){if(busy)return;returnFocus=document.activeElement;reset(mode==="register"?"register":"login");openSheet("form");render()},
    closed(){if(state.avatar?.url)URL.revokeObjectURL(state.avatar.url);sheet.classList.remove("account-sheet");sheet.removeAttribute("role");sheet.removeAttribute("aria-modal");sheet.removeAttribute("aria-labelledby");sheet.onkeydown=null;sheet.innerHTML="";if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});returnFocus=null},
    async logout(){if(busy)return;const previous=activeId;epoch++;activeId=null;const {error}=await sb.auth.signOut({scope:"local"});if(error){activeId=previous;throw error}await onSignedOut()},
  };
  sb.auth.onAuthStateChange(event=>{
    if(["SIGNED_IN","USER_UPDATED"].includes(event))setTimeout(()=>{if(!busy)restore().catch(()=>{})},0);
    if(event==="SIGNED_OUT"&&activeId){epoch++;activeId=null;setTimeout(()=>onSignedOut(),0)}
  });
  return api;
}
