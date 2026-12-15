import { createWheel } from "./wheel-picker.js";
import { createBalloonDigits, preloadBalloonDigits } from "./balloon-digits.js";

const digits = Array.from({length:10}, (_,value)=>({value,label:String(value)}));
const months = Array.from({length:12}, (_,i)=>({value:i+1,label:new Intl.DateTimeFormat("en",{month:"long",timeZone:"UTC"}).format(new Date(Date.UTC(2024,i,1)))}));
const pinOptions = [{value:null,label:"–",spokenLabel:"No digit selected"}, ...digits];
const avatarColors = [
  ["#c8b5f0","#f8bad5","#251b4b"], ["#f6d7a4","#ed9e97","#4b2430"],
  ["#92c8d1","#b4b1e9","#20304a"], ["#c4ddad","#ebd3a0","#253c28"],
  ["#eab6c3","#a9a9db","#3f244a"], ["#9edfd4","#d4ebad","#123a35"],
  ["#ffcfae","#ffdfeb","#592c3a"], ["#bdd3fa","#daf8f5","#233b66"],
  ["#e3c8ff","#fff1b7","#483658"], ["#debfb3","#f4d5ed","#492a34"],
];
const avatarGradients = avatarColors.flatMap(([from,to,ink]) =>
  [45, 135, 205].map(angle => ({from,to,ink,angle}))
);
const avatarFonts = [
  'Georgia, serif', '"Times New Roman", serif', 'Palatino, serif',
  '"Baskerville", serif', '"Didot", serif', 'Arial, sans-serif',
  '"Trebuchet MS", sans-serif', 'Verdana, sans-serif', '"Gill Sans", sans-serif',
  'Menlo, monospace',
].flatMap(family => [400, 600, 800].map(weight => ({family,weight})));
function differentIndex(length, previous = -1) {
  const index = Math.floor(Math.random() * (length - Number(previous >= 0)));
  return previous >= 0 && index >= previous ? index + 1 : index;
}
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
  const c=document.createElement("canvas");c.width=c.height=512;
  const x = c.getContext("2d");
  const {from,to,ink,angle} = avatarGradients[avatar.gradient];
  const {family,weight} = avatarFonts[avatar.font];
  const radians = angle * Math.PI / 180;
  const dx = Math.sin(radians), dy = -Math.cos(radians);
  const distance = 256 * (Math.abs(dx) + Math.abs(dy));
  const g = x.createLinearGradient(256-dx*distance,256-dy*distance,256+dx*distance,256+dy*distance);
  g.addColorStop(0,from);g.addColorStop(1,to);x.fillStyle=g;x.fillRect(0,0,512,512);
  x.fillStyle=ink;x.textAlign="center";x.textBaseline="middle";x.font=weight+" 300px "+family;
  x.fillText(name[0].toUpperCase(),256,278);
  return new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(new Error("Could not create avatar.")),"image/png"));
}

export function createAccountAuth({sb,onReady,onSignedOut,preparePhoto,saveRegistration,openSheet,closeSheets}) {
  const sheet=document.getElementById("form"), $=id=>document.getElementById(id);
  const background = ["login-screen","home","list","dock","profile"].map($);
  let viewportFrame = 0;
  function updateSheetViewport() {
    const viewport = window.visualViewport;
    if (!viewport || viewportFrame || !sheet.classList.contains("account-sheet")) return;
    viewportFrame = requestAnimationFrame(()=>{
      viewportFrame = 0;
      if (!sheet.classList.contains("account-sheet") || viewport.scale !== 1) return;
      sheet.style.setProperty("--account-viewport-height",viewport.height+"px");
      sheet.style.setProperty("--account-viewport-top",viewport.offsetTop+"px");
    });
  }
  window.visualViewport?.addEventListener("resize",updateSheetViewport);
  window.visualViewport?.addEventListener("scroll",updateSheetViewport);
  let backgroundInert = [];
  let state,busy=false,activeId=null,activating=null,epoch=0,returnFocus=null,pending=null;
  function reset(mode) {
    const n=new Date();
    state={mode,step:0,furthestStep:0,username:"",pin:[null,null,null,null],date:{year:n.getFullYear()-25,month:n.getMonth()+1,day:Math.min(n.getDate(),daysIn(n.getFullYear()-25,n.getMonth()+1))},avatar:null,message:""};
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
    const el=$("a-message");if(el){el.textContent=value;el.focus()}
  }
  const actionLabel=()=>state.mode==="login"?"Enter":state.step===2?"Add a Wish":"Next";
  function setBusy(v) {
    busy=v;sheet.setAttribute("aria-busy",String(v));
    sheet.querySelectorAll("button,input").forEach(el=>el.disabled=v);
    sheet.querySelectorAll("[data-account-step]").forEach(button=>{
      button.disabled=v||!!pending||Number(button.dataset.accountStep)>state.furthestStep;
    });
    sheet.querySelectorAll(".account-wheel").forEach(el=>{
      el.tabIndex=v?-1:0;
      el.setAttribute("aria-disabled",String(v));
    });
    if($("a-submit"))$("a-submit").textContent=v?"Please wait…":actionLabel();
  }
  function updatePin() {
    $("a-pin-display").textContent=state.pin.map(n=>n===null?"○":n).join(" ");
    $("a-pin-clear").disabled=state.pin.every(n=>n===null);
    $("a-submit").disabled=state.pin.includes(null)||!/^[a-z0-9_]{3,24}$/.test(state.username.trim().toLowerCase());
  }
  function updateAge() {
    const age=ageOf(state.date);
    const display = $("a-age-number");
    const valid = validDate(state.date);
    const label = valid ? "Age " + age : "Invalid birth date";
    if (display.dataset.label !== label) {
      display.dataset.label = label;
      display.querySelector(".account-age-out")?.remove();
      const current = display.querySelector(".balloon-digits");
      if (current) {
        current.classList.add("account-age-out");
        current.setAttribute("aria-hidden", "true");
        setTimeout(() => current.remove(), 240);
      }
      if (valid) display.append(createBalloonDigits(age,label));
    }
    $("a-submit").disabled=!valid;
    $("a-date-error").textContent=valid?"":"Choose a date that makes your age 0–99.";
  }
  function updateAvatar() {
    const el=$("a-avatar-preview");if(!el)return;
    if(state.avatar?.kind==="photo"){el.style.background="var(--chip)";el.innerHTML='<img src="'+escape(state.avatar.url)+'" alt="Selected avatar">'}
    else if(state.avatar?.kind==="random"){
      const {from,to,ink,angle} = avatarGradients[state.avatar.gradient];
      const {family,weight} = avatarFonts[state.avatar.font];
      el.style.background="linear-gradient("+angle+"deg,"+from+","+to+")";
      el.style.color=ink;el.style.fontFamily=family;el.style.fontWeight=weight;
      el.textContent=(state.username[0]||"?").toUpperCase();
    }else{el.style.background="var(--chip)";el.textContent=""}
    $("a-avatar-upload").classList.toggle("has-avatar", !!state.avatar);
    $("a-submit").disabled=busy||!state.avatar;
  }
  function randomAvatar() {
    if(state.avatar?.url)URL.revokeObjectURL(state.avatar.url);
    if (pending) pending.avatarUrl = null;
    state.avatar = {
      kind:"random",
      gradient:differentIndex(avatarGradients.length,state.avatar?.gradient),
      font:differentIndex(avatarFonts.length,state.avatar?.font),
    };
    updateAvatar();
  }
  function render() {
    const register=state.mode==="register",step=state.step;
    const texts=register?[
      ["Create account","Pick a nickname and a 4-digit PIN you’ll remember."],
      ["Birthday","Add your birthday so friends know what you’d want and when."],
      ["Avatar","Upload an avatar or tap Random Avatar to create one."]
    ][step]:["Sign in","Enter your nickname and choose your 4-digit PIN."];
    sheet.classList.add("account-sheet");sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-labelledby","a-title");
    let html='<div class="account-head"><div><h2 id="a-title">'+texts[0]+'</h2><p>'+texts[1]+'</p></div><button id="a-close" type="button" aria-label="Close account access"><span class="account-close-glyph" aria-hidden="true"></span></button></div>';
    if(step===0)html+='<div class="account-credentials"><label class="account-name"><input id="a-username" type="text" placeholder="Nickname" aria-label="Nickname" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" inputmode="text" enterkeyhint="done" value="'+escape(state.username)+'" aria-describedby="a-message"><span class="account-placeholder" aria-hidden="true"><i></i>Nickname</span></label><button type="button" class="account-name-done" id="a-name-done">Done</button><div class="account-pin-wheels" id="a-pin-wheels"></div><div class="account-pin-summary"><output class="account-pin-display" id="a-pin-display" aria-label="Selected PIN digits" aria-live="off"></output><button type="button" id="a-pin-clear" aria-label="Clear PIN"><span class="account-clear-glyph" aria-hidden="true"></span></button></div></div>';
    if(register&&step===1)html+='<div class="account-birthday"><div class="account-age" id="a-age-number" aria-live="polite"></div><div class="account-date-wheels" id="a-date-wheels"></div><p class="account-date-error" id="a-date-error" role="status"></p></div>';
    if(register&&step===2)html+='<div class="account-avatar-step"><button id="a-avatar-upload" type="button" aria-label="Upload an avatar"><span id="a-avatar-preview"></span><span class="account-avatar-plus" aria-hidden="true">+</span></button><input id="a-avatar-file" type="file" accept="image/jpeg,image/png,image/webp" hidden><button id="a-avatar-random" type="button">Random Avatar</button></div>';
    if(register) {
      const stepNames = ["Nickname and PIN","Birthday","Avatar"];
      html+='<nav class="account-progress" aria-label="Registration steps">';
      html+=stepNames.map((name,i)=>'<button type="button" data-account-step="'+i+'" aria-label="'+name+'" '+(i===step?'aria-current="step" ':'')+(i>state.furthestStep||pending?'disabled ':'')+'><span></span></button>').join("");
      html+='</nav>';
    }
    html+='<p class="account-message" id="a-message" role="alert" tabindex="-1">'+escape(state.message)+'</p><button class="account-primary" id="a-submit" type="button">'+actionLabel()+'</button>';
    sheet.classList.remove("account-editing-name");
    sheet.innerHTML=html;
    $("a-close").onclick=requestClose;$("a-submit").onclick=advance;
    if(step===0){
      const nickname = $("a-username");
      const compact = matchMedia("(pointer: coarse)").matches;
      const readNickname = () => { state.username=nickname.value;updatePin(); };
      nickname.addEventListener("input",readNickname);
      nickname.addEventListener("compositionend",readNickname);
      nickname.addEventListener("focus",()=>{
        updateSheetViewport();
        // Let the keyboard attach to the native input before shrinking the sheet.
        if(compact) requestAnimationFrame(()=>{
          if(document.activeElement===nickname)sheet.classList.add("account-editing-name");
        });
      });
      nickname.addEventListener("blur",event=>{
        readNickname();
        if(event.relatedTarget!==$("a-name-done"))sheet.classList.remove("account-editing-name");
      });
      const finishNickname = () => {
        readNickname();
        sheet.focus({preventScroll:true});
        sheet.classList.remove("account-editing-name");
      };
      const done = $("a-name-done");
      done.addEventListener("pointerdown",event=>event.preventDefault());
      done.onclick=finishNickname;
      done.addEventListener("blur",event=>{
        if (event.relatedTarget!==nickname) sheet.classList.remove("account-editing-name");
      });
      nickname.addEventListener("keydown",event=>{
        if(event.key!=="Enter"||event.isComposing||event.keyCode===229)return;
        event.preventDefault();
        if(compact)finishNickname();
        else if(!$("a-submit").disabled)advance();
      });
      const wheels = state.pin.map((value,i) => createWheel({
        label:"PIN digit "+(i+1)+" of 4",rowHeight:48,edgeFade:2.25,visibleRows:3,centerScale:1.32,values:pinOptions,value,loop:true,
        onChange(digit){state.pin[i]=digit;updatePin()},
      }));
      $("a-pin-wheels").append(...wheels.map(wheel=>wheel.element));
      $("a-pin-clear").onclick=()=>{
        state.pin.fill(null);
        wheels.forEach(wheel=>wheel.setOptions(pinOptions,null));
        updatePin();
      };
      updatePin();
    }else if(step===1){
      const now=new Date();
      const dayOptions = () => Array.from({length:daysIn(state.date.year,state.date.month)},(_,i)=>({value:i+1,label:String(i+1)}));
      const dayWheel = createWheel({label:"Birth day",rowHeight:29,edgeFade:3.5,values:dayOptions(),value:state.date.day,loop:true,
        onChange(day){state.date.day=day;updateAge()}});
      const update = (part,value) => {
        const previousLength = daysIn(state.date.year,state.date.month);
        state.date[part]=value;
        const length = daysIn(state.date.year,state.date.month);
        if (length !== previousLength) {
          state.date.day=Math.min(state.date.day,length);
          dayWheel.setOptions(dayOptions(),state.date.day);
        }
        updateAge();
      };
      const monthWheel=createWheel({label:"Birth month",rowHeight:29,edgeFade:3.5,values:months,value:state.date.month,loop:true,onChange:v=>update("month",v)});
      const years=Array.from({length:101},(_,i)=>({value:now.getFullYear()-100+i,label:String(now.getFullYear()-100+i)}));
      const yearWheel=createWheel({label:"Birth year",rowHeight:29,edgeFade:3.5,values:years,value:state.date.year,onChange:v=>update("year",v)});
      $("a-date-wheels").append(dayWheel.element,monthWheel.element,yearWheel.element);updateAge();
    }else{
      updateAvatar();
      $("a-avatar-random").onclick=randomAvatar;$("a-avatar-upload").onclick=()=>$("a-avatar-file").click();
      $("a-avatar-file").onchange=e=>{
        const file=e.target.files?.[0];if(!file)return;
        if(!/^image\/(jpeg|png|webp)$/.test(file.type)){showMessage("Choose a JPG, PNG, or WebP image.");return}
        if(state.avatar?.url)URL.revokeObjectURL(state.avatar.url);
        if (pending) pending.avatarUrl = null;
        state.avatar={kind:"photo",file,url:URL.createObjectURL(file)};updateAvatar();
      };
    }
    sheet.querySelectorAll("[data-account-step]").forEach(button=>{
      button.onclick=()=>{
        const nextStep=Number(button.dataset.accountStep);
        if(busy||pending||nextStep>state.furthestStep||nextStep===state.step)return;
        if(nextStep>state.step) {
          if(state.pin.includes(null)||!/^[a-z0-9_]{3,24}$/.test(state.username.trim().toLowerCase())) {
            showMessage("Choose a valid nickname and all four PIN digits.");return;
          }
          if(nextStep===2&&!validDate(state.date)){showMessage("Choose a valid birthday.");return;}
        }
        state.step=nextStep;state.message="";render();
      };
    });
    sheet.onpointerdown=()=>sheet.classList.remove("account-keyboard");
    sheet.onkeydown=e=>{
      if(e.key==="Tab"||e.key.startsWith("Arrow"))sheet.classList.add("account-keyboard");
      if(e.key==="Escape"){e.preventDefault();requestClose();return}
      if(e.key!=="Tab")return;
      const items=[...sheet.querySelectorAll("button:not([disabled]),input:not([disabled]):not([hidden]),.account-wheel[tabindex='0']")].filter(el=>el.offsetParent!==null);
      if(!items.length){e.preventDefault();return}
      if(e.shiftKey&&(document.activeElement===items[0]||document.activeElement===sheet)){e.preventDefault();items.at(-1).focus()}
      else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus()}
    };
    sheet.scrollTop=0;
    sheet.focus({preventScroll:true});
  }
  async function advance() {
    if(busy)return;
    if(state.step===0){
      state.username=$("a-username").value.trim().toLowerCase();
      if(!/^[a-z0-9_]{3,24}$/.test(state.username)){showMessage("Use 3–24 Latin letters, digits, or underscores.");$("a-username").focus();return}
      if(state.pin.includes(null)){showMessage("Choose all four PIN digits.");$("a-pin-wheels").firstElementChild.focus();return}
      if(state.mode==="register"){state.step=1;state.furthestStep=Math.max(state.furthestStep,1);state.message="";render();return}
    }else if(state.step===1){
      if(!validDate(state.date)){showMessage("Choose a date that makes your age 0–99.");return}
      state.step=2;state.furthestStep=2;state.message="";render();return;
    }
    state.username=state.username.trim().toLowerCase();
    if(state.mode==="register"&&(!validDate(state.date)||!state.avatar||state.pin.includes(null)||!/^[a-z0-9_]{3,24}$/.test(state.username)))return;
    await submit();
  }
  async function submit() {
    setBusy(true);
    try{
      const register = state.mode === "register";
      let image = null;
      // Decode and crop the chosen photo before creating the account.
      if (register && !pending?.avatarUrl) {
        image = state.avatar.kind === "photo"
          ? await preparePhoto(state.avatar.file)
          : await avatarBlob(state.avatar,state.username);
      }
      if(register&&!pending)await prepareClaim();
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
          pending={birthday:d.year+"-"+String(d.month).padStart(2,"0")+"-"+String(d.day).padStart(2,"0")};
        }
      }
      if (pending) pending.avatarBlob = image;
      if(!await restore(pending))throw new Error("Your profile could not be loaded. Please try again.");
      pending=null;setBusy(false);closeSheets();
    }catch(error){showMessage(error.message||"Could not connect. Please try again.")}
    finally{setBusy(false)}
  }
  const confirmation = document.createElement("dialog");
  confirmation.className = "account-confirm";
  confirmation.setAttribute("aria-labelledby","account-confirm-title");
  confirmation.setAttribute("aria-describedby","account-confirm-description");
  confirmation.innerHTML = '<form method="dialog"><h2 id="account-confirm-title"></h2><p id="account-confirm-description"></p><div class="account-confirm-actions"><button type="submit" value="keep" autofocus>Keep editing</button><button type="submit" value="close">Close</button></div></form>';
  document.body.append(confirmation);
  let confirmTrigger;
  confirmation.addEventListener("pointerdown",()=>confirmation.classList.remove("account-keyboard"));
  confirmation.addEventListener("keydown",event=>{
    if(event.key==="Tab")confirmation.classList.add("account-keyboard");
  });
  confirmation.addEventListener("close",()=>{
    if(confirmation.returnValue==="close")closeSheets();
    else if(sheet.classList.contains("account-sheet")) {
      const trigger = confirmTrigger instanceof HTMLButtonElement ? confirmTrigger : $("a-close");
      trigger?.focus({preventScroll:true});
    }
    confirmTrigger=null;
  });
  confirmation.addEventListener("click",event=>{
    if(event.target===confirmation)confirmation.close("keep");
  });

  function requestClose() {
    if (busy || confirmation.open) return;
    confirmTrigger = document.activeElement;
    if (confirmTrigger instanceof HTMLInputElement) {
      // Restoring focus here would immediately reopen the phone keyboard.
      $("a-close").focus({preventScroll:true});
    }
    const register = state.mode==="register";
    $("account-confirm-title").textContent = register ? "Close registration?" : "Close sign in?";
    $("account-confirm-description").textContent = pending
      ? "You can come back to finish saving your profile."
      : register ? "Your nickname, PIN, birthday, and avatar choices will be discarded."
      : "Your nickname and PIN will be cleared.";
    confirmation.classList.remove("account-keyboard");
    confirmation.returnValue="keep";
    confirmation.showModal();
  }
  const api={
    restore,isBusy:()=>busy,requestClose,
    open(mode="login"){
      if(busy)return;
      returnFocus=document.activeElement;
      if(!pending)reset(mode==="register"?"register":"login");
      sheet.tabIndex=-1;
      openSheet("form");
      if(state.mode==="register")preloadBalloonDigits();
      render();
      updateSheetViewport();
      backgroundInert=background.map(element=>element.inert);
      background.forEach(element=>{element.inert=true});
    },
    closed(){
      if(confirmation.open)confirmation.close("keep");
      if(!pending&&state.avatar?.url)URL.revokeObjectURL(state.avatar.url);
      sheet.classList.remove("account-sheet","account-keyboard","account-editing-name");
      sheet.style.removeProperty("--account-viewport-height");
      sheet.style.removeProperty("--account-viewport-top");
      for(const attribute of ["role","aria-modal","aria-labelledby","tabindex","aria-busy"])sheet.removeAttribute(attribute);
      sheet.onkeydown=null;sheet.onpointerdown=null;sheet.innerHTML="";
      if(!activeId)background.forEach((element,i)=>{element.inert=backgroundInert[i]});
      if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
      returnFocus=null;
    },
    async logout(){if(busy)return;const previous=activeId;epoch++;activeId=null;const {error}=await sb.auth.signOut({scope:"local"});if(error){activeId=previous;throw error}await onSignedOut()},
  };
  sb.auth.onAuthStateChange(event=>{
    if(["SIGNED_IN","USER_UPDATED"].includes(event))setTimeout(()=>{if(!busy&&!pending&&!sheet.classList.contains("account-sheet"))restore().catch(()=>{})},0);
    if(event==="SIGNED_OUT"&&activeId){epoch++;activeId=null;setTimeout(()=>onSignedOut(),0)}
  });
  return api;
}
