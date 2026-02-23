// ════════════════════════════════════════════════════════
// JALALI DATE
// ════════════════════════════════════════════════════════
function toJalali(gy,gm,gd){
  let g_d_no,j_d_no,j_np,i;
  let g_y=gy-1600,g_m=gm-1,g_d=gd-1;
  g_d_no=365*g_y+Math.floor((g_y+3)/4)-Math.floor((g_y+99)/100)+Math.floor((g_y+399)/400);
  for(i=0;i<g_m;i++)g_d_no+=[31,28+(g_y%4==0&&(g_y%100!=0||g_y%400==0)?1:0),31,30,31,30,31,31,30,31,30,31][i];
  g_d_no+=g_d;j_d_no=g_d_no-79;
  j_np=Math.floor(j_d_no/12053);j_d_no%=12053;
  let jy=979+33*j_np+4*Math.floor(j_d_no/1461);j_d_no%=1461;
  if(j_d_no>=366){jy+=Math.floor((j_d_no-1)/365);j_d_no=(j_d_no-1)%365;}
  for(i=0;i<11&&j_d_no>=[31,31,31,31,31,31,30,30,30,30,30,29][i];i++)j_d_no-=[31,31,31,31,31,31,30,30,30,30,30,29][i];
  return{jy,jm:i+1,jd:j_d_no+1};
}
function todayJ(){
  const d=new Date(),{jy,jm,jd}=toJalali(d.getFullYear(),d.getMonth()+1,d.getDate());
  return`${jy}/${String(jm).padStart(2,'0')}/${String(jd).padStart(2,'0')}`;
}
function tomorrowJ(){
  const d=new Date();d.setDate(d.getDate()+1);
  const{jy,jm,jd}=toJalali(d.getFullYear(),d.getMonth()+1,d.getDate());
  return`${jy}/${String(jm).padStart(2,'0')}/${String(jd).padStart(2,'0')}`;
}
function pN(n){return String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

// ════════════════════════════════════════════════════════
// DATA STORE
// ════════════════════════════════════════════════════════
const FIELDS={
  tajrobi:['زیست‌شناسی','فیزیک','ریاضی','شیمی','زمین‌شناسی'],
  riazi:['ریاضی','فیزیک','شیمی','زبان فارسی','عربی','دین و زندگی','زبان انگلیسی'],
  ensani:['ادبیات','عربی','دین و زندگی','زبان','تاریخ','جغرافیا','اقتصاد','منطق','فلسفه'],
};
const CLR=['#635BFF','#00C781','#00C8FF','#F43F5E','#FBBF24','#A855F7','#F97316','#34D399','#38BDF8','#FB7185'];

let S={
  exams: JSON.parse(localStorage.getItem('az_exams')||'[]'),
  subjects: JSON.parse(localStorage.getItem('az_subjects')||'null')||[...FIELDS.tajrobi],
  field: localStorage.getItem('az_field')||'tajrobi',
  gz: JSON.parse(localStorage.getItem('az_gz')||'[]'),
  gzSubjects: JSON.parse(localStorage.getItem('az_gz_subjects')||'null')||null, // null = sync with S.subjects
  qTopics: JSON.parse(localStorage.getItem('az_q_topics')||'null')||{}, // {subjName: [{id,name},...]}
};
// helper: get gz subjects (can be independent or same as main subjects)
function getGzSubjects(){ return S.gzSubjects||S.subjects; }

function saveS(){
  localStorage.setItem('az_exams',JSON.stringify(S.exams));
  localStorage.setItem('az_subjects',JSON.stringify(S.subjects));
  localStorage.setItem('az_field',S.field);
  localStorage.setItem('az_gz',JSON.stringify(S.gz));
  if(S.gzSubjects!==null)localStorage.setItem('az_gz_subjects',JSON.stringify(S.gzSubjects));
  else localStorage.removeItem('az_gz_subjects');
  localStorage.setItem('az_q_topics',JSON.stringify(S.qTopics));
}
// ════════════════════════════════════════════════════════
// INDEXEDDB — ذخیره بدون محدودیت برای سوالات و عکس‌ها
// ════════════════════════════════════════════════════════
let _db=null;
function openDB(){
  if(_db)return Promise.resolve(_db);
  return new Promise((res,rej)=>{
    const req=indexedDB.open('az_questions_db',1);
    req.onupgradeneeded=e=>{
      const db=e.target.result;
      if(!db.objectStoreNames.contains('questions'))
        db.createObjectStore('questions',{keyPath:'id'});
    };
    req.onsuccess=e=>{_db=e.target.result;res(_db);};
    req.onerror=e=>rej(e.target.error);
  });
}
function loadQs(){
  // این تابع همزمان (sync) برای سازگاری با کد قدیمی — از نسخه cached استفاده می‌کند
  return window._qsCache||[];
}
function saveQs(qs){
  window._qsCache=qs;
  openDB().then(db=>{
    const tx=db.transaction('questions','readwrite');
    const store=tx.objectStore('questions');
    store.clear();
    qs.forEach(q=>store.put(q));
  });
}
async function loadQsAsync(){
  // migrate از localStorage اگر داده قدیمی وجود داشت
  const old=localStorage.getItem('az_qs');
  if(old){
    try{
      const parsed=JSON.parse(old);
      if(parsed&&parsed.length){
        await openDB();
        saveQs(parsed);
        localStorage.removeItem('az_qs');
      }
    }catch(e){}
  }
  const db=await openDB();
  return new Promise((res,rej)=>{
    const tx=db.transaction('questions','readonly');
    const store=tx.objectStore('questions');
    const req=store.getAll();
    req.onsuccess=e=>{
      window._qsCache=e.target.result||[];
      res(window._qsCache);
    };
    req.onerror=e=>rej(e.target.error);
  });
}

// ════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════
function calcPct(tot,wr,un){
  tot=parseInt(tot)||0;wr=parseInt(wr)||0;un=parseInt(un)||0;
  if(tot<=0)return null;
  const cor=tot-wr-un;
  if(cor<0||cor>tot)return null;
  return(cor*3-wr)/(tot*3)*100;
}
function examTotal(exam){
  const vals=S.subjects.map(s=>exam.subjects?.[s]?.pct).filter(v=>v!=null&&!isNaN(v));
  return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null;
}
function pCls(v){if(v==null)return'';if(v>=50)return'p-hi';if(v>=25)return'p-mi';if(v>=0)return'p-lo';return'p-ne';}
function pClr(v){
  const s=getComputedStyle(document.documentElement);
  if(v==null)return s.getPropertyValue('--txt3').trim();
  if(v>=50)return s.getPropertyValue('--G').trim();
  if(v>=25)return s.getPropertyValue('--Y').trim();
  return s.getPropertyValue('--P').trim();
}
function fP(v){return v==null?'—':v.toFixed(1)+'%';}

// ════════════════════════════════════════════════════════
// NAV
// ════════════════════════════════════════════════════════
const SECS=['dashboard','exams','charts','subjects','todos','notes','gozaresh','questions','pasakhbarg','omoomi','settings'];
function go(name){
  document.querySelectorAll('.sec').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.ni').forEach(n=>n.classList.remove('active'));
  document.getElementById('sec-'+name).classList.add('active');
  document.querySelectorAll('.ni')[SECS.indexOf(name)].classList.add('active');
  if(name==='charts')setTimeout(()=>{drawTotalChart();drawSubjChart();drawSpiderChart();},50);
  if(name==='subjects')renderSubjAnalysis();
  if(name==='todos'){populateTodoSubjFilter();renderTodos();}
  if(name==='notes'){populateNotesFilter();renderNotes();}
  if(name==='gozaresh'){gzInit();gzTodayInit();renderGz();gzWgRender();jCalRender();renderWeekPlan();}
  // update mini rail active state without toggling sidebar
  setTimeout(function(){
    var cur=document.querySelector('.sec.active');
    if(cur){
      var id=cur.id.replace('sec-','');
      document.querySelectorAll('.sidebar-mini-tab').forEach(function(t){
        var oc=t.getAttribute('onclick')||'';
        t.classList.toggle('active', oc.includes("'"+id+"'"));
      });
    }
  }, 30);
  if(name==='questions'){populateQFilters();renderQs();}
  if(name==='pasakhbarg'){ if(PB.phase==='setup')pbInitSetup(); }
  if(name==='omoomi'){ omRender(); }
  if(name==='settings'){
    pwaDetectAndShowGuide();
    document.getElementById('field-sel').value=S.field;
    const t=document.documentElement.getAttribute('data-theme')||'pro';
    document.getElementById('tc-pro').classList.toggle('active',t==='pro');
    document.getElementById('tc-glass').classList.toggle('active',t==='glass');
    updateThemeBadges(t);
  }
}

// ════════════════════════════════════════════════════════
// MODAL
// ════════════════════════════════════════════════════════
function closeM(id){document.getElementById(id).style.display='none';}

// ════════════════════════════════════════════════════════
// ADD / EDIT EXAM
// ════════════════════════════════════════════════════════
let editId=null, tmpTodos=[], examType='full';

function openAdd(id=null){
  editId=id;
  const exam=id?S.exams.find(e=>e.id===id):null;
  document.getElementById('m-exam-ttl').textContent=id?'✏️ ویرایش آزمون':'➕ افزودن آزمون';
  document.getElementById('ex-name').value=exam?exam.name:'';
  document.getElementById('ex-date').value=exam?exam.date:todayJ();
  document.getElementById('ex-hint').textContent='امروز: '+todayJ();
  tmpTodos=S.subjects.map((s,i)=>(exam?.subjects?.[s]?.todos||[]).map(t=>({...t})));
  const type=exam?.examType||'full';
  setExamType(type,true);
  buildSubjInputs(exam);
  document.getElementById('m-exam').style.display='flex';
}

function setExamType(type,silent=false){
  examType=type;
  document.getElementById('typ-full').className='btn bsm '+(type==='full'?'bp':'bg');
  const selBtn=document.getElementById('typ-select');
  if(selBtn)selBtn.className='btn bsm '+(type==='select'?'bp':'bg');
  const hint=document.getElementById('select-subj-hint');
  if(hint)hint.style.display=(type==='select'?'block':'none');
  if(!silent)buildSubjInputs(editId?S.exams.find(e=>e.id===editId):null);
}

function getActiveSubjects(){
  if(examType==='select'){
    return S.subjects.filter((_,i)=>{
      const chk=document.getElementById('exam-sel-chk-'+i);
      return !chk||chk.checked;
    });
  }
  return S.subjects;
}

function buildSubjInputs(exam){
  const wrap=document.getElementById('subj-inputs');
  wrap.innerHTML='';
  S.subjects.forEach((s,i)=>{
    const clr=CLR[i%CLR.length];
    const sd=exam?.subjects?.[s]||{};
    const pct=sd.pct!=null?sd.pct.toFixed(1):'—';
    const todos=tmpTodos[i]||[];
    const todosHtml=todos.map((t,ti)=>`
      <div class="tdi" id="tdi-${i}-${ti}">
        <input type="checkbox" class="tdcb" ${t.done?'checked':''} onchange="chkTodo(${i},${ti},this.checked)">
        <span class="tdt ${t.done?'dn':''}">${esc(t.text)}</span>
        <button class="tddl" onclick="delTodo(${i},${ti})">✕</button>
      </div>`).join('');
    // For 'select' mode: was this subject active in the saved exam?
    const wasActive=exam?exam.subjects?.[s]!=null:true;
    const chkHtml=examType==='select'?`<div style="margin-bottom:8px">
      <label style="display:flex;align-items:center;gap:7px;cursor:pointer;font-size:12px;font-weight:700">
        <input type="checkbox" id="exam-sel-chk-${i}" ${wasActive?'checked':''} style="accent-color:${clr};width:15px;height:15px;cursor:pointer" onchange="examSelChkChange()">
        <span style="color:${clr}">${esc(s)}</span>
      </label></div>`:'';
    const divStyle=examType==='select'&&!wasActive?'display:none':'';
    wrap.innerHTML+=`
    <div class="scard" id="exam-scard-${i}" style="${divStyle}">
      ${chkHtml}
      <div class="shead">
        <div class="sname" style="color:${clr}"><span class="dot" style="background:${clr};margin-left:7px"></span>${esc(s)}</div>
        <span class="pbw ${pCls(sd.pct)}" id="rpb-${i}">${fP(sd.pct)}</span>
      </div>
      <div class="crow">
        <div class="cl"><label>📋 کل سوالات</label><input type="number" id="t-${i}" min="0" placeholder="0" value="${sd.total||''}" oninput="rcalc(${i})"></div>
        <div class="cl"><label>❌ غلط</label><input type="number" id="w-${i}" min="0" placeholder="0" value="${sd.wrong||''}" oninput="rcalc(${i})"></div>
        <div class="cl"><label>⭕ نزده</label><input type="number" id="u-${i}" min="0" placeholder="0" value="${sd.unanswered||''}" oninput="rcalc(${i})"></div>
        <div class="pbox"><div class="pv" id="rv-${i}">${pct}</div><div class="pl2">درصد</div></div>
      </div>
      <button class="togbtn" onclick="togColl('nc-${i}')">📝 یادداشت + TODO ${(sd.notes||todos.length)?'(دارد)':''}</button>
      <div class="coll ${(sd.notes||todos.length)?'open':''}" id="nc-${i}">
        <div style="margin-top:12px">
          <label style="font-size:10px;margin-bottom:5px;display:block">📝 یادداشت</label>
          <textarea id="nt-${i}" class="nta" placeholder="یادداشت برای ${esc(s)}...">${esc(sd.notes||'')}</textarea>
          <div style="margin-top:12px">
            <label style="font-size:10px;margin-bottom:7px;display:block">✅ لیست وظایف</label>
            <div class="tdl" id="tdl-${i}">${todosHtml}</div>
            <div class="tdadd">
              <input id="tdinp-${i}" placeholder="وظیفه جدید..." onkeydown="if(event.key==='Enter')addTodoItem(${i})">
              <button class="btn bp bxs" onclick="addTodoItem(${i})">+ افزودن</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  });
}
function examSelChkChange(){
  S.subjects.forEach((_,i)=>{
    const chk=document.getElementById('exam-sel-chk-'+i);
    const card=document.getElementById('exam-scard-'+i);
    if(!chk||!card)return;
    // show/hide inputs below the checkbox
    const shead=card.querySelector('.shead');
    const crow=card.querySelector('.crow');
    const togbtn=card.querySelector('.togbtn');
    const coll=card.querySelector('.coll');
    [shead,crow,togbtn,coll].forEach(el=>{if(el)el.style.display=chk.checked?'':'none';});
  });
}

function togColl(id){document.getElementById(id).classList.toggle('open');}

function rcalc(i){
  const pct=calcPct(
    document.getElementById('t-'+i).value,
    document.getElementById('w-'+i).value,
    document.getElementById('u-'+i).value
  );
  document.getElementById('rv-'+i).textContent=pct==null?'—':pct.toFixed(1)+'%';
  document.getElementById('rpb-'+i).textContent=fP(pct);
  document.getElementById('rpb-'+i).className='pbw '+pCls(pct);
}

function chkTodo(i,ti,done){
  if(tmpTodos[i]&&tmpTodos[i][ti])tmpTodos[i][ti].done=done;
  const sp=document.querySelector(`#tdi-${i}-${ti} .tdt`);
  if(sp)sp.className='tdt'+(done?' dn':'');
}
function delTodo(i,ti){tmpTodos[i].splice(ti,1);rebuildTdl(i);}
function addTodoItem(i){
  const inp=document.getElementById('tdinp-'+i);
  const txt=inp.value.trim();if(!txt)return;
  tmpTodos[i].push({text:txt,done:false});inp.value='';rebuildTdl(i);
}
function rebuildTdl(i){
  document.getElementById('tdl-'+i).innerHTML=(tmpTodos[i]||[]).map((t,ti)=>`
    <div class="tdi" id="tdi-${i}-${ti}">
      <input type="checkbox" class="tdcb" ${t.done?'checked':''} onchange="chkTodo(${i},${ti},this.checked)">
      <span class="tdt ${t.done?'dn':''}">${esc(t.text)}</span>
      <button class="tddl" onclick="delTodo(${i},${ti})">✕</button>
    </div>`).join('');
}

function saveExam(){
  const name=document.getElementById('ex-name').value.trim();
  const date=document.getElementById('ex-date').value.trim();
  if(!name){alert('نام آزمون را وارد کن');return;}
  if(!date){alert('تاریخ را وارد کن');return;}
  const activeSubjs=getActiveSubjects();
  let subjects=editId?{...(S.exams.find(e=>e.id===editId)?.subjects||{})}:{};
  activeSubjs.forEach(s=>{
    const i=S.subjects.indexOf(s);
    const tot=document.getElementById('t-'+i)?.value||'0';
    const wr=document.getElementById('w-'+i)?.value||'0';
    const un=document.getElementById('u-'+i)?.value||'0';
    subjects[s]={
      total:parseInt(tot)||0,wrong:parseInt(wr)||0,unanswered:parseInt(un)||0,
      pct:calcPct(tot,wr,un),
      notes:document.getElementById('nt-'+i)?.value||'',
      todos:[...(tmpTodos[i]||[])],
    };
  });
  const examData={name,date,subjects,examType};
  if(editId){
    const idx=S.exams.findIndex(e=>e.id===editId);
    if(idx>-1)S.exams[idx]={...S.exams[idx],...examData};
  }else{
    S.exams.push({id:Date.now().toString(),...examData});
  }
  S.exams.sort((a,b)=>a.date.localeCompare(b.date));
  saveS();closeM('m-exam');refresh();
}

function deleteExam(id){
  if(!confirm('این آزمون حذف شود؟'))return;
  S.exams=S.exams.filter(e=>e.id!==id);saveS();refresh();
}

// ════════════════════════════════════════════════════════
// VIEW EXAM
// ════════════════════════════════════════════════════════
function viewExam(id){
  const exam=S.exams.find(e=>e.id===id);if(!exam)return;
  const total=examTotal(exam);
  const css=getComputedStyle(document.documentElement);
  document.getElementById('m-view-ttl').textContent=`📋 ${esc(exam.name)} — ${exam.date}`;
  let html=`<div style="margin-bottom:16px"><span class="bdg by" style="font-size:13px;padding:5px 14px">درصد کل: ${fP(total)}</span></div>`;
  S.subjects.forEach((s,i)=>{
    const sd=exam.subjects?.[s];if(!sd)return;
    const clr=CLR[i%CLR.length];
    const cor=sd.total-sd.wrong-sd.unanswered;
    const pend=(sd.todos||[]).filter(t=>!t.done).length;
    html+=`<div class="scard">
      <div class="shead">
        <div class="sname" style="color:${clr}"><span class="dot" style="background:${clr};margin-left:7px"></span>${esc(s)}</div>
        <span class="pbw ${pCls(sd.pct)}">${fP(sd.pct)}</span>
      </div>
      <div style="display:flex;gap:16px;font-size:12px;flex-wrap:wrap;margin-bottom:12px">
        <span>کل: <b>${pN(sd.total)}</b></span>
        <span style="color:${css.getPropertyValue('--G')}">صحیح: <b>${pN(cor)}</b></span>
        <span style="color:${css.getPropertyValue('--P')}">غلط: <b>${pN(sd.wrong)}</b></span>
        <span style="color:var(--txt3)">نزده: <b style="color:var(--txt)">${pN(sd.unanswered)}</b></span>
      </div>
      <div class="prw" style="margin-bottom:10px">
        <div class="prt"><div class="prf" style="width:${Math.max(0,sd.pct||0)}%;background:${clr}"></div></div>
      </div>
      ${sd.notes?`<div style="background:var(--sur3);border-radius:var(--rs);padding:10px;font-size:12px;color:var(--txt2);margin-bottom:8px;border:1px solid var(--bdr)">📝 ${esc(sd.notes)}</div>`:''}
      ${sd.todos&&sd.todos.length?`<div style="font-size:11px;color:var(--txt3);margin-bottom:6px;font-weight:700">✅ TODO — ${pN(pend)} باقی‌مانده</div>${sd.todos.map(t=>`<div style="font-size:12px;padding:4px 0;display:flex;gap:8px;align-items:center"><span style="color:${t.done?css.getPropertyValue('--G'):'var(--txt3)'};font-size:14px">${t.done?'☑':'☐'}</span><span style="${t.done?'text-decoration:line-through;color:var(--txt3)':''}">${esc(t.text)}</span></div>`).join('')}`:''}
    </div>`;
  });
  document.getElementById('m-view-body').innerHTML=html;
  document.getElementById('m-view').style.display='flex';
}

// ════════════════════════════════════════════════════════
// DASHBOARD
// ════════════════════════════════════════════════════════
function refresh(){
  renderDash();renderExamsTable();
  populateSubjSel();
  document.getElementById('sb-n').textContent=pN(S.exams.length);
}

function renderDash(){
  const css=getComputedStyle(document.documentElement);
  document.getElementById('d-total').textContent=pN(S.exams.length);
  if(!S.exams.length){
    ['d-best','d-avg'].forEach(id=>document.getElementById(id).textContent='—');
    document.getElementById('d-weak').textContent='—';
    document.getElementById('d-last').innerHTML=`<div class="empty" style="padding:28px 0"><div class="ei">📭</div><p>هنوز آزمونی ثبت نشده</p></div>`;
    document.getElementById('d-bars').innerHTML='';
    drawMiniChart();return;
  }
  const tots=S.exams.map(e=>examTotal(e)).filter(v=>v!=null);
  if(tots.length){
    document.getElementById('d-best').innerHTML=Math.max(...tots).toFixed(1)+'<span>%</span>';
    document.getElementById('d-avg').innerHTML=(tots.reduce((a,b)=>a+b,0)/tots.length).toFixed(1)+'<span>%</span>';
  }
  const sAvg={};
  S.subjects.forEach(s=>{
    const vs=S.exams.map(e=>e.subjects?.[s]?.pct).filter(v=>v!=null&&!isNaN(v));
    if(vs.length)sAvg[s]=vs.reduce((a,b)=>a+b,0)/vs.length;
  });
  const wk=Object.entries(sAvg).sort((a,b)=>a[1]-b[1])[0];
  document.getElementById('d-weak').textContent=wk?wk[0]:'—';

  const last=S.exams[S.exams.length-1];
  const lt=examTotal(last);
  const tdRem=S.subjects.reduce((a,s)=>a+(last.subjects?.[s]?.todos||[]).filter(t=>!t.done).length,0);
  const accClr=css.getPropertyValue('--acc').trim();
  document.getElementById('d-last').innerHTML=`
    <div style="margin-bottom:12px">
      <div style="font-size:16px;font-weight:800;margin-bottom:3px">${esc(last.name)}</div>
      <div style="font-size:11px;color:var(--txt3);font-weight:600">${last.date}</div>
    </div>
    <div style="font-size:32px;font-weight:900;color:${accClr};letter-spacing:-1.5px">${fP(lt)}</div>
    <div style="font-size:11px;color:var(--txt3);margin-top:3px;font-weight:600;text-transform:uppercase;letter-spacing:.4px">میانگین درصد کل</div>
    ${tdRem?`<div class="bdg bb" style="margin-top:10px;font-size:12px">${pN(tdRem)} وظیفه باقی‌مانده</div>`:''}`;

  let bars='';
  S.subjects.forEach((s,i)=>{
    const v=last.subjects?.[s]?.pct;if(v==null)return;
    bars+=`<div class="prw" style="margin-bottom:10px">
      <span style="width:90px;font-size:11px;color:${CLR[i%CLR.length]};font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s)}</span>
      <div class="prt"><div class="prf" style="width:${Math.max(0,v)}%;background:${CLR[i%CLR.length]}"></div></div>
      <span style="font-size:11px;font-weight:800;min-width:38px;text-align:center;color:${CLR[i%CLR.length]}">${v.toFixed(0)}%</span>
    </div>`;
  });
  document.getElementById('d-bars').innerHTML=bars||'<p style="color:var(--txt3);font-size:12px">درصدی ثبت نشده</p>';
  drawMiniChart();
}

function renderExamsTable(){
  const tbody=document.getElementById('et-body');
  const empty=document.getElementById('et-empty');
  const thead=document.getElementById('et-head');
  if(!S.exams.length){tbody.innerHTML='';thead.style.display='none';empty.style.display='block';return;}
  thead.style.display='';empty.style.display='none';
  tbody.innerHTML=[...S.exams].reverse().map(ex=>{
    const t=examTotal(ex);
    const sc=S.subjects.filter(s=>ex.subjects?.[s]?.pct!=null).length;
    const tdR=S.subjects.reduce((a,s)=>a+(ex.subjects?.[s]?.todos||[]).filter(t=>!t.done).length,0);
    const hasN=S.subjects.some(s=>ex.subjects?.[s]?.notes);
    const isSelect=ex.examType==='select';
    return`<tr>
      <td style="color:var(--txt3);white-space:nowrap;font-size:12px;font-weight:600">${ex.date}</td>
      <td style="font-weight:700">${esc(ex.name)}</td>
      <td><span class="pbw ${pCls(t)}">${fP(t)}</span></td>
      <td>${isSelect?`<span class="bdg" style="background:rgba(56,189,248,.10);color:var(--B)">انتخابی — ${pN(sc)} درس</span>`:`<span class="bdg by">${pN(sc)} درس</span>`}</td>
      <td>${tdR?`<span class="bdg bb">${pN(tdR)} TODO</span> `:''}${hasN?'<span class="bdg by" style="font-size:10px">📝</span>':''} ${!tdR&&!hasN?'<span style="color:var(--txt3);font-size:11px">—</span>':''}</td>
      <td style="white-space:nowrap;display:flex;gap:6px">
        <button class="btn bg bsm" onclick="viewExam('${ex.id}')">👁 مشاهده</button>
        <button class="btn bg bsm" onclick="openAdd('${ex.id}')">✏️</button>
        <button class="btn bd bsm" onclick="deleteExam('${ex.id}')">🗑️</button>
      </td>
    </tr>`;
  }).join('');
}

function renderSubjAnalysis(){
  if(!S.exams.length){document.getElementById('subj-wrap').innerHTML=`<div class="empty"><div class="ei">📚</div><p>ابتدا چند آزمون ثبت کن</p></div>`;return;}
  const css=getComputedStyle(document.documentElement);
  let html='<div class="g2">';
  S.subjects.forEach((s,i)=>{
    const clr=CLR[i%CLR.length];
    const vs=S.exams.map(e=>e.subjects?.[s]?.pct).filter(v=>v!=null&&!isNaN(v));
    if(!vs.length)return;
    const avg=vs.reduce((a,b)=>a+b,0)/vs.length;
    const best=Math.max(...vs),worst=Math.min(...vs);
    const trend=vs.length>1?vs[vs.length-1]-vs[vs.length-2]:null;
    const pend=S.exams.reduce((a,e)=>a+(e.subjects?.[s]?.todos||[]).filter(t=>!t.done).length,0);
    const trendBg=trend!=null?(trend>=0?css.getPropertyValue('--G-d'):css.getPropertyValue('--P-d')):'';
    const trendClr=trend!=null?(trend>=0?css.getPropertyValue('--G'):css.getPropertyValue('--P')):'';
    html+=`<div class="card card-hover">
      <div class="ct" style="color:${clr}"><span class="dot" style="background:${clr};box-shadow:0 0 8px ${clr}55"></span>${esc(s)}</div>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:14px">
        <div>
          <div style="font-size:28px;font-weight:900;letter-spacing:-1px">${avg.toFixed(1)}<span style="font-size:14px;color:var(--txt3);font-weight:600">%</span></div>
          <div style="font-size:10px;color:var(--txt3);font-weight:700;text-transform:uppercase;letter-spacing:.4px">میانگین (${pN(vs.length)} آزمون)</div>
        </div>
        <div style="display:flex;gap:14px">
          <div style="text-align:center">
            <div style="font-size:16px;font-weight:800;color:${css.getPropertyValue('--G')}">${best.toFixed(1)}%</div>
            <div style="font-size:9px;color:var(--txt3);font-weight:700">بهترین</div>
          </div>
          <div style="text-align:center">
            <div style="font-size:16px;font-weight:800;color:${css.getPropertyValue('--P')}">${worst.toFixed(1)}%</div>
            <div style="font-size:9px;color:var(--txt3);font-weight:700">ضعیف‌ترین</div>
          </div>
        </div>
      </div>
      <div class="prw" style="margin-bottom:10px"><div class="prt"><div class="prf" style="width:${Math.max(0,avg)}%;background:${clr}"></div></div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        ${trend!=null?`<span style="font-size:11px;padding:3px 10px;border-radius:7px;background:${trendBg};color:${trendClr};font-weight:700">${trend>=0?'▲':'▼'} ${Math.abs(trend).toFixed(1)}%</span>`:''}
        ${pend?`<span class="bdg bb">${pN(pend)} وظیفه باقی‌مانده</span>`:''}
      </div>
    </div>`;
  });
  html+='</div>';
  document.getElementById('subj-wrap').innerHTML=html;
}

// ════════════════════════════════════════════════════════
// TODOS
// ════════════════════════════════════════════════════════
function populateTodoSubjFilter(){
  var sel=document.getElementById('td-subj-filter');
  if(!sel)return;
  sel.innerHTML=`<option value="all">همه دروس</option>`+S.subjects.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('');
  // also update standalone todo subject select
  var sel2=document.getElementById('std-todo-subj');
  if(sel2)sel2.innerHTML=S.subjects.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('');
}

function renderTodos(){
  const filter=document.getElementById('td-filter').value;
  const subjFilter=document.getElementById('td-subj-filter')?.value||'all';
  const wrap=document.getElementById('td-wrap');
  const stats=document.getElementById('td-stats');
  const css=getComputedStyle(document.documentElement);
  let tot=0,done=0,pend=0;
  const bySub={};
  S.subjects.forEach(s=>{bySub[s]=[];});
  S.exams.forEach(exam=>{
    S.subjects.forEach(s=>{
      (exam.subjects?.[s]?.todos||[]).forEach((t,ti)=>{
        tot++;t.done?done++:pend++;
        bySub[s].push({...t,examId:exam.id,examName:exam.name,examDate:exam.date,ti});
      });
    });
  });
  stats.innerHTML=`
    <span class="bdg by" style="padding:5px 14px;font-size:12px">📋 کل: ${pN(tot)}</span>
    <span class="bdg bb" style="padding:5px 14px;font-size:12px">⏳ باقی‌مانده: ${pN(pend)}</span>
    <span class="bdg" style="background:var(--G-d);color:var(--G);padding:5px 14px;font-size:12px;font-weight:700">✅ انجام‌شده: ${pN(done)}</span>`;
  if(!tot){wrap.innerHTML=`<div class="empty"><div class="ei">✅</div><h3>هیچ وظیفه‌ای ثبت نشده</h3></div>`;return;}
  let html='<div class="g2">',shown=false;
  const subjsToShow=subjFilter==='all'?S.subjects:S.subjects.filter(s=>s===subjFilter);
  subjsToShow.forEach((s,idx)=>{
    const i=S.subjects.indexOf(s);
    const clr=CLR[i%CLR.length];
    let items=bySub[s]||[];
    if(filter==='pending')items=items.filter(t=>!t.done);
    if(filter==='done')items=items.filter(t=>t.done);
    if(!items.length)return;
    shown=true;
    const p=items.filter(t=>!t.done).length,d=items.filter(t=>t.done).length;
    html+=`<div class="card">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--bdr)">
        <div style="display:flex;align-items:center;gap:9px">
          <span class="dot" style="background:${clr};box-shadow:0 0 8px ${clr}55;width:10px;height:10px"></span>
          <span style="font-size:14px;font-weight:800;color:${clr}">${esc(s)}</span>
        </div>
        <div style="display:flex;gap:6px">
          ${p?`<span class="bdg bb">${pN(p)} باقی</span>`:''}
          ${d?`<span class="bdg" style="background:var(--G-d);color:var(--G)">${pN(d)} انجام‌شده</span>`:''}
        </div>
      </div>`;
    items.forEach(t=>{
      const doneBadge=t.done?`background:var(--G-d);color:var(--G)`:`background:var(--acc-d);color:var(--acc)`;
      html+=`<div class="tdi" style="padding:9px 4px">
        <input type="checkbox" class="tdcb" ${t.done?'checked':''} onchange="globalChkTodo('${t.examId}','${esc(s)}',${t.ti},this.checked)">
        <div style="flex:1">
          <div class="tdt ${t.done?'dn':''}" style="font-size:13px">${esc(t.text)}</div>
          <div style="font-size:10px;color:var(--txt3);margin-top:2px;font-weight:600">📝 ${esc(t.examName)} — ${t.examDate}</div>
        </div>
        <span style="font-size:10px;white-space:nowrap;padding:3px 9px;border-radius:7px;${doneBadge};font-weight:700">${t.done?'✅':'⏳'}</span>
      </div>`;
    });
    html+=`</div>`;
  });
  html+='</div>';
  wrap.innerHTML=shown?html:`<div class="empty"><div class="ei">🔍</div><h3>موردی پیدا نشد</h3></div>`;
}

function globalChkTodo(examId,subj,ti,done){
  const exam=S.exams.find(e=>e.id===examId);
  if(!exam||!exam.subjects?.[subj]?.todos)return;
  exam.subjects[subj].todos[ti].done=done;
  saveS();renderTodos();
}

// ════════════════════════════════════════════════════════
// NOTES — جمع‌آوری یادداشت‌ها به تفکیک درس
// ════════════════════════════════════════════════════════
function populateNotesFilter(){
  const sel=document.getElementById('notes-subj-filter');
  if(!sel)return;
  sel.innerHTML=`<option value="all">همه دروس</option>`+S.subjects.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('');
}

function renderNotes(){
  const wrap=document.getElementById('notes-wrap');
  const subjFilter=document.getElementById('notes-subj-filter')?.value||'all';
  if(!wrap)return;

  // collect notes per subject from exams
  const notesBySubj={};
  S.subjects.forEach(s=>{notesBySubj[s]=[];});

  S.exams.forEach(exam=>{
    S.subjects.forEach(s=>{
      const sd=exam.subjects?.[s];
      if(sd?.notes && sd.notes.trim()){
        if(!notesBySubj[s])notesBySubj[s]=[];
        notesBySubj[s].push({examId:exam.id,examName:exam.name,examDate:exam.date,note:sd.notes,subj:s});
      }
    });
    // also collect _pbNotes if present (پاسخبرگ مستقل)
    if(exam._pbNotes?.note && exam._pbNotes.note.trim()){
      const k='__general__';
      if(!notesBySubj[k])notesBySubj[k]=[];
      notesBySubj[k].push({examId:exam.id,examName:exam.name,examDate:exam.date,note:exam._pbNotes.note,subj:'یادداشت کلی'});
    }
    // per-subject notes from _pbNotes
    if(exam._pbNotes?.bySubj){
      Object.entries(exam._pbNotes.bySubj).forEach(([s,data])=>{
        if(data.note&&data.note.trim()){
          if(!notesBySubj[s])notesBySubj[s]=[];
          notesBySubj[s].push({examId:exam.id,examName:exam.name,examDate:exam.date,note:data.note,subj:s});
        }
      });
    }
  });

  const allSubjs=subjFilter==='all'?[...S.subjects,'__general__']:[subjFilter];
  let html='',hasAny=false;

  allSubjs.forEach(s=>{
    const items=(notesBySubj[s]||[]);
    if(!items.length)return;
    hasAny=true;
    const i=S.subjects.indexOf(s);
    const clr=s==='__general__'?'#888':CLR[(i>=0?i:0)%CLR.length];
    const label=s==='__general__'?'📝 یادداشت‌های کلی پاسخبرگ':s;
    html+=`<div style="margin-bottom:26px">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
        <span class="dot" style="background:${clr};width:11px;height:11px;box-shadow:0 0 8px ${clr}66"></span>
        <span style="font-size:17px;font-weight:800;color:${clr}">${esc(label)}</span>
        <span class="bdg by">${pN(items.length)} یادداشت</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px">`;
    items.forEach(n=>{
      html+=`<div class="card card-hover" style="padding:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--bdr)">
          <span style="font-size:12px;font-weight:700;color:var(--acc)">${esc(n.examName)}</span>
          <span style="font-size:10px;color:var(--txt3);font-weight:600">${n.examDate}</span>
        </div>
        <p style="font-size:13px;color:var(--txt2);line-height:1.65;white-space:pre-wrap">${esc(n.note)}</p>
      </div>`;
    });
    html+=`</div></div>`;
  });

  wrap.innerHTML=hasAny?html:`<div class="empty"><div class="ei">📓</div><h3>یادداشتی ثبت نشده</h3><p>از طریق ویرایش آزمون یا نتایج پاسخبرگ یادداشت اضافه کنید</p></div>`;
}

// ════════════════════════════════════════════════════════
// CHARTS
// ════════════════════════════════════════════════════════
function populateSubjSel(){
  document.getElementById('subj-sel').innerHTML=S.subjects.map((s,i)=>`<option value="${i}">${esc(s)}</option>`).join('');
}

function getCSSVar(name){return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}

function noData(ctx,W,H){
  ctx.fillStyle=getCSSVar('--chart-lbl')||'#888';
  ctx.font='13px Vazirmatn,sans-serif';ctx.textAlign='center';
  ctx.fillText('داده کافی وجود ندارد',W/2,H/2);
}

function lineChart(ctx,W,H,labels,data,color){
  const pad={top:28,right:22,bottom:48,left:52};
  const cW=W-pad.left-pad.right,cH=H-pad.top-pad.bottom;
  const vs=data.filter(v=>v!=null&&!isNaN(v));
  if(!vs.length)return;
  const mn=Math.min(...vs,-5),mx=Math.max(...vs,100),rng=mx-mn||1;
  const gridClr=getCSSVar('--chart-grid')||'#eee';
  const lblClr=getCSSVar('--chart-lbl')||'#888';
  const dotClr=getCSSVar('--chart-dot')||'#fff';

  // grid lines
  for(let i=0;i<=5;i++){
    const y=pad.top+(cH/5)*i;
    ctx.strokeStyle=gridClr;ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(pad.left,y);ctx.lineTo(pad.left+cW,y);ctx.stroke();
    ctx.fillStyle=lblClr;ctx.font='10px Vazirmatn,sans-serif';ctx.textAlign='right';
    ctx.fillText((mx-(rng/5)*i).toFixed(0)+'%',pad.left-6,y+4);
  }
  // x labels
  ctx.fillStyle=lblClr;ctx.textAlign='center';ctx.font='10px Vazirmatn,sans-serif';
  labels.forEach((l,i)=>{
    const x=pad.left+(labels.length>1?(cW/(labels.length-1))*i:cW/2);
    ctx.fillText(l,x,H-pad.bottom+14);
  });

  const pts=data.map((v,i)=>({
    x:pad.left+(labels.length>1?(cW/(labels.length-1))*i:cW/2),
    y:v!=null&&!isNaN(v)?pad.top+cH-((v-mn)/rng)*cH:null
  }));
  const valid=pts.filter(p=>p.y!=null);
  if(valid.length<2)return;

  // gradient fill
  ctx.beginPath();let st=false;
  pts.forEach(p=>{if(p.y==null){st=false;return;}if(!st){ctx.moveTo(p.x,p.y);st=true;}else ctx.lineTo(p.x,p.y);});
  ctx.lineTo(valid[valid.length-1].x,pad.top+cH);ctx.lineTo(valid[0].x,pad.top+cH);ctx.closePath();
  const g=ctx.createLinearGradient(0,pad.top,0,pad.top+cH);
  g.addColorStop(0,color+'55');g.addColorStop(1,color+'00');
  ctx.fillStyle=g;ctx.fill();

  // line
  ctx.beginPath();st=false;
  pts.forEach(p=>{if(p.y==null){st=false;return;}if(!st){ctx.moveTo(p.x,p.y);st=true;}else ctx.lineTo(p.x,p.y);});
  ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();

  // dots + labels
  pts.forEach((p,pi)=>{
    if(p.y==null||data[pi]==null)return;
    // outer dot
    ctx.beginPath();ctx.arc(p.x,p.y,5.5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    // inner dot
    ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fillStyle=dotClr;ctx.fill();
    // value label
    ctx.fillStyle=color;ctx.font='bold 10px Vazirmatn,sans-serif';ctx.textAlign='center';
    ctx.fillText(data[pi].toFixed(1)+'%',p.x,p.y-10);
  });
}

function drawMiniChart(){
  const c=document.getElementById('c-mini');const ctx=c.getContext('2d');
  c.width=c.offsetWidth||600;ctx.clearRect(0,0,c.width,c.height);
  const last=S.exams.slice(-6);
  if(last.length<2){noData(ctx,c.width,c.height);return;}
  lineChart(ctx,c.width,c.height,last.map(e=>e.date.slice(5)),last.map(e=>examTotal(e)),getCSSVar('--acc'));
}
function drawTotalChart(){
  const c=document.getElementById('c-total');const ctx=c.getContext('2d');
  c.width=c.offsetWidth||700;ctx.clearRect(0,0,c.width,c.height);
  if(S.exams.length<2){noData(ctx,c.width,c.height);return;}
  lineChart(ctx,c.width,c.height,S.exams.map(e=>e.date.slice(5)),S.exams.map(e=>examTotal(e)),getCSSVar('--acc'));
}
function drawSubjChart(){
  const i=parseInt(document.getElementById('subj-sel').value)||0;
  const s=S.subjects[i];
  const c=document.getElementById('c-subj');const ctx=c.getContext('2d');
  c.width=c.offsetWidth||700;ctx.clearRect(0,0,c.width,c.height);
  const exs=S.exams.filter(e=>e.subjects?.[s]?.pct!=null);
  if(exs.length<2){noData(ctx,c.width,c.height);return;}
  lineChart(ctx,c.width,c.height,exs.map(e=>e.date.slice(5)),exs.map(e=>e.subjects[s].pct),CLR[i%CLR.length]);
}

function drawSpiderChart(){
  const canvas=document.getElementById('c-spider');
  const emptyEl=document.getElementById('c-spider-empty');
  if(!canvas)return;
  const ctx=canvas.getContext('2d');

  // build average per subject across ALL exams (including single-subject)
  const subjectData=S.subjects.map((s,i)=>{
    const vals=S.exams.map(e=>e.subjects?.[s]?.pct).filter(v=>v!=null&&!isNaN(v));
    return{subj:s,idx:i,avg:vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null,count:vals.length};
  }).filter(d=>d.avg!=null);

  canvas.width=canvas.offsetWidth||500;
  ctx.clearRect(0,0,canvas.width,canvas.height);

  if(subjectData.length<3){
    if(emptyEl){emptyEl.style.display='block';canvas.style.display='none';}
    return;
  }
  if(emptyEl){emptyEl.style.display='none';canvas.style.display='block';}

  const W=canvas.width,H=canvas.height;
  const cx=W/2,cy=H/2;
  const R=Math.min(W,H)/2-68;
  const n=subjectData.length;
  const css=getComputedStyle(document.documentElement);
  const accClr=getCSSVar('--acc');
  const gridClr=getCSSVar('--chart-grid');
  const lblClr=getCSSVar('--chart-lbl');

  // grid rings
  const levels=5;
  for(let l=1;l<=levels;l++){
    const r=R*(l/levels);
    ctx.beginPath();
    for(let i=0;i<n;i++){
      const a=(i/n)*Math.PI*2-Math.PI/2;
      const x=cx+r*Math.cos(a),y=cy+r*Math.sin(a);
      i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
    }
    ctx.closePath();
    ctx.strokeStyle=gridClr;ctx.lineWidth=1;ctx.stroke();
    // pct label on top axis
    ctx.fillStyle=lblClr;ctx.font='9px Vazirmatn,sans-serif';ctx.textAlign='center';
    ctx.fillText(Math.round(l/levels*100)+'%',cx+2,cy-r-3);
  }
  // axes
  for(let i=0;i<n;i++){
    const a=(i/n)*Math.PI*2-Math.PI/2;
    ctx.beginPath();ctx.moveTo(cx,cy);
    ctx.lineTo(cx+R*Math.cos(a),cy+R*Math.sin(a));
    ctx.strokeStyle=gridClr;ctx.lineWidth=1;ctx.stroke();
  }

  // data polygon
  ctx.beginPath();
  subjectData.forEach((d,i)=>{
    const a=(i/n)*Math.PI*2-Math.PI/2;
    const r=R*(Math.max(0,Math.min(100,d.avg))/100);
    i===0?ctx.moveTo(cx+r*Math.cos(a),cy+r*Math.sin(a)):ctx.lineTo(cx+r*Math.cos(a),cy+r*Math.sin(a));
  });
  ctx.closePath();
  ctx.fillStyle=accClr+'28';ctx.fill();
  ctx.strokeStyle=accClr;ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.stroke();

  // dots + value labels + subject labels
  subjectData.forEach((d,i)=>{
    const a=(i/n)*Math.PI*2-Math.PI/2;
    const pct=Math.max(0,Math.min(100,d.avg));
    const r=R*(pct/100);
    const dx=cx+r*Math.cos(a),dy=cy+r*Math.sin(a);
    const clr=CLR[d.idx%CLR.length];

    // dot
    ctx.beginPath();ctx.arc(dx,dy,5.5,0,Math.PI*2);ctx.fillStyle=accClr;ctx.fill();
    ctx.beginPath();ctx.arc(dx,dy,3,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();

    // value label near dot
    const vx=cx+(r+16)*Math.cos(a),vy=cy+(r+16)*Math.sin(a);
    ctx.fillStyle=accClr;ctx.font='bold 10px Vazirmatn,sans-serif';ctx.textAlign='center';
    ctx.fillText(pct.toFixed(1)+'%',vx,vy+3);

    // subject label on axis tip
    const lx=cx+(R+42)*Math.cos(a),ly=cy+(R+42)*Math.sin(a);
    const name=d.subj.length>7?d.subj.slice(0,7)+'…':d.subj;
    ctx.fillStyle=clr;ctx.font='bold 11px Vazirmatn,sans-serif';ctx.textAlign='center';
    ctx.fillText(name,lx,ly+4);
    // count label
    ctx.fillStyle=lblClr;ctx.font='9px Vazirmatn,sans-serif';
    ctx.fillText('('+pN(d.count)+')',lx,ly+15);
  });
}

// ════════════════════════════════════════════════════════
// QUESTIONS
// ════════════════════════════════════════════════════════
let qImgs=[];

function openAddQ(){
  qImgs=[];
  document.getElementById('q-subj').innerHTML=S.subjects.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('');
  document.getElementById('q-exam').innerHTML=`<option value="">— بدون آزمون —</option>`+
    [...S.exams].reverse().map(e=>`<option value="${e.id}">${esc(e.name)} (${e.date})</option>`).join('');
  document.getElementById('q-note').value='';
  document.getElementById('q-grade').value='';
  onQSubjChange(); // populate topics for first subject
  renderQGrid();
  document.getElementById('m-qadd').style.display='flex';
}

function renderQGrid(){
  const grid=document.getElementById('q-grid');
  grid.innerHTML=qImgs.map((src,i)=>`
    <div class="img-thumb">
      <img src="${src}" style="cursor:pointer" onclick="openFS(${i})">
      <button class="rm" onclick="removeQImg(${i})">✕</button>
      <div class="num">${pN(i+1)}</div>
    </div>`).join('')+
    `<div class="add-thumb" onclick="document.getElementById('q-file').click()"><span style="font-size:24px">+</span><span>افزودن</span></div>`;
}
function removeQImg(i){qImgs.splice(i,1);renderQGrid();}
function readFile(file){return new Promise(r=>{const fr=new FileReader();fr.onload=e=>r(e.target.result);fr.readAsDataURL(file);});}
async function onQFile(e){
  for(const f of Array.from(e.target.files).filter(f=>f.type.startsWith('image/'))){
    qImgs.push(await readFile(f));
  }
  renderQGrid();e.target.value='';
}
async function onQDrop(e){
  e.preventDefault();e.currentTarget.classList.remove('over');
  for(const f of Array.from(e.dataTransfer.files).filter(f=>f.type.startsWith('image/'))){
    qImgs.push(await readFile(f));
  }
  renderQGrid();
}
function saveQ(){
  if(!qImgs.length){alert('لطفاً حداقل یک تصویر اضافه کن');return;}
  const subj=document.getElementById('q-subj').value;
  const topicId=document.getElementById('q-topic')?.value||'';
  const topicName=topicId?(S.qTopics?.[subj]||[]).find(t=>t.id===topicId)?.name||'':'';
  const grade=document.getElementById('q-grade')?.value||'';
  const examId=document.getElementById('q-exam').value;
  const note=document.getElementById('q-note').value.trim();
  const exam=examId?S.exams.find(e=>e.id===examId):null;
  const qs=loadQs();
  qs.push({id:Date.now().toString(),subj,topicId,topicName,grade,examId,examName:exam?exam.name:'',examDate:exam?exam.date:'',note,imgs:[...qImgs],date:todayJ(),reviews:0});
  saveQs(qs);closeM('m-qadd');renderQs();
}
function deleteQ(id){
  if(!confirm('این سوال حذف شود؟'))return;
  saveQs(loadQs().filter(q=>q.id!==id));renderQs();
}
function addReview(id,event){
  event.stopPropagation();
  const qs=loadQs();const q=qs.find(q=>q.id===id);if(!q)return;
  q.reviews=(q.reviews||0)+1;saveQs(qs);
  document.querySelectorAll('.rv-'+id).forEach(el=>{
    el.textContent='🔁 '+pN(q.reviews);el.className='rev-btn has rv-'+id;
  });
}

function viewQ(id){
  const q=loadQs().find(q=>q.id===id);if(!q)return;
  const imgs=q.imgs||(q.img?[q.img]:[]);
  const rev=q.reviews||0;
  document.getElementById('m-qview-ttl').textContent=`🖼️ ${esc(q.subj)}${q.topicName?' / '+esc(q.topicName):''}${q.examName?' — '+esc(q.examName):''}`;
  fsContext=imgs;
  const GRADE_LABEL={'10':'پایه دهم','11':'پایه یازدهم','12':'پایه دوازدهم'};
  document.getElementById('m-qview-body').innerHTML=`
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:16px">
      <span class="bdg by">${esc(q.subj)}</span>
      ${q.topicName?`<span class="bdg" style="background:var(--G-d);color:var(--G);border-color:rgba(0,200,100,.2)">📂 ${esc(q.topicName)}</span>`:''}
      ${q.grade?`<span class="bdg" style="background:var(--sur2);color:var(--txt2)">🎓 ${GRADE_LABEL[q.grade]||q.grade}</span>`:''}
      ${q.examName?`<span class="bdg bb">${esc(q.examName)} — ${q.examDate}</span>`:''}
      <span style="font-size:11px;color:var(--txt3)">ثبت: ${q.date}</span>
      <span class="bdg" style="background:var(--sur2);color:var(--txt2)">${pN(imgs.length)} تصویر</span>
      <span class="rev-btn ${rev>0?'has':''} rv-${q.id}">${rev>0?'🔁 '+pN(rev):'🔁 ۰'}</span>
      <button onclick="addReview('${q.id}',event)" class="btn bp bsm">+ مرور کردم</button>
    </div>
    ${q.note?`<div style="background:var(--sur2);border-radius:var(--rs);padding:12px;font-size:13px;color:var(--txt2);margin-bottom:16px;border:1px solid var(--bdr)">📝 ${esc(q.note)}</div>`:''}
    <div style="display:flex;flex-direction:column;gap:16px">
      ${imgs.map((src,i)=>`
        <div>
          <div style="font-size:11px;color:var(--txt3);margin-bottom:6px;display:flex;align-items:center;gap:8px;font-weight:700">
            <span>${i===0?'📄 سوال':i===imgs.length-1&&imgs.length>1?'✅ پاسخ':'📎 تصویر '+pN(i+1)}</span>
            <button onclick="openFS(${i})" style="background:var(--sur2);border:1px solid var(--bdr);border-radius:7px;padding:3px 10px;font-size:10px;cursor:pointer;color:var(--txt3);font-family:Vazirmatn,sans-serif;font-weight:700;transition:.2s">⛶ فول‌اسکرین</button>
          </div>
          <img src="${src}" style="width:100%;border-radius:var(--rs);border:1px solid var(--bdr);display:block;cursor:zoom-in" onclick="openFS(${i})">
        </div>`).join('')}
    </div>`;
  document.getElementById('m-qview').style.display='flex';
}

function populateQFilters(){
  const subjSel=document.getElementById('qf-subj');
  const prev=subjSel?.value||'all';
  if(subjSel)subjSel.innerHTML=`<option value="all">همه دروس</option>`+S.subjects.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('');
  if(subjSel&&prev)subjSel.value=prev;
  const examSel=document.getElementById('qf-exam');
  if(examSel)examSel.innerHTML=`<option value="all">همه آزمون‌ها</option>`+[...S.exams].reverse().map(e=>`<option value="${e.id}">${esc(e.name)}</option>`).join('');
  populateQTopicFilter();
}

function populateQTopicFilter(){
  const subj=document.getElementById('qf-subj')?.value||'all';
  const topicSel=document.getElementById('qf-topic');
  if(!topicSel)return;
  const topics=subj==='all'
    ? Object.values(S.qTopics||{}).flat()
    : (S.qTopics?.[subj]||[]);
  // deduplicate by id
  const seen=new Set();
  const uniq=topics.filter(t=>{if(seen.has(t.id))return false;seen.add(t.id);return true;});
  topicSel.innerHTML=`<option value="all">همه مباحث</option>`+uniq.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
}

function onQSubjFilterChange(){
  populateQTopicFilter();
  renderQs();
}

function renderQs(){
  const wrap=document.getElementById('q-wrap');
  let qs=loadQs();
  const fs=document.getElementById('qf-subj')?.value||'all';
  const ftopic=document.getElementById('qf-topic')?.value||'all';
  const fgrade=document.getElementById('qf-grade')?.value||'all';
  const fe=document.getElementById('qf-exam')?.value||'all';
  const fsort=document.getElementById('qf-sort')?.value||'date-new';
  const frev=document.getElementById('qf-rev')?.value||'all';
  if(fs!=='all')qs=qs.filter(q=>q.subj===fs);
  if(ftopic!=='all')qs=qs.filter(q=>q.topicId===ftopic);
  if(fgrade!=='all')qs=qs.filter(q=>q.grade===fgrade);
  if(fe!=='all')qs=qs.filter(q=>q.examId===fe);
  if(frev==='0')qs=qs.filter(q=>(q.reviews||0)===0);
  else if(frev==='1-3')qs=qs.filter(q=>{const r=q.reviews||0;return r>=1&&r<=3;});
  else if(frev==='4+')qs=qs.filter(q=>(q.reviews||0)>=4);
  if(fsort==='date-old')qs=[...qs];
  else if(fsort==='date-new')qs=[...qs].reverse();
  else if(fsort==='rev-most')qs=[...qs].sort((a,b)=>(b.reviews||0)-(a.reviews||0));
  else if(fsort==='rev-least')qs=[...qs].sort((a,b)=>(a.reviews||0)-(b.reviews||0));

  // render active filter chips
  renderQFilterChips(fs,ftopic,fgrade);

  if(!qs.length){wrap.innerHTML=`<div class="empty"><div class="ei">🖼️</div><h3>سوالی ثبت نشده</h3><p>اسکرین‌شات سوالات منتخب را اینجا آپلود کن</p></div>`;return;}

  // group by subject → topic → exam
  const grouped={};
  S.subjects.forEach(s=>{grouped[s]={};});
  qs.forEach(q=>{
    if(!grouped[q.subj])grouped[q.subj]={};
    const tkey=q.topicId||'__notopic__';
    if(!grouped[q.subj][tkey])grouped[q.subj][tkey]={topicId:q.topicId||'',topicName:q.topicName||'بدون مبحث',exams:{}};
    const ekey=q.examId||'__none__';
    if(!grouped[q.subj][tkey].exams[ekey])grouped[q.subj][tkey].exams[ekey]={name:q.examName||'بدون آزمون',date:q.examDate||'',items:[]};
    grouped[q.subj][tkey].exams[ekey].items.push(q);
  });

  const sortItems=items=>{
    if(fsort==='rev-most')return[...items].sort((a,b)=>(b.reviews||0)-(a.reviews||0));
    if(fsort==='rev-least')return[...items].sort((a,b)=>(a.reviews||0)-(b.reviews||0));
    if(fsort==='date-old')return[...items];
    return[...items].reverse();
  };

  const GRADE_LABEL={'10':'دهم','11':'یازدهم','12':'دوازدهم'};

  let html='';
  Object.entries(grouped).forEach(([subj,topics])=>{
    const totalSubj=Object.values(topics).reduce((a,t)=>a+Object.values(t.exams).reduce((b,ex)=>b+ex.items.length,0),0);
    if(!totalSubj)return;
    const si=S.subjects.indexOf(subj);
    const clr=CLR[(si>=0?si:0)%CLR.length];
    const totalRevs=Object.values(topics).reduce((a,t)=>a+Object.values(t.exams).reduce((b,ex)=>b+ex.items.reduce((c,q)=>c+(q.reviews||0),0),0),0);
    html+=`<div style="margin-bottom:32px">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:16px">
        <span class="dot" style="background:${clr};width:12px;height:12px;box-shadow:0 0 10px ${clr}66"></span>
        <span style="font-size:18px;font-weight:800;color:${clr}">${esc(subj)}</span>
        <span class="bdg by">${pN(totalSubj)} سوال</span>
        <span class="bdg" style="background:var(--acc-d);color:var(--acc);border-color:rgba(99,91,255,.2)">🔁 ${pN(totalRevs)} مرور</span>
      </div>`;

    // sort topics: بدون مبحث آخر
    const topicEntries=Object.entries(topics).sort(([a],[b])=>a==='__notopic__'?1:b==='__notopic__'?-1:0);
    topicEntries.forEach(([tkey,tdata])=>{
      const topicTotal=Object.values(tdata.exams).reduce((a,ex)=>a+ex.items.length,0);
      if(!topicTotal)return;
      const isNoTopic=tkey==='__notopic__';
      html+=`<div style="margin-bottom:20px;border:1px solid var(--bdr);border-radius:var(--rs);overflow:hidden">
        <div style="background:var(--sur2);padding:10px 16px;display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--bdr)">
          <span style="font-size:13px;font-weight:800;color:var(--txt)">${isNoTopic?'📌 بدون مبحث':'📂 '+esc(tdata.topicName)}</span>
          <span class="bdg" style="background:var(--sur3)">${pN(topicTotal)} سوال</span>
        </div>
        <div style="padding:14px">`;

      Object.values(tdata.exams).forEach(exg=>{
        const sortedItems=sortItems(exg.items);
        html+=`<div style="margin-bottom:16px">
          <div style="font-size:11px;color:var(--txt3);margin-bottom:10px;font-weight:700">
            <span style="background:var(--sur3);padding:3px 10px;border-radius:7px;border:1px solid var(--bdr)">📝 ${esc(exg.name)}${exg.date?' — '+exg.date:''}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px">`;
        sortedItems.forEach(q=>{
          const imgs=q.imgs||(q.img?[q.img]:[]);
          const thumb=imgs[0]||'';const rev=q.reviews||0;
          const gradeLabel=q.grade?GRADE_LABEL[q.grade]||q.grade:'';
          html+=`<div class="qcard" onclick="viewQ('${q.id}')">
            <div style="position:relative">
              <img class="qcard-img" src="${thumb}" alt="">
              ${imgs.length>1?`<span style="position:absolute;top:7px;left:7px;background:rgba(0,0,0,.7);color:#fff;font-size:10px;padding:2px 8px;border-radius:7px;font-weight:700;backdrop-filter:blur(4px)">${pN(imgs.length)} تصویر</span>`:''}
              ${gradeLabel?`<span style="position:absolute;top:7px;right:7px;background:rgba(30,30,30,.75);color:#fff;font-size:9px;padding:2px 7px;border-radius:6px;font-weight:700">${gradeLabel}</span>`:''}
              ${rev>0?`<span style="position:absolute;bottom:7px;right:7px;background:rgba(99,91,255,.85);color:#fff;font-size:10px;padding:2px 8px;border-radius:7px;font-weight:700">🔁 ${pN(rev)}</span>`:''}
            </div>
            <div class="qcard-body">
              ${q.note?`<div style="font-size:11px;color:var(--txt2);margin-bottom:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(q.note)}</div>`:''}
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                <button class="rev-btn ${rev>0?'has':''} rv-${q.id}" onclick="addReview('${q.id}',event)">🔁 ${rev>0?pN(rev)+' مرور':'مرور'}</button>
                <button class="btn bd bxs" onclick="event.stopPropagation();deleteQ('${q.id}')">🗑️</button>
              </div>
            </div>
          </div>`;
        });
        html+=`</div></div>`;
      });
      html+=`</div></div>`;
    });
    html+=`</div>`;
  });
  wrap.innerHTML=html||`<div class="empty"><div class="ei">🔍</div><h3>موردی پیدا نشد</h3></div>`;
}

function renderQFilterChips(fs,ftopic,fgrade){
  const box=document.getElementById('qf-topic-chips');
  if(!box)return;
  const chips=[];
  if(fs!=='all')chips.push(`<span style="background:var(--acc-d);color:var(--acc);padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;border:1px solid rgba(99,91,255,.25)">📚 ${esc(fs)}</span>`);
  if(ftopic!=='all'){
    // find topic name
    let tname=ftopic;
    Object.values(S.qTopics||{}).flat().forEach(t=>{if(t.id===ftopic)tname=t.name;});
    chips.push(`<span style="background:var(--G-d);color:var(--G);padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;border:1px solid rgba(0,200,100,.2)">📂 ${esc(tname)}</span>`);
  }
  const GL={'10':'دهم','11':'یازدهم','12':'دوازدهم'};
  if(fgrade!=='all')chips.push(`<span style="background:var(--sur2);color:var(--txt2);padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;border:1px solid var(--bdr)">🎓 پایه ${GL[fgrade]||fgrade}</span>`);
  box.style.display=chips.length?'flex':'none';
  box.innerHTML=chips.join('');
}

// ── Q Topic Manager ──────────────────────────────────────
function openQTopicMgr(){
  const sel=document.getElementById('qtm-subj');
  sel.innerHTML=S.subjects.map(s=>`<option value="${esc(s)}">${esc(s)}</option>`).join('');
  renderQTopicMgrList();
  document.getElementById('m-qtopic-mgr').style.display='flex';
}
function renderQTopicMgrList(){
  const subj=document.getElementById('qtm-subj').value;
  const topics=S.qTopics?.[subj]||[];
  const list=document.getElementById('qtm-list');
  list.innerHTML=topics.length
    ? topics.map((t,i)=>`<div style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:var(--sur2);border-radius:var(--rs);border:1px solid var(--bdr);margin-bottom:8px">
        <span style="flex:1;font-size:13px;font-weight:600">📂 ${esc(t.name)}</span>
        <button class="btn bd bxs" onclick="rmQTopicItem('${esc(subj)}',${i})">حذف</button>
      </div>`).join('')
    : `<div style="text-align:center;color:var(--txt3);font-size:12px;padding:16px">مبحثی برای این درس تعریف نشده</div>`;
}
function addQTopicItem(){
  const subj=document.getElementById('qtm-subj').value;
  const inp=document.getElementById('qtm-inp');
  const name=inp.value.trim();if(!name)return;
  if(!S.qTopics)S.qTopics={};
  if(!S.qTopics[subj])S.qTopics[subj]=[];
  if(S.qTopics[subj].find(t=>t.name===name)){alert('این مبحث قبلاً وجود دارد');return;}
  S.qTopics[subj].push({id:'qt_'+Date.now(),name});
  inp.value='';saveS();renderQTopicMgrList();
  // refresh topic dropdowns
  populateQTopicFilter();
  onQSubjChange();
}
function rmQTopicItem(subj,i){
  if(!confirm('این مبحث حذف شود؟ سوالات مرتبط بدون مبحث می‌مانند.'))return;
  const topicId=S.qTopics[subj]?.[i]?.id;
  S.qTopics[subj].splice(i,1);
  saveS();renderQTopicMgrList();
  // clear topicId from questions with this topic
  if(topicId){
    const qs=loadQs().map(q=>q.topicId===topicId?{...q,topicId:'',topicName:''}:q);
    saveQs(qs);
  }
  populateQTopicFilter();onQSubjChange();
}

// populate topic select in add-question modal when subject changes
function onQSubjChange(){
  const subj=document.getElementById('q-subj')?.value;
  const topicSel=document.getElementById('q-topic');
  if(!topicSel)return;
  const topics=(S.qTopics&&subj)?S.qTopics[subj]||[]:[];
  topicSel.innerHTML=`<option value="">— بدون مبحث —</option>`+topics.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
}

function quickAddQTopic(){
  const subj=document.getElementById('q-subj')?.value;
  if(!subj){alert('ابتدا یک درس انتخاب کن');return;}
  const name=prompt('نام مبحث جدید برای «'+subj+'»:');
  if(!name||!name.trim())return;
  if(!S.qTopics)S.qTopics={};
  if(!S.qTopics[subj])S.qTopics[subj]=[];
  if(S.qTopics[subj].find(t=>t.name===name.trim())){alert('این مبحث قبلاً وجود دارد');return;}
  const newTopic={id:'qt_'+Date.now(),name:name.trim()};
  S.qTopics[subj].push(newTopic);
  saveS();onQSubjChange();
  // auto-select the new topic
  setTimeout(()=>{
    const sel=document.getElementById('q-topic');
    if(sel)sel.value=newTopic.id;
  },50);
}

// ════════════════════════════════════════════════════════
// FULLSCREEN
// ════════════════════════════════════════════════════════
let fsContext=[],fsIdx=0;
function openFS(idx){
  fsIdx=idx;
  document.getElementById('fso').style.display='flex';
  updateFS();
  const show=fsContext.length>1;
  document.getElementById('fso-prev').style.display=show?'flex':'none';
  document.getElementById('fso-next').style.display=show?'flex':'none';
}
function updateFS(){
  document.getElementById('fso-img').src=fsContext[fsIdx];
  document.getElementById('fso-count').textContent=fsContext.length>1?`${pN(fsIdx+1)} / ${pN(fsContext.length)}`:'';
}
function fsNav(dir){fsIdx=(fsIdx+dir+fsContext.length)%fsContext.length;updateFS();}
function closeFS(){document.getElementById('fso').style.display='none';}

// ════════════════════════════════════════════════════════
// SUBJECT MANAGER
// ════════════════════════════════════════════════════════
function openSubjMgr(){renderSubjMgrList();document.getElementById('m-subj').style.display='flex';}
function renderSubjMgrList(){
  document.getElementById('subj-mgr-list').innerHTML=S.subjects.map((s,i)=>`
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;padding:8px 12px;background:var(--sur2);border-radius:var(--rs);border:1px solid var(--bdr)">
      <span class="dot" style="background:${CLR[i%CLR.length]};box-shadow:0 0 8px ${CLR[i%CLR.length]}55;width:10px;height:10px"></span>
      <span style="flex:1;font-size:13px;font-weight:600">${esc(s)}</span>
      <button class="btn bd bxs" onclick="rmSubjItem(${i})">حذف</button>
    </div>`).join('');
}
function rmSubjItem(i){S.subjects.splice(i,1);renderSubjMgrList();}
function addSubjItem(){
  const inp=document.getElementById('new-subj-inp');const n=inp.value.trim();if(!n)return;
  if(S.subjects.includes(n)){alert('این درس قبلاً وجود دارد');return;}
  S.subjects.push(n);inp.value='';renderSubjMgrList();
}
function saveSubjs(){saveS();closeM('m-subj');populateSubjSel();refresh();}

// ════════════════════════════════════════════════════════
// SETTINGS
// ════════════════════════════════════════════════════════
function changeField(){
  const f=document.getElementById('field-sel').value;
  if(confirm('دروس با دروس پیش‌فرض این رشته جایگزین می‌شوند. ادامه می‌دهی؟')){
    S.field=f;S.subjects=[...FIELDS[f]];saveS();populateSubjSel();refresh();
  }
}
function exportData(){
  loadQsAsync().then(qs=>{
    var allData={
      version:2,
      exportDate:new Date().toLocaleDateString('fa-IR'),
      // ── اطلاعات آزمون‌ها
      exams:S.exams,
      subjects:S.subjects,
      // ── گزارش کار روزانه
      gz:S.gz,
      // ── سوالات
      questions:qs,
      // ── برنامه هفتگی
      weeklyPlan:JSON.parse(localStorage.getItem('az_wplan')||'[[],[],[],[],[],[],[]]'),
      weeklyPlanDone:JSON.parse(localStorage.getItem('az_wplan_done')||'{}'),
      weeklyGoalTarget:parseInt(localStorage.getItem('az_wg_target'))||35,
      // ── دروس عمومی
      omoomi:JSON.parse(localStorage.getItem('az_omoomi')||'[]'),
      // ── تنظیمات
      theme:localStorage.getItem('az_theme')||'mkpro',
    };
    var ts=new Date().toISOString().slice(0,10);
    const blob=new Blob([JSON.stringify(allData,null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='mehranfar-backup-'+ts+'.json';a.click();
  });
}
function exportCSV(){
  if(!S.gz.length){alert('هنوز گزارشی ثبت نشده');return;}
  var subjs=getGzSubjects();
  var headers=['تاریخ','حال','یادداشت','هدف فردا','کل ساعت','کل تست'].concat(
    subjs.map(function(s){return s+' (ساعت)';}),
    subjs.map(function(s){return s+' (تست)';})
  );
  var GZ_M={5:'عالی',4:'خوب',3:'معمولی',2:'خسته',1:'ضعیف'};
  var rows=S.gz.slice().sort(function(a,b){return a.date>b.date?1:-1;}).map(function(g){
    var totalH=Object.values(g.subjects||{}).reduce(function(a,v){return a+(v.hours||0);},0);
    var totalT=Object.values(g.subjects||{}).reduce(function(a,v){return a+(v.tests||0);},0);
    var row=[g.date,g.mood?GZ_M[g.mood]:'',g.note||'',g.goal||'',totalH.toFixed(2),totalT];
    subjs.forEach(function(s){row.push(g.subjects&&g.subjects[s]?(g.subjects[s].hours||0).toFixed(2):'0');});
    subjs.forEach(function(s){row.push(g.subjects&&g.subjects[s]?(g.subjects[s].tests||0):'0');});
    return row.map(function(c){return '"'+String(c).replace(/"/g,'""')+'"';});
  });
  var csv='\uFEFF'+[headers.map(function(h){return'"'+h+'"';}).join(',')].concat(rows.map(function(r){return r.join(',');})).join('\n');
  var blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
  var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='azmooneto-gozaresh.csv';a.click();
}
function importData(e){
  const file=e.target.files[0];if(!file)return;
  const r=new FileReader();
  r.onload=ev=>{
    try{
      const d=JSON.parse(ev.target.result);
      if(d.exams)S.exams=d.exams;
      if(d.subjects)S.subjects=d.subjects;
      if(d.gz)S.gz=d.gz;
      if(d.questions)saveQs(d.questions);
      if(d.weeklyPlan)localStorage.setItem('az_wplan',JSON.stringify(d.weeklyPlan));
      if(d.weeklyPlanDone)localStorage.setItem('az_wplan_done',JSON.stringify(d.weeklyPlanDone));
      if(d.weeklyGoalTarget)localStorage.setItem('az_wg_target',d.weeklyGoalTarget);
      if(d.omoomi)localStorage.setItem('az_omoomi',JSON.stringify(d.omoomi));
      if(d.theme)localStorage.setItem('az_theme',d.theme);
      saveS();refresh();populateSubjSel();
      alert('داده‌ها با موفقیت وارد شد ✓');
    }catch{alert('فایل معتبر نیست');}
  };
  r.readAsText(file);e.target.value='';
}
function clearAll(){
  if(!confirm('همه داده‌ها حذف می‌شود؟'))return;
  S.exams=[];saveS();refresh();
}

// ════════════════════════════════════════════════════════
// THEME SWITCHER
// ════════════════════════════════════════════════════════
function updateThemeBadges(t){
  ['pro','mkpro','glass','ember','aurora','mehranfar','sticker','japan'].forEach(function(id){
    var el=document.getElementById('tcb-'+id);
    if(el)el.textContent=t===id?'● فعال':'● انتخاب';
  });
}

function setTheme(t){
  document.documentElement.setAttribute('data-theme',t);
  localStorage.setItem('az_theme',t);
  ['pro','mkpro','glass','ember','aurora','mehranfar','sticker','japan','shadow'].forEach(function(id){
    var el=document.getElementById('tc-'+id);
    if(el)el.classList.toggle('active',t===id);
  });
  updateThemeBadges(t);
  var metaTheme={pro:'#0F1629',mkpro:'#0A140A',glass:'#04050D',ember:'#0C0A0A',aurora:'#050C12',mehranfar:'#060B05',sticker:'#E8E4D9',japan:'#1A0A0C',shadow:'#1C1C1E'};
  document.querySelector('meta[name="theme-color"]').content=metaTheme[t]||'#0F1629';
  // redraw charts
  setTimeout(()=>{
    if(document.getElementById('sec-dashboard').classList.contains('active'))drawMiniChart();
    if(document.getElementById('sec-charts').classList.contains('active')){drawTotalChart();drawSubjChart();}
  },120);
}

// ════════════════════════════════════════════════════════
// INIT
// ════════════════════════════════════════════════════════
window.addEventListener('load',()=>{
  // sync theme cards with saved theme
  const t=document.documentElement.getAttribute('data-theme')||'pro';
  ['pro','mkpro','glass','ember','aurora','mehranfar','sticker','japan','shadow'].forEach(function(id){
    var el=document.getElementById('tc-'+id);
    if(el)el.classList.toggle('active',t===id);
  });
  updateThemeBadges(t);

  // بارگذاری سوالات از IndexedDB (شامل migrate از localStorage)
  loadQsAsync().then(()=>{
    populateSubjSel();refresh();
  });

  // Ctrl+V paste for question modal AND pasakhbarg inline Q
  document.addEventListener('paste',async e=>{
    // Check if we're in the questions add modal
    if(document.getElementById('m-qadd').style.display!=='none'){
      for(const item of Array.from(e.clipboardData.items)){
        if(item.type.startsWith('image/'))qImgs.push(await readFile(item.getAsFile()));
      }
      renderQGrid();
      return;
    }
    // Check if we're in pasakhbarg results with an active qs tab
    if(_pbActiveQSubj&&_pbActiveQSubj.idx!==null&&document.getElementById('sec-pasakhbarg').classList.contains('active')){
      for(const item of Array.from(e.clipboardData.items)){
        if(item.type.startsWith('image/')){
          await pbPasteInlineQ(item.getAsFile());
        }
      }
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown',e=>{
    if(document.getElementById('fso').style.display==='flex'){
      if(e.key==='Escape')closeFS();
      if(e.key==='ArrowRight')fsNav(-1);
      if(e.key==='ArrowLeft')fsNav(1);
    }
  });

  // Chart resize
  let resizeTimer;
  window.addEventListener('resize',()=>{
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(()=>{
      if(document.getElementById('sec-dashboard').classList.contains('active'))drawMiniChart();
      if(document.getElementById('sec-charts').classList.contains('active')){drawTotalChart();drawSubjChart();drawSpiderChart();}
    },200);
  });
});

// ════════════════════════════════════════════════════════
// PASAKHBARG — پاسخبرگ
// ════════════════════════════════════════════════════════

let PB={
  config:[],      // [{subj,idx,nums:[]}]
  answers:{},     // {num:{val:1|2|3|4|null, late:bool}}
  key:{},         // {num:1|2|3|4|null}
  flags:{},       // {num:{time:bool, doubt:bool, doubtOpts:[]}}
  timerMin:60, timerTotal:0, timeLeft:0,
  timesUp:false, timerInterval:null, timerPaused:false, timerMode:'manual',
  linkedExamId:null, isNewExam:false, phase:'setup',
  subjOrder:[],         // ترتیب سفارشی: [idx, ...]
  pbMode:'normal',      // 'normal' | 'booklet'
  booklets:[],          // [{name, subjIdxs:[], timerMin}]
  bookletConfigs:[],    // at runtime
  activeBookletIdx:0,
  bookletTimeLeft:0,
  bookletInterval:null,
};

// ── مرحله ۱: تنظیمات ──────────────────────────────────
function pbInitSetup(){
  // init subjOrder
  if(!PB.subjOrder||PB.subjOrder.length!==S.subjects.length)
    PB.subjOrder=S.subjects.map((_,i)=>i);

  const tbody=document.getElementById('pb-subj-tbody');
  tbody.innerHTML=PB.subjOrder.map((si,rowPos)=>{
    const s=S.subjects[si];
    const clr=CLR[si%CLR.length];
    return`<tr>
      <td><input type="checkbox" id="pb-chk-${si}" checked style="accent-color:${clr};width:16px;height:16px;cursor:pointer" onchange="pbAutoCalcTotal()"></td>
      <td style="white-space:nowrap">
        <span style="font-weight:700;color:${clr}">${esc(s)}</span>
      </td>
      <td style="white-space:nowrap">
        <button onclick="pbMoveSubj(${rowPos},-1)" style="border:none;background:var(--sur3);border-radius:4px;padding:1px 6px;cursor:pointer;font-size:14px;line-height:1.4" title="بالاتر">↑</button>
        <button onclick="pbMoveSubj(${rowPos},1)"  style="border:none;background:var(--sur3);border-radius:4px;padding:1px 6px;cursor:pointer;font-size:14px;line-height:1.4;margin-right:2px" title="پایین‌تر">↓</button>
      </td>
      <td><input type="number" id="pb-cnt-${si}" value="30" min="1" max="9999" class="pb-nf" style="width:72px" oninput="pbAutoCalcTotal()"></td>
      <td>
        <select id="pb-mode-${si}" class="pb-ni" onchange="pbModeChange(${si})">
          <option value="seq">ترتیبی</option>
          <option value="rand">تصادفی از بازه</option>
        </select>
      </td>
      <td id="pb-params-${si}" style="white-space:nowrap">
        <span style="font-size:11px;color:var(--txt3)">از سوال</span>
        <input type="number" id="pb-from-${si}" value="${si*100+1}" min="1" class="pb-nf">
        <span style="font-size:11px;color:var(--txt3)">فاصله</span>
        <input type="number" id="pb-step-${si}" value="1" min="1" class="pb-nf">
      </td>
    </tr>`;
  }).join('');

  // sync mode buttons
  const mNorm=document.getElementById('pb-mode-btn-normal');
  const mBook=document.getElementById('pb-mode-btn-booklet');
  if(mNorm)mNorm.className='btn bsm '+(PB.pbMode==='normal'?'bp':'bg');
  if(mBook)mBook.className='btn bsm '+(PB.pbMode==='booklet'?'bp':'bg');
  pbRenderBookletManager();

  // exam dropdown
  const sel=document.getElementById('pb-link-exam');
  sel.innerHTML=`<option value="">— مستقل —</option><option value="__new__">➕ ایجاد آزمون جدید</option>`+
    [...S.exams].reverse().map(e=>`<option value="${e.id}">${esc(e.name)} (${e.date})</option>`).join('');

  // set default date for new exam
  document.getElementById('pb-new-exam-date').value=todayJ();
  document.getElementById('pb-new-exam-wrap').style.display='none';

  pbShowStage('setup');
  pbAutoCalcTotal();
}

// جابجایی ترتیب درس‌ها
function pbMoveSubj(rowPos,dir){
  const newPos=rowPos+dir;
  if(newPos<0||newPos>=PB.subjOrder.length)return;
  [PB.subjOrder[rowPos],PB.subjOrder[newPos]]=[PB.subjOrder[newPos],PB.subjOrder[rowPos]];
  pbInitSetup();
}

// ── دفترچه‌ای ──
function pbSetPbMode(mode){
  PB.pbMode=mode;
  const mNorm=document.getElementById('pb-mode-btn-normal');
  const mBook=document.getElementById('pb-mode-btn-booklet');
  if(mNorm)mNorm.className='btn bsm '+(mode==='normal'?'bp':'bg');
  if(mBook)mBook.className='btn bsm '+(mode==='booklet'?'bp':'bg');
  pbRenderBookletManager();
}

function pbRenderBookletManager(){
  const wrap=document.getElementById('pb-booklet-manager');
  if(!wrap)return;
  if(PB.pbMode!=='booklet'){wrap.style.display='none';return;}
  wrap.style.display='';
  if(!PB.booklets||!PB.booklets.length)
    PB.booklets=[{name:'دفترچه ۱',subjIdxs:[...PB.subjOrder],timerMin:45}];
  let html='<div style="font-size:12px;color:var(--txt3);margin-bottom:10px">برای هر دفترچه، دروس و زمان را مشخص کن. بعد از پایان زمان هر دفترچه، آزمون خودکار به دفترچه بعدی می‌رود.</div>';
  PB.booklets.forEach((bk,bi)=>{
    html+=`<div style="border:1.5px solid var(--bdr);border-radius:var(--rs);padding:12px;margin-bottom:10px;background:var(--sur2)">
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
        <input type="text" value="${esc(bk.name)}" style="flex:1;min-width:100px;font-weight:700;font-size:13px" oninput="PB.booklets[${bi}].name=this.value">
        <label style="font-size:11px;color:var(--txt3)">زمان:</label>
        <input type="number" value="${bk.timerMin||45}" min="1" max="480" style="width:64px;text-align:center" oninput="PB.booklets[${bi}].timerMin=parseInt(this.value)||45">
        <label style="font-size:11px;color:var(--txt3)">دقیقه</label>
        <button onclick="pbRemoveBooklet(${bi})" style="border:none;background:var(--P-d,rgba(232,25,44,.15));color:var(--P);border-radius:4px;padding:3px 8px;cursor:pointer;font-size:11px;font-weight:700">حذف</button>
      </div>
      <div style="font-size:11px;color:var(--txt3);margin-bottom:6px">دروس این دفترچه (تیک بزن):</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        ${S.subjects.map((s,si)=>{
          const inThis=bk.subjIdxs.includes(si);
          const clr=CLR[si%CLR.length];
          return`<button onclick="pbToggleSubjInBooklet(${bi},${si})" 
            style="font-size:11px;padding:4px 12px;border-radius:20px;border:1.5px solid ${inThis?clr:'var(--bdr)'};background:${inThis?clr+'22':'transparent'};color:${inThis?clr:'var(--txt3)'};cursor:pointer;font-weight:700">
            ${esc(s)}
          </button>`;
        }).join('')}
      </div>
    </div>`;
  });
  html+=`<button onclick="pbAddBooklet()" class="btn bg bsm" style="width:100%;margin-top:4px">+ افزودن دفترچه جدید</button>`;
  wrap.innerHTML=html;
}

function pbToggleSubjInBooklet(bi,si){
  const bk=PB.booklets[bi];if(!bk)return;
  const idx=bk.subjIdxs.indexOf(si);
  if(idx>=0)bk.subjIdxs.splice(idx,1);
  else bk.subjIdxs.push(si);
  pbRenderBookletManager();
}
function pbAddBooklet(){
  PB.booklets.push({name:'دفترچه '+(PB.booklets.length+1),subjIdxs:[],timerMin:45});
  pbRenderBookletManager();
}
function pbRemoveBooklet(bi){
  if(PB.booklets.length<=1){alert('حداقل یک دفترچه باید وجود داشته باشد');return;}
  PB.booklets.splice(bi,1);
  pbRenderBookletManager();
}

// ── سفارشی ──
function pbSaveCustomConfig(){
  const cfg={
    subjOrder:[...PB.subjOrder],
    pbMode:PB.pbMode,
    booklets:JSON.parse(JSON.stringify(PB.booklets)),
    timerMode:document.getElementById('pb-timer-auto-wrap').style.display==='none'?'manual':'auto',
    timerMin:parseInt(document.getElementById('pb-timer-min')?.value)||60,
    subjects:{},
  };
  S.subjects.forEach((s,si)=>{
    cfg.subjects[s]={
      checked:document.getElementById('pb-chk-'+si)?.checked??true,
      cnt:parseInt(document.getElementById('pb-cnt-'+si)?.value)||30,
    };
  });
  localStorage.setItem('az_pb_custom',JSON.stringify(cfg));
  alert('پیکربندی سفارشی ذخیره شد ✓');
}

function pbLoadCustomConfig(){
  let cfg;
  try{cfg=JSON.parse(localStorage.getItem('az_pb_custom')||'null');}catch(e){cfg=null;}
  if(!cfg){alert('هنوز پیکربندی سفارشی ذخیره نشده');return;}
  if(cfg.subjOrder&&cfg.subjOrder.length===S.subjects.length) PB.subjOrder=[...cfg.subjOrder];
  PB.pbMode=cfg.pbMode||'normal';
  PB.booklets=cfg.booklets||[];
  pbInitSetup();
  // بارگذاری تنظیمات هر درس
  S.subjects.forEach((s,si)=>{
    const sd=cfg.subjects?.[s];if(!sd)return;
    const chk=document.getElementById('pb-chk-'+si);
    if(chk)chk.checked=sd.checked??true;
    const cnt=document.getElementById('pb-cnt-'+si);
    if(cnt)cnt.value=sd.cnt||30;
  });
  if(cfg.timerMode==='auto') pbTimerModeSwitch('auto');
  else{
    pbTimerModeSwitch('manual');
    const el=document.getElementById('pb-timer-min');
    if(el)el.value=cfg.timerMin||60;
  }
  pbAutoCalcTotal();
}

function pbLinkExamChange(){
  const val=document.getElementById('pb-link-exam').value;
  document.getElementById('pb-new-exam-wrap').style.display=val==='__new__'?'block':'none';
  const hint=document.getElementById('pb-link-hint');
  if(val==='__new__')hint.textContent='یک آزمون جدید مستقل ایجاد و نتیجه در آن ذخیره می‌شود';
  else if(val)hint.textContent='نتیجه قابل ذخیره در این آزمون است';
  else hint.textContent='نتیجه فقط نمایش داده می‌شود، ذخیره نمی‌شود';
}

function pbModeChange(i){
  const mode=document.getElementById('pb-mode-'+i).value;
  const prevFrom=document.getElementById('pb-from-'+i)?.value||(i*100+1);
  const cell=document.getElementById('pb-params-'+i);
  if(mode==='seq'){
    cell.innerHTML=`
      <span style="font-size:11px;color:var(--txt3)">از سوال</span>
      <input type="number" id="pb-from-${i}" value="${prevFrom}" min="1" class="pb-nf">
      <span style="font-size:11px;color:var(--txt3)">فاصله</span>
      <input type="number" id="pb-step-${i}" value="1" min="1" class="pb-nf">`;
  }else{
    const to=parseInt(prevFrom)+100;
    cell.innerHTML=`
      <span style="font-size:11px;color:var(--txt3)">از</span>
      <input type="number" id="pb-from-${i}" value="${prevFrom}" min="1" class="pb-nf">
      <span style="font-size:11px;color:var(--txt3)">تا</span>
      <input type="number" id="pb-to-${i}" value="${to}" min="1" class="pb-nf">
      <span style="font-size:11px;color:var(--txt3)">انتخاب</span>
      <input type="number" id="pb-cnt-${i}" value="20" min="1" class="pb-nf" style="width:56px">
      <span style="font-size:11px;color:var(--txt3)">تصادفی</span>`;
  }
}

function pbGenNums(mode,from,to,step,count){
  from=parseInt(from)||1; count=parseInt(count)||1;
  if(mode==='seq'){
    step=Math.max(1,parseInt(step)||1);
    return Array.from({length:count},(_,k)=>from+k*step);
  }else{
    to=parseInt(to)||(from+100);
    const pool=[];for(let n=from;n<=to;n++)pool.push(n);
    for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
    return pool.slice(0,Math.min(count,pool.length)).sort((a,b)=>a-b);
  }
}

function pbStartExam(){
  PB.config=[];PB.answers={};PB.key={};PB.flags={};PB.timesUp=false;

  // از ترتیب سفارشی استفاده می‌کنیم
  (PB.subjOrder.length?PB.subjOrder:S.subjects.map((_,i)=>i)).forEach(si=>{
    const s=S.subjects[si];
    if(!document.getElementById('pb-chk-'+si)?.checked)return;
    const mode=document.getElementById('pb-mode-'+si)?.value||'seq';
    const count=parseInt(document.getElementById('pb-cnt-'+si)?.value)||30;
    const from=document.getElementById('pb-from-'+si)?.value||(si*100+1);
    const step=document.getElementById('pb-step-'+si)?.value||1;
    const to=document.getElementById('pb-to-'+si)?.value||(parseInt(from)+100);
    const nums=pbGenNums(mode,from,to,step,count);
    if(!nums.length)return;
    PB.config.push({subj:s,idx:si,nums,mode});
  });

  if(!PB.config.length){alert('لطفاً حداقل یک درس انتخاب کن');return;}

  // init answers and flags
  PB.config.forEach(cfg=>cfg.nums.forEach(n=>{
    PB.answers[n]={val:null,late:false};
    PB.flags[n]={time:false,doubt:false,doubtOpts:[]};
  }));

  // تنظیم آزمون لینک‌شده
  const linkVal=document.getElementById('pb-link-exam').value;
  PB.isNewExam=(linkVal==='__new__');
  PB.linkedExamId=(!linkVal||linkVal==='__new__')?null:linkVal;
  PB.phase='answer';

  // ── حالت دفترچه‌ای ──
  if(PB.pbMode==='booklet'&&PB.booklets&&PB.booklets.length){
    PB.bookletConfigs=PB.booklets.map(bk=>({
      name:bk.name,
      timerMin:bk.timerMin||45,
      config:PB.config.filter(cfg=>bk.subjIdxs.includes(cfg.idx)),
    })).filter(bk=>bk.config.length>0);
    if(!PB.bookletConfigs.length){alert('هیچ دفترچه‌ای درس فعال ندارد');return;}
    PB.activeBookletIdx=0;
    pbShowStage('answer');
    pbRenderBookletAnswer();
    pbStartBookletTimer();
    return;
  }

  // ── حالت عادی ──
  PB.timerMode = document.getElementById('pb-timer-auto-wrap').style.display==='none' ? 'manual' : 'auto';
  if(PB.timerMode==='auto'){
    let totalSec=0;
    PB.config.forEach(cfg=>{
      const secPerQ=parseInt(document.getElementById('pb-auto-sec-'+cfg.idx)?.value)||60;
      totalSec+=secPerQ*cfg.nums.length;
    });
    PB.timerMin=Math.ceil(totalSec/60);
    PB.timerTotal=totalSec;
  } else {
    PB.timerMin=parseInt(document.getElementById('pb-timer-min').value)||0;
    PB.timerTotal=PB.timerMin*60;
  }
  PB.timeLeft=PB.timerTotal;
  PB.timerPaused=false;

  pbShowStage('answer');
  pbRenderAnswer();
  pbStartTimer();
}

// ── توابع دفترچه‌ای ──
function pbRenderBookletAnswer(){
  const bkCfg=PB.bookletConfigs[PB.activeBookletIdx];
  if(!bkCfg)return;
  // نمایش برچسب دفترچه در تایمر
  const timerWrap=document.getElementById('pb-timer-wrap');
  if(timerWrap){
    timerWrap.style.display='';
    let lbl=document.getElementById('pb-booklet-lbl');
    if(!lbl){lbl=document.createElement('div');lbl.id='pb-booklet-lbl';
      lbl.style='font-size:12px;font-weight:900;color:var(--acc);text-align:center;padding:4px 0';
      timerWrap.prepend(lbl);}
    lbl.textContent=bkCfg.name+' ('+pN(PB.activeBookletIdx+1)+' از '+pN(PB.bookletConfigs.length)+')';
  }
  const body=document.getElementById('pb-answer-body');
  let html='';
  bkCfg.config.forEach(cfg=>{
    const clr=CLR[cfg.idx%CLR.length];
    const hasDetail=subjHasDoubtDetail(cfg.subj);
    html+=`<div class="pb-subj-hd" style="background:${clr}20;border:1px solid ${clr}40;color:${clr}">
      <span class="dot" style="background:${clr};width:10px;height:10px;box-shadow:0 0 8px ${clr}66"></span>
      ${esc(cfg.subj)}
      <span style="font-size:11px;font-weight:600;opacity:.75;margin-right:4px">${pN(cfg.nums.length)} سوال</span>
    </div>`;
    cfg.nums.forEach(num=>{
      const doubtDetailHtml=hasDetail?`<div class="pb-doubt-opts" id="pb-do-${num}">
        <span style="font-size:10px;color:var(--txt3);font-weight:700">شک روی:</span>
        ${[1,2,3,4].map(v=>`<div class="pb-doubt-opt" id="pb-dopt-${num}-${v}" onclick="pbDoubtOptToggle(${num},${v})">${v}</div>`).join('')}
      </div>`:'';
      html+=`<div class="pb-qrow-wrap"><div class="pb-qrow" id="pb-row-${num}">
        <span class="pb-qnum">${pN(num)}</span>
        <div class="pb-circles">${[1,2,3,4].map(v=>`<div class="pb-circle" id="pb-c-${num}-${v}" onclick="pbSelect(${num},${v})">${v}</div>`).join('')}</div>
        <div class="pb-flags">
          <button class="pb-flag-btn flag-time" id="pb-ft-${num}" onclick="pbToggleFlag(${num},'time')">⏱ وقت‌گیر</button>
          <button class="pb-flag-btn flag-doubt" id="pb-fd-${num}" onclick="pbToggleFlag(${num},'doubt')">❓ شک‌دار</button>
        </div>
      </div>${doubtDetailHtml}</div>`;
    });
  });
  body.innerHTML=html;
  pbUpdateLiveInfo();
}

function pbStartBookletTimer(){
  clearInterval(PB.bookletInterval);
  const bkCfg=PB.bookletConfigs[PB.activeBookletIdx];
  if(!bkCfg)return;
  PB.bookletTimeLeft=(bkCfg.timerMin||45)*60;
  const stopBtn=document.getElementById('pb-stop-btn');
  if(stopBtn)stopBtn.style.display='inline-flex';
  pbRenderBookletTimer();
  PB.bookletInterval=setInterval(()=>{
    PB.bookletTimeLeft=Math.max(0,PB.bookletTimeLeft-1);
    pbRenderBookletTimer();
    if(PB.bookletTimeLeft<=0){clearInterval(PB.bookletInterval);pbBookletTimeUp();}
  },1000);
}

function pbRenderBookletTimer(){
  const left=PB.bookletTimeLeft;
  const mm=Math.floor(left/60),ss=left%60;
  const disp=document.getElementById('pb-timer-disp');
  const bar=document.getElementById('pb-timer-bar');
  if(!disp)return;
  disp.textContent=pN(mm)+':'+String(ss).padStart(2,'0').replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[+d]);
  const total=(PB.bookletConfigs[PB.activeBookletIdx]?.timerMin||45)*60;
  const pct=total?(left/total*100):100;
  if(bar){bar.style.width=pct+'%';bar.style.background=pct<=20?'var(--P)':pct<=45?'var(--Y)':'';}
  if(disp)disp.className='pb-timer-display'+(pct<=20?' danger':pct<=45?' warning':'');
}

function pbBookletTimeUp(){
  const nextIdx=PB.activeBookletIdx+1;
  const ov=document.createElement('div');
  ov.className='pb-timeup-overlay';
  if(nextIdx<PB.bookletConfigs.length){
    const nextName=PB.bookletConfigs[nextIdx].name;
    ov.innerHTML=`<div class="pb-timeup-box">
      <div style="font-size:42px;margin-bottom:12px">⏰</div>
      <div style="font-size:19px;font-weight:900;color:var(--acc);margin-bottom:8px">زمان ${esc(PB.bookletConfigs[PB.activeBookletIdx].name)} تمام شد</div>
      <div style="font-size:13px;color:var(--txt2);margin-bottom:20px">حالا نوبت <b style="color:var(--acc)">${esc(nextName)}</b> است</div>
      <button class="btn bp" onclick="pbGoToNextBooklet(${nextIdx});this.closest('.pb-timeup-overlay').remove()">رفتن به ${esc(nextName)}</button>
    </div>`;
  } else {
    PB.timesUp=true;
    ov.innerHTML=`<div class="pb-timeup-box">
      <div style="font-size:42px;margin-bottom:12px">🏁</div>
      <div style="font-size:19px;font-weight:900;color:var(--P);margin-bottom:8px">زمان همه دفترچه‌ها تمام شد</div>
      <button class="btn bp" style="background:var(--G)" onclick="pbGoToKey();this.closest('.pb-timeup-overlay').remove()">ورود کلید پاسخ ▸</button>
    </div>`;
  }
  document.body.appendChild(ov);
}

function pbGoToNextBooklet(idx){
  PB.activeBookletIdx=idx;
  pbRenderBookletAnswer();
  pbStartBookletTimer();
  window.scrollTo({top:0,behavior:'smooth'});
}

function pbShowStage(stage){
  ['setup','answer','key','result'].forEach(s=>{
    document.getElementById('pb-'+s).style.display=s===stage?'block':'none';
  });
}

// ── مرحله ۲: پاسخ‌دهی ─────────────────────────────────
// دروسی که گزینه ثبت شک دقیق دارند
const DOUBT_DETAIL_SUBJS=['زیست‌شناسی','شیمی','زیست','بیولوژی'];
function subjHasDoubtDetail(subjName){
  return DOUBT_DETAIL_SUBJS.some(d=>subjName.includes(d));
}

function pbRenderAnswer(){
  const body=document.getElementById('pb-answer-body');
  let html='';
  PB.config.forEach(cfg=>{
    const clr=CLR[cfg.idx%CLR.length];
    const hasDetail=subjHasDoubtDetail(cfg.subj);
    html+=`<div class="pb-subj-hd" style="background:${clr}20;border:1px solid ${clr}40;color:${clr}">
      <span class="dot" style="background:${clr};width:10px;height:10px;box-shadow:0 0 8px ${clr}66"></span>
      ${esc(cfg.subj)}
      <span style="font-size:11px;font-weight:600;opacity:.75;margin-right:4px">${pN(cfg.nums.length)} سوال</span>
    </div>`;
    cfg.nums.forEach(num=>{
      const doubtDetailHtml=hasDetail?`
        <div class="pb-doubt-opts" id="pb-do-${num}">
          <span style="font-size:10px;color:var(--txt3);font-weight:700">شک روی:</span>
          ${[1,2,3,4].map(v=>`<div class="pb-doubt-opt" id="pb-dopt-${num}-${v}" onclick="pbDoubtOptToggle(${num},${v})">${v}</div>`).join('')}
        </div>`:'';
      html+=`<div class="pb-qrow-wrap">
        <div class="pb-qrow" id="pb-row-${num}">
          <span class="pb-qnum">${pN(num)}</span>
          <div class="pb-circles">
            ${[1,2,3,4].map(v=>`<div class="pb-circle" id="pb-c-${num}-${v}" onclick="pbSelect(${num},${v})">${v}</div>`).join('')}
          </div>
          <div class="pb-flags">
            <button class="pb-flag-btn flag-time" id="pb-ft-${num}" onclick="pbToggleFlag(${num},'time')" title="سوال وقت‌گیر">⏱ وقت‌گیر</button>
            <button class="pb-flag-btn flag-doubt" id="pb-fd-${num}" onclick="pbToggleFlag(${num},'doubt')" title="سوال شک‌دار">❓ شک‌دار</button>
          </div>
        </div>
        ${doubtDetailHtml}
      </div>`;
    });
  });
  body.innerHTML=html;
  pbUpdateLiveInfo();
}

function pbToggleFlag(num,type){
  const f=PB.flags[num];if(!f)return;
  f[type]=!f[type];
  const btn=document.getElementById(`pb-f${type==='time'?'t':'d'}-${num}`);
  if(btn)btn.classList.toggle('active',f[type]);
  // show/hide doubt options panel
  if(type==='doubt'){
    const opts=document.getElementById(`pb-do-${num}`);
    if(opts)opts.classList.toggle('show',f.doubt);
    if(!f.doubt){f.doubtOpts=[];[1,2,3,4].forEach(v=>{const el=document.getElementById(`pb-dopt-${num}-${v}`);if(el)el.classList.remove('sel');});}
  }
}

function pbDoubtOptToggle(num,val){
  const f=PB.flags[num];if(!f)return;
  const idx=f.doubtOpts.indexOf(val);
  if(idx>=0)f.doubtOpts.splice(idx,1);
  else f.doubtOpts.push(val);
  [1,2,3,4].forEach(v=>{
    const el=document.getElementById(`pb-dopt-${num}-${v}`);
    if(el)el.classList.toggle('sel',f.doubtOpts.includes(v));
  });
}

function pbSelect(num,val){
  const ans=PB.answers[num];if(!ans)return;
  ans.val=ans.val===val?null:val;
  ans.late=PB.timesUp;
  // update circles
  [1,2,3,4].forEach(v=>{
    const c=document.getElementById(`pb-c-${num}-${v}`);
    if(c)c.classList.toggle('sel',ans.val===v);
  });
  // update row
  const row=document.getElementById('pb-row-'+num);
  if(row){
    row.classList.remove('answered','answered-late');
    if(ans.val!==null)row.classList.add(ans.late?'answered-late':'answered');
  }
  pbUpdateLiveInfo();
}

function pbUpdateLiveInfo(){
  const allNums=Object.keys(PB.answers);
  const answered=allNums.filter(n=>PB.answers[n].val!==null&&!PB.answers[n].late).length;
  document.getElementById('pb-live-info').textContent=pN(answered)+' / '+pN(allNums.length);
}

// ── تایمر ─────────────────────────────────────────────
function pbTimerModeSwitch(mode){
  const manualWrap=document.getElementById('pb-timer-manual-wrap');
  const autoWrap=document.getElementById('pb-timer-auto-wrap');
  const manualBtn=document.getElementById('pb-timer-mode-manual-btn');
  const autoBtn=document.getElementById('pb-timer-mode-auto-btn');
  if(mode==='auto'){
    manualWrap.style.display='none';
    autoWrap.style.display='block';
    manualBtn.classList.replace('bp','bg');
    autoBtn.classList.replace('bg','bp');
    pbInitAutoTimerRows();
  } else {
    manualWrap.style.display='block';
    autoWrap.style.display='none';
    autoBtn.classList.replace('bp','bg');
    manualBtn.classList.replace('bg','bp');
  }
}

function pbInitAutoTimerRows(){
  const tbody=document.getElementById('pb-subj-tbody');
  const rows=document.getElementById('pb-timer-auto-rows');
  if(!rows)return;
  // default seconds per subject type
  const DEFAULTS={'ریاضی':90,'فیزیک':120,'شیمی':90,'زیست':80,'زیست‌شناسی':80,'عربی':60,'ادبیات':60,'دینی':60,'زبان':50,'تاریخ':60,'جغرافیا':60,'اقتصاد':60,'فلسفه':60,'روانشناسی':60};
  function getDefault(name){for(const k in DEFAULTS){if(name.includes(k))return DEFAULTS[k];}return 60;}
  let html='<table style="width:100%;border-collapse:collapse;font-size:12px">';
  html+='<tr><th style="text-align:right;padding:3px 0;color:var(--txt3)">درس</th><th style="text-align:center;padding:3px 0;color:var(--txt3)">ثانیه/سوال</th><th style="text-align:center;padding:3px 0;color:var(--txt3)">سوال</th><th style="text-align:left;padding:3px 0;color:var(--txt3)">زمان</th></tr>';
  const order2=PB.subjOrder&&PB.subjOrder.length?PB.subjOrder:S.subjects.map((_,i)=>i);
  order2.forEach(si=>{
    const s=S.subjects[si];
    const def=getDefault(s);
    const clr=CLR[si%CLR.length];
    html+=`<tr id="pb-auto-row-${si}" style="display:none">
      <td style="padding:4px 0;font-weight:700;color:${clr}">${esc(s)}</td>
      <td style="padding:4px 6px;text-align:center"><input type="number" id="pb-auto-sec-${si}" value="${def}" min="10" max="600" style="width:58px;text-align:center;background:var(--sur3);border:1px solid var(--brd);border-radius:6px;padding:3px 4px;color:var(--txt1);font-family:Vazirmatn,sans-serif;font-size:12px" oninput="pbAutoCalcTotal()"></td>
      <td style="padding:4px 0;text-align:center;color:var(--txt2)" id="pb-auto-cnt-${si}">--</td>
      <td style="padding:4px 0;text-align:left;color:var(--txt2)" id="pb-auto-time-${si}">--</td>
    </tr>`;
  });
  html+='</table>';
  rows.innerHTML=html;
  pbAutoCalcTotal();
}

function pbAutoCalcTotal(){
  let totalSec=0;
  const order=PB.subjOrder&&PB.subjOrder.length?PB.subjOrder:S.subjects.map((_,i)=>i);
  order.forEach(si=>{
    const chk=document.getElementById('pb-chk-'+si);
    const row=document.getElementById('pb-auto-row-'+si);
    if(!chk)return;
    if(chk.checked){
      if(row)row.style.display='';
      const cnt=parseInt(document.getElementById('pb-cnt-'+si)?.value)||30;
      const sec=parseInt(document.getElementById('pb-auto-sec-'+si)?.value)||60;
      const subjSec=sec*cnt;
      totalSec+=subjSec;
      const cntEl=document.getElementById('pb-auto-cnt-'+si);
      const timeEl=document.getElementById('pb-auto-time-'+si);
      if(cntEl)cntEl.textContent=pN(cnt);
      if(timeEl){const m=Math.floor(subjSec/60),s2=subjSec%60;timeEl.textContent=pN(m)+'دق '+(s2?pN(s2)+'ث':'');}
    } else {
      if(row)row.style.display='none';
    }
  });
  const el=document.getElementById('pb-timer-auto-total');
  if(el){const m=Math.floor(totalSec/60),s2=totalSec%60;el.textContent=pN(m)+' دقیقه '+(s2?'و '+pN(s2)+' ثانیه':'');}
}

function pbToggleTimer(){
  const btn=document.getElementById('pb-stop-btn');
  if(PB.timerPaused){
    // resume
    PB.timerPaused=false;
    if(btn){btn.textContent='⏸ توقف';btn.style.background='var(--P)';}
    PB.timerInterval=setInterval(()=>{
      PB.timeLeft=Math.max(0,PB.timeLeft-1);
      pbRenderTimer();
      if(PB.timeLeft<=0){clearInterval(PB.timerInterval);PB.timesUp=true;pbTimeUp();}
    },1000);
  } else {
    // pause
    PB.timerPaused=true;
    clearInterval(PB.timerInterval);
    if(btn){btn.textContent='▶ ادامه';btn.style.background='var(--G)';}
  }
}

function pbStartTimer(){
  if(!PB.timerTotal){
    document.getElementById('pb-timer-wrap').style.display='none';
    return;
  }
  const stopBtn=document.getElementById('pb-stop-btn');
  if(stopBtn)stopBtn.style.display='inline-flex';
  pbRenderTimer();
  PB.timerInterval=setInterval(()=>{
    PB.timeLeft=Math.max(0,PB.timeLeft-1);
    pbRenderTimer();
    if(PB.timeLeft<=0){clearInterval(PB.timerInterval);PB.timesUp=true;pbTimeUp();}
  },1000);
}

function pbRenderTimer(){
  const left=PB.timeLeft;
  const mm=Math.floor(left/60),ss=left%60;
  const disp=document.getElementById('pb-timer-disp');
  const bar=document.getElementById('pb-timer-bar');
  if(!disp)return;
  disp.textContent=pN(mm)+':'+String(ss).padStart(2,'0').replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
  const pct=PB.timerTotal?((left/PB.timerTotal)*100):100;
  bar.style.width=pct+'%';
  if(pct<=20){bar.style.background='var(--P)';disp.className='pb-timer-display danger';}
  else if(pct<=45){bar.style.background='var(--Y)';disp.className='pb-timer-display warning';}
  else{bar.style.background='';disp.className='pb-timer-display';}
}

function pbTimeUp(){
  // هشدار
  const ov=document.createElement('div');
  ov.className='pb-timeup-overlay';
  ov.innerHTML=`<div class="pb-timeup-box">
    <div style="font-size:48px;margin-bottom:14px">⏰</div>
    <div style="font-size:22px;font-weight:900;color:var(--P);margin-bottom:10px">زمان قانونی به پایان رسید</div>
    <div style="font-size:13px;color:var(--txt2);margin-bottom:22px;line-height:1.7">
      می‌توانی به پاسخ‌دهی ادامه دهی،<br>اما پاسخ‌های بعدی در <b>درصد نهایی تأثیر نخواهند داشت</b>.
    </div>
    <button class="btn bp" style="background:var(--P);box-shadow:none;padding:10px 28px" onclick="this.closest('.pb-timeup-overlay').remove()">متوجه شدم</button>
  </div>`;
  document.body.appendChild(ov);
  // تغییر ظاهر تایمر
  const wrap=document.getElementById('pb-timer-wrap');
  if(wrap){wrap.style.borderColor='var(--P)';wrap.style.background='rgba(255,71,87,.07)';}
  const disp=document.getElementById('pb-timer-disp');
  if(disp){disp.textContent='۰۰:۰۰';disp.className='pb-timer-display danger';}
}

function pbGoToKey(){
  clearInterval(PB.timerInterval);
  clearInterval(PB.bookletInterval);
  pbShowStage('key');
  pbRenderKey();
}

// ── مرحله ۳: ورود کلید ────────────────────────────────
function pbRenderKey(){
  const body=document.getElementById('pb-key-body');
  let html='';
  PB.config.forEach(cfg=>{
    const clr=CLR[cfg.idx%CLR.length];
    html+=`<div style="margin-bottom:22px">
      <div class="pb-subj-hd" style="background:${clr}20;border:1px solid ${clr}40;color:${clr}">
        <span class="dot" style="background:${clr};width:10px;height:10px"></span>
        ${esc(cfg.subj)}
      </div>
      <div class="pb-key-grid">`;
    cfg.nums.forEach(num=>{
      const isLate=PB.answers[num]?.late;
      const ansVal=PB.answers[num]?.val;
      const flagF=PB.flags[num];
      const flagBadges=[
        flagF?.time?`<span style="font-size:9px;padding:1px 6px;border-radius:4px;background:var(--Y-d);color:var(--Y);font-weight:700">⏱</span>`:'',
        flagF?.doubt?`<span style="font-size:9px;padding:1px 6px;border-radius:4px;background:rgba(168,85,247,.18);color:var(--V);font-weight:700">❓</span>`:''
      ].join('');
      html+=`<div class="pb-key-row" id="pbkr-${num}">
        <span class="pb-key-num">${pN(num)}${flagBadges}</span>
        ${[1,2,3,4].map(v=>{
          const isSel=ansVal===v;
          // for late answers, show what they selected but in gray
          let cls='pb-key-circ';
          if(isLate&&isSel)cls+=' sel'; // will be overridden after key entry in results
          return`<div class="${cls}" id="pb-k-${num}-${v}" onclick="pbKeySelect(${num},${v})" ${isLate?'style="opacity:.55"':''}>${v}</div>`;
        }).join('')}
        ${isLate?`<span class="pb-late-badge" title="بعد از وقت قانونی پاسخ داده شد">⏰ دیر</span>`:''}
      </div>`;
    });
    html+=`</div></div>`;
  });
  body.innerHTML=html;
  // restore saved key
  Object.entries(PB.key).forEach(([num,val])=>{
    if(val){const el=document.getElementById(`pb-k-${num}-${val}`);if(el)el.classList.add('sel');}
  });
}

function pbKeySelect(num,val){
  PB.key[num]=PB.key[num]===val?null:val;
  [1,2,3,4].forEach(v=>{
    const el=document.getElementById(`pb-k-${num}-${v}`);
    if(el)el.classList.toggle('sel',PB.key[num]===v);
  });
}

// ── مرحله ۴: نتایج ────────────────────────────────────
function pbShowResults(){
  pbShowStage('result');
  pbRenderResults();
  pbInitResultNotes();
}

function pbRenderResults(){
  const body=document.getElementById('pb-result-body');
  let totCor=0,totWrong=0,totUn=0,totLate=0;

  // per-subject calculation
  const subjRes=PB.config.map(cfg=>{
    let cor=0,wr=0,un=0,late=0,lateCor=0,lateWr=0;
    cfg.nums.forEach(num=>{
      const ans=PB.answers[num];const key=PB.key[num];
      if(!ans)return;
      if(ans.late){
        late++;totLate++;
        // still calculate result for late questions (for display only, not percentage)
        if(ans.val===null)lateWr++; // treat unanswered-late same as not answered
        else if(key&&ans.val===key)lateCor++;
        else lateWr++;
        return;
      }
      if(ans.val===null){un++;totUn++;}
      else if(key&&ans.val===key){cor++;totCor++;}
      else{wr++;totWrong++;}
    });
    const tot=cfg.nums.length-late;
    const pct=tot>0?((cor*3-wr)/(tot*3))*100:null;
    return{...cfg,cor,wr,un,late,lateCor,lateWr,pct};
  });

  const inTime=totCor+totWrong+totUn;
  const overallPct=inTime>0?((totCor*3-totWrong)/(inTime*3))*100:null;

  let html='';

  // stats bar
  html+=`<div class="pb-stat-grid">
    <div class="pb-stat-box" style="background:var(--acc-d);border-color:var(--acc)">
      <div class="pb-stat-val" style="color:var(--acc)">${overallPct!=null?overallPct.toFixed(1)+'%':'—'}</div>
      <div class="pb-stat-lbl">درصد کل</div>
    </div>
    <div class="pb-stat-box" style="background:var(--G-d);border-color:var(--G)">
      <div class="pb-stat-val" style="color:var(--G)">${pN(totCor)}</div>
      <div class="pb-stat-lbl">✓ صحیح</div>
    </div>
    <div class="pb-stat-box" style="background:var(--P-d);border-color:var(--P)">
      <div class="pb-stat-val" style="color:var(--P)">${pN(totWrong)}</div>
      <div class="pb-stat-lbl">✗ غلط</div>
    </div>
    <div class="pb-stat-box" style="background:var(--Y-d);border-color:var(--Y)">
      <div class="pb-stat-val" style="color:var(--Y)">${pN(totUn)}</div>
      <div class="pb-stat-lbl">○ نزده</div>
    </div>
  </div>`;

  if(totLate){
    html+=`<div style="font-size:12px;color:#888;background:rgba(100,100,100,.1);border:1px solid #666;border-radius:var(--rs);padding:10px 16px;margin-bottom:16px">
      ⏰ ${pN(totLate)} سوال بعد از اتمام وقت قانونی — در درصد نهایی محاسبه نشد (ولی نتیجه‌شان در کلید نشان داده می‌شود)
    </div>`;
  }

  // legend
  html+=`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px">
    <span style="font-size:12px;font-weight:700;background:var(--G-d);color:var(--G);padding:4px 12px;border-radius:7px">🟢 صحیح</span>
    <span style="font-size:12px;font-weight:700;background:var(--P-d);color:var(--P);padding:4px 12px;border-radius:7px">🔴 غلط</span>
    <span style="font-size:12px;font-weight:700;background:var(--Y-d);color:var(--Y);padding:4px 12px;border-radius:7px">🟡 نزده</span>
    <span style="font-size:12px;font-weight:700;background:rgba(100,100,100,.12);color:#888;padding:4px 12px;border-radius:7px">⬛ بعد از وقت (نمایش ولی بی‌تأثیر)</span>
    <span style="font-size:12px;font-weight:700;background:transparent;color:var(--G);border:2px solid var(--G);padding:2px 12px;border-radius:7px">دایره خالی = جواب صحیح</span>
    <span style="font-size:12px;font-weight:700;background:rgba(168,85,247,.15);color:var(--V);padding:4px 12px;border-radius:7px">❓ شک‌دار</span>
    <span style="font-size:12px;font-weight:700;background:var(--Y-d);color:var(--Y);padding:4px 12px;border-radius:7px">⏱ وقت‌گیر</span>
  </div>`;

  // per-subject detail
  subjRes.forEach(sr=>{
    const clr=CLR[sr.idx%CLR.length];
    html+=`<div style="margin-bottom:28px">
      <div class="pb-subj-hd" style="background:${clr}20;border:1px solid ${clr}40;color:${clr}">
        <span class="dot" style="background:${clr};width:10px;height:10px"></span>
        ${esc(sr.subj)}
        <span style="font-size:22px;font-weight:900;margin-right:auto;letter-spacing:-1px">${sr.pct!=null?sr.pct.toFixed(1)+'%':'—'}</span>
        <span style="font-size:11px;font-weight:700;opacity:.8">✓${pN(sr.cor)} ✗${pN(sr.wr)} ○${pN(sr.un)}${sr.late?` ⏰${pN(sr.late)}(✓${pN(sr.lateCor)} ✗${pN(sr.lateWr)})`:''}</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:7px">`;

    sr.nums.forEach(num=>{
      const ans=PB.answers[num];const key=PB.key[num];
      const isLate=ans?.late;
      const flagF=PB.flags[num];

      let rowCls='pb-qrow no-hover ';
      let rowStyle='';
      if(isLate){
        // for late: show correct/wrong with different shade
        if(!ans||ans.val===null)rowCls+='res-late';
        else if(key&&ans.val===key){ rowCls+='res-late'; rowStyle='border-color:var(--G)!important;background:rgba(0,199,129,.07)!important'; }
        else{ rowCls+='res-late'; rowStyle='border-color:var(--P)!important;background:rgba(255,71,87,.07)!important'; }
      }else if(!ans||ans.val===null)rowCls+='res-unanswered';
      else if(key&&ans.val===key)rowCls+='res-correct';
      else rowCls+='res-wrong';

      const circles=[1,2,3,4].map(v=>{
        const isSel=ans?.val===v;
        const isKey=key===v;
        let cls='pb-circle ';
        if(isLate){
          if(isSel&&isKey)cls+='res-late-correct';
          else if(isSel&&!isKey)cls+='res-late-wrong';
          else if(!isSel&&isKey)cls+='res-late-key-mark';
          else cls+='res-blank';
        }else{
          if(isSel&&isKey)cls+='res-correct';
          else if(isSel&&!isKey)cls+='res-wrong';
          else if(!isSel&&isKey)cls+='res-key';
          else cls+='res-blank';
        }
        return`<div class="${cls}">${v}</div>`;
      }).join('');

      const flagBadges=[
        flagF?.time?`<span style="font-size:9px;padding:1px 5px;border-radius:4px;background:var(--Y-d);color:var(--Y);font-weight:700">⏱</span>`:'',
        flagF?.doubt?`<span style="font-size:9px;padding:1px 5px;border-radius:4px;background:rgba(168,85,247,.18);color:var(--V);font-weight:700">❓${flagF.doubtOpts.length?'('+flagF.doubtOpts.join(',')+')'  :''}</span>`:''
      ].filter(Boolean).join(' ');

      html+=`<div class="${rowCls}" ${rowStyle?`style="${rowStyle}"`:''}> 
        <span class="pb-qnum">${pN(num)}${isLate?` <span class="pb-late-badge">⏰ دیر</span>`:''}${flagBadges?` <span>${flagBadges}</span>`:''}</span>
        <div class="pb-circles">${circles}</div>
        ${!key?`<span style="font-size:10px;color:var(--txt3)">بدون کلید</span>`:''}
      </div>`;
    });
    html+=`</div></div>`;
  });

  body.innerHTML=html;

  // save button
  const saveBtn=document.getElementById('pb-save-btn');
  saveBtn.style.display=(PB.linkedExamId||PB.isNewExam)?'inline-flex':'none';

  // doubt analysis
  pbRenderDoubtAnalysis(subjRes);

  // spider chart
  if(subjRes.filter(s=>s.pct!=null).length>=3){
    document.getElementById('pb-spider-wrap').style.display='block';
    setTimeout(()=>pbDrawSpider(subjRes),80);
  } else {
    document.getElementById('pb-spider-wrap').style.display='none';
  }
}

function pbRenderDoubtAnalysis(subjRes){
  // collect all doubt questions per subject
  const hasDoubt=Object.values(PB.flags).some(f=>f.doubt);
  const wrap=document.getElementById('pb-doubt-analysis');
  const statsBody=document.getElementById('pb-doubt-stats-body');
  if(!hasDoubt){wrap.style.display='none';return;}
  wrap.style.display='block';

  let html='<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px">';
  PB.config.forEach(cfg=>{
    const doubts=cfg.nums.filter(num=>PB.flags[num]?.doubt);
    if(!doubts.length)return;
    let dCor=0,dWrong=0,dUn=0;
    doubts.forEach(num=>{
      const ans=PB.answers[num]; const key=PB.key[num];
      if(!ans||ans.val===null)dUn++;
      else if(key&&ans.val===key)dCor++;
      else dWrong++;
    });
    const clr=CLR[cfg.idx%CLR.length];
    const pct=doubts.length>0?((dCor*3-dWrong)/(doubts.length*3)*100):null;
    html+=`<div style="background:var(--sur2);border:1px solid var(--bdr);border-radius:var(--rs);padding:14px">
      <div style="font-weight:800;color:${clr};margin-bottom:10px;font-size:13px">${esc(cfg.subj)}</div>
      <div style="font-size:11px;color:var(--txt3);margin-bottom:6px">از ${pN(doubts.length)} سوال شک‌دار:</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <span style="background:var(--G-d);color:var(--G);padding:3px 10px;border-radius:7px;font-size:12px;font-weight:700">✓ ${pN(dCor)}</span>
        <span style="background:var(--P-d);color:var(--P);padding:3px 10px;border-radius:7px;font-size:12px;font-weight:700">✗ ${pN(dWrong)}</span>
        <span style="background:var(--Y-d);color:var(--Y);padding:3px 10px;border-radius:7px;font-size:12px;font-weight:700">○ ${pN(dUn)}</span>
        ${pct!=null?`<span style="background:var(--acc-d);color:var(--acc);padding:3px 10px;border-radius:7px;font-size:12px;font-weight:700">${pct.toFixed(1)}%</span>`:''}
      </div>
    </div>`;
  });
  html+='</div>';
  statsBody.innerHTML=html;
}

function pbDrawSpider(subjRes){
  const canvas=document.getElementById('pb-spider-canvas');
  if(!canvas)return;
  const ctx=canvas.getContext('2d');
  const data=subjRes.filter(s=>s.pct!=null);
  if(data.length<3)return;

  const W=canvas.width,H=canvas.height;
  ctx.clearRect(0,0,W,H);
  const cx=W/2,cy=H/2;
  const R=Math.min(W,H)/2-60;
  const n=data.length;
  const css=getComputedStyle(document.documentElement);
  const accClr=css.getPropertyValue('--acc').trim()||'#635BFF';
  const gridClr=css.getPropertyValue('--chart-grid').trim()||'#E8ECF8';
  const lblClr=css.getPropertyValue('--chart-lbl').trim()||'#8896BB';
  const txtClr=css.getPropertyValue('--txt').trim()||'#1A2040';

  // draw grid
  const levels=5;
  for(let l=1;l<=levels;l++){
    const r=R*(l/levels);
    ctx.beginPath();
    for(let i=0;i<n;i++){
      const a=(i/n)*Math.PI*2-Math.PI/2;
      const x=cx+r*Math.cos(a),y=cy+r*Math.sin(a);
      i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
    }
    ctx.closePath();
    ctx.strokeStyle=gridClr;ctx.lineWidth=1;ctx.stroke();
    // level label
    const pctVal=Math.round((l/levels)*100);
    ctx.fillStyle=lblClr;ctx.font='10px Vazirmatn,sans-serif';ctx.textAlign='center';
    ctx.fillText(pctVal+'%',cx,cy-r+3);
  }

  // draw axes
  for(let i=0;i<n;i++){
    const a=(i/n)*Math.PI*2-Math.PI/2;
    ctx.beginPath();ctx.moveTo(cx,cy);
    ctx.lineTo(cx+R*Math.cos(a),cy+R*Math.sin(a));
    ctx.strokeStyle=gridClr;ctx.lineWidth=1;ctx.stroke();
  }

  // draw data polygon
  ctx.beginPath();
  data.forEach((sr,i)=>{
    const a=(i/n)*Math.PI*2-Math.PI/2;
    const pct=Math.max(0,Math.min(100,sr.pct));
    const r=R*(pct/100);
    const x=cx+r*Math.cos(a),y=cy+r*Math.sin(a);
    i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
  });
  ctx.closePath();
  ctx.fillStyle=accClr+'33';ctx.fill();
  ctx.strokeStyle=accClr;ctx.lineWidth=2.5;ctx.stroke();

  // draw dots
  data.forEach((sr,i)=>{
    const a=(i/n)*Math.PI*2-Math.PI/2;
    const pct=Math.max(0,Math.min(100,sr.pct));
    const r=R*(pct/100);
    const x=cx+r*Math.cos(a),y=cy+r*Math.sin(a);
    ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle=accClr;ctx.fill();
    ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
    // value label
    ctx.fillStyle=accClr;ctx.font='bold 10px Vazirmatn,sans-serif';ctx.textAlign='center';
    const lx=cx+(r+18)*Math.cos(a),ly=cy+(r+18)*Math.sin(a);
    ctx.fillText(pct.toFixed(0)+'%',lx,ly);
  });

  // draw subject labels
  data.forEach((sr,i)=>{
    const a=(i/n)*Math.PI*2-Math.PI/2;
    const lx=cx+(R+36)*Math.cos(a),ly=cy+(R+36)*Math.sin(a);
    const clr=CLR[sr.idx%CLR.length];
    ctx.fillStyle=clr;ctx.font='bold 11px Vazirmatn,sans-serif';ctx.textAlign='center';
    // wrap long names
    const name=sr.subj.length>6?sr.subj.slice(0,6)+'…':sr.subj;
    ctx.fillText(name,lx,ly);
  });
}

function pbSaveToExams(){
  let exam=null;

  if(PB.isNewExam){
    // create new exam
    const name=document.getElementById('pb-new-exam-name')?.value?.trim()||'آزمون پاسخبرگ';
    const date=document.getElementById('pb-new-exam-date')?.value?.trim()||todayJ();
    exam={id:Date.now().toString(),name,date,subjects:{},examType:'full'};
    S.exams.push(exam);
  } else {
    if(!PB.linkedExamId)return;
    exam=S.exams.find(e=>e.id===PB.linkedExamId);
    if(!exam){alert('آزمون پیدا نشد');return;}
    if(!exam.subjects)exam.subjects={};
  }

  PB.config.forEach(cfg=>{
    let cor=0,wr=0,un=0,tot=0;
    cfg.nums.forEach(num=>{
      const ans=PB.answers[num];const key=PB.key[num];
      if(!ans||ans.late)return;
      tot++;
      if(ans.val===null)un++;
      else if(key&&ans.val===key)cor++;
      else wr++;
    });
    if(!tot)return;
    if(!exam.subjects[cfg.subj])exam.subjects[cfg.subj]={};
    exam.subjects[cfg.subj].total=tot;
    exam.subjects[cfg.subj].wrong=wr;
    exam.subjects[cfg.subj].unanswered=un;
    exam.subjects[cfg.subj].pct=calcPct(tot,wr,un);
  });
  saveS();refresh();
  alert('نتایج با موفقیت در آزمون ذخیره شد ✓');
  document.getElementById('pb-save-btn').style.display='none';
}

function pbRestart(){
  clearInterval(PB.timerInterval);
  PB={config:[],answers:{},key:{},flags:{},timerMin:60,timerTotal:0,timeLeft:0,timesUp:false,timerInterval:null,timerPaused:false,timerMode:'manual',linkedExamId:null,isNewExam:false,phase:'setup',subjOrder:[],pbMode:'normal',booklets:[],bookletConfigs:[],activeBookletIdx:0,bookletTimeLeft:0,bookletInterval:null};
  pbShowStage('setup');
  pbInitSetup();
}

// ── نتایج: TODO و یادداشت به تفکیک درس ───────────────
// _pbResultData: {general:{note,todos}, bySubj:{[subjName]:{note,todos:[],questions:[]}}}
let _pbResultData={general:{note:'',todos:[]},bySubj:{}};
let _pbActiveQSubj={idx:null,subj:null};

function pbInitResultNotes(){
  _pbResultData={general:{note:'',todos:[]},bySubj:{}};
  _pbPendingImgs={};
  _pbActiveQSubj={idx:null,subj:null};
  PB.config.forEach(cfg=>{
    _pbResultData.bySubj[cfg.subj]={note:'',todos:[],questions:[]};
  });
  pbRenderResultNotesSection();
}

function pbRenderResultNotesSection(){
  // reset general
  const genNote=document.getElementById('pb-result-note-general');
  if(genNote)genNote.value=_pbResultData.general.note||'';

  const wrap=document.getElementById('pb-result-subj-notes');
  if(!wrap)return;
  let html='<div class="g2">';
  PB.config.forEach(cfg=>{
    const i=cfg.idx;
    const clr=CLR[i%CLR.length];
    const data=_pbResultData.bySubj[cfg.subj]||{note:'',todos:[],questions:[]};
    const todos=data.todos||[];
    const questions=data.questions||[];
    const qCount=questions.length;
    const todoCount=todos.filter(t=>!t.done).length;

    html+=`<div class="res-tab-card" id="rcard-${i}">
      <div class="res-tab-subj-hd">
        <span class="dot" style="background:${clr};box-shadow:0 0 10px ${clr}66;width:10px;height:10px;border-radius:50%;flex-shrink:0"></span>
        <span style="font-size:14px;font-weight:900;color:${clr};flex:1">${esc(cfg.subj)}</span>
        ${todoCount?`<span class="bdg bb" style="font-size:10px">${pN(todoCount)} وظیفه</span>`:''}
        ${qCount?`<span class="bdg" style="background:var(--G-d);color:var(--G);border-color:rgba(0,199,129,.2);font-size:10px">${pN(qCount)} سوال</span>`:''}
      </div>
      <div class="res-tab-head">
        <button class="res-tab-btn active" onclick="pbSwitchTab(${i},'note',this)">📝 یادداشت</button>
        <button class="res-tab-btn" onclick="pbSwitchTab(${i},'todos',this)">✅ وظایف ${todoCount?`<span style="font-size:9px;background:var(--acc);color:#fff;border-radius:10px;padding:1px 5px;margin-right:2px">${pN(todoCount)}</span>`:''}</button>
        <button class="res-tab-btn" onclick="pbSwitchTab(${i},'qs',this)">🖼️ سوالات ${qCount?`<span style="font-size:9px;background:var(--G);color:#fff;border-radius:10px;padding:1px 5px;margin-right:2px">${pN(qCount)}</span>`:''}</button>
      </div>

      <!-- Tab: یادداشت -->
      <div class="res-tab-pane active" id="rtab-${i}-note">
        <textarea id="pb-rnote-${i}" class="nta" placeholder="یادداشت برای ${esc(cfg.subj)}..." style="min-height:80px">${esc(data.note||'')}</textarea>
      </div>

      <!-- Tab: وظایف -->
      <div class="res-tab-pane" id="rtab-${i}-todos">
        <div class="tdl" id="pb-rtdl-${i}">
          ${todos.map((t,ti)=>`<div class="tdi" id="pb-rtdi-${i}-${ti}">
            <input type="checkbox" class="tdcb" ${t.done?'checked':''} onchange="pbResultChkTodo(${i},'${esc(cfg.subj)}',${ti},this.checked)">
            <span class="tdt ${t.done?'dn':''}" style="flex:1">${esc(t.text)}</span>
            <button class="tddl" onclick="pbResultDelTodo(${i},'${esc(cfg.subj)}',${ti})">✕</button>
          </div>`).join('')||`<div style="text-align:center;padding:16px 0;font-size:12px;color:var(--txt3)">هنوز وظیفه‌ای اضافه نشده</div>`}
        </div>
        <div class="tdadd" style="margin-top:8px">
          <input id="pb-rtdinp-${i}" placeholder="وظیفه جدید..." onkeydown="if(event.key==='Enter')pbResultAddTodo(${i},'${esc(cfg.subj)}')" style="font-size:12px;padding:7px 11px">
          <button class="btn bp bxs" onclick="pbResultAddTodo(${i},'${esc(cfg.subj)}')">+ افزودن</button>
        </div>
      </div>

      <!-- Tab: سوالات منتخب -->
      <div class="res-tab-pane" id="rtab-${i}-qs">
        <!-- will be populated by pbRenderInlineQTab when tab is activated -->
        <div style="text-align:center;padding:20px;font-size:12px;color:var(--txt3)">برای افزودن سوال روی تب "🖼️ سوالات" کلیک کن</div>
      </div>
    </div>`;
  });
  html+='</div>';
  wrap.innerHTML=html;
}

function pbResultAddTodo(idx,subj){
  const inp=document.getElementById(`pb-rtdinp-${idx}`);
  const txt=inp?.value?.trim();if(!txt)return;
  if(!_pbResultData.bySubj[subj])_pbResultData.bySubj[subj]={note:'',todos:[]};
  _pbResultData.bySubj[subj].todos.push({text:txt,done:false});
  inp.value='';pbRenderResultNotesSection();
}

function pbResultChkTodo(idx,subj,ti,done){
  if(!_pbResultData.bySubj[subj]?.todos)return;
  _pbResultData.bySubj[subj].todos[ti].done=done;
  pbRenderResultNotesSection();
}

function pbResultDelTodo(idx,subj,ti){
  if(!_pbResultData.bySubj[subj]?.todos)return;
  _pbResultData.bySubj[subj].todos.splice(ti,1);
  pbRenderResultNotesSection();
}

// ── Tab switcher ──────────────────────────────────────────────
function pbSwitchTab(cardIdx,tabName,btn){
  // deactivate all tab buttons and panes in this card
  const card=document.getElementById('rcard-'+cardIdx);
  if(!card)return;
  card.querySelectorAll('.res-tab-btn').forEach(b=>b.classList.remove('active'));
  card.querySelectorAll('.res-tab-pane').forEach(p=>p.classList.remove('active'));
  btn.classList.add('active');
  const pane=document.getElementById('rtab-'+cardIdx+'-'+tabName);
  if(pane)pane.classList.add('active');
  // set active subject for Ctrl+V paste
  if(tabName==='qs'){
    const cfg=PB.config.find(c=>c.idx===cardIdx);
    if(cfg){
      _pbActiveQSubj={idx:cardIdx,subj:cfg.subj};
      // render inline Q tab fresh
      pbRenderInlineQTab(cardIdx,cfg.subj);
    }
  }else{
    _pbActiveQSubj={idx:null,subj:null};
  }
}

// ── Inline question upload — pending buffer approach ──────────────
// buffer: {subjIdx: {imgs:[], note:''}}
var _pbPendingImgs={};  // {subj: [base64,...]}

function pbInlineQOpen(idx,subj){
  // Set active context so Ctrl+V works
  _pbActiveQSubj={idx,subj};
  const fi=document.getElementById('pb-inline-q-file');
  if(fi){fi.value='';fi.dataset.idx=idx;fi.dataset.subj=subj;fi.click();}
}

async function pbInlineQFile(e){
  const idx=parseInt(e.target.dataset.idx);
  const subj=e.target.dataset.subj;
  if(!subj&&subj!==0)return;
  if(!_pbPendingImgs[subj])_pbPendingImgs[subj]=[];
  for(const f of Array.from(e.target.files).filter(f=>f.type.startsWith('image/'))){
    _pbPendingImgs[subj].push(await readFile(f));
  }
  e.target.value='';
  pbRenderInlineQTab(idx,subj);
}

// Called by paste event (global) when pasakhbarg is active
async function pbPasteInlineQ(imgFile){
  const ctx=_pbActiveQSubj;
  if(!ctx||ctx.idx===null)return;
  if(!_pbPendingImgs[ctx.subj])_pbPendingImgs[ctx.subj]=[];
  _pbPendingImgs[ctx.subj].push(await readFile(imgFile));
  pbRenderInlineQTab(ctx.idx,ctx.subj);
}

function pbCommitPendingQ(idx,subj){
  const pending=_pbPendingImgs[subj]||[];
  if(!pending.length){alert('ابتدا حداقل یک تصویر اضافه کن');return;}
  if(!_pbResultData.bySubj[subj])_pbResultData.bySubj[subj]={note:'',todos:[],questions:[]};
  if(!_pbResultData.bySubj[subj].questions)_pbResultData.bySubj[subj].questions=[];
  const noteInp=document.getElementById('pb-rqnote-'+idx);
  const noteTxt=noteInp?noteInp.value.trim():'';
  _pbResultData.bySubj[subj].questions.push({imgs:[...pending],note:noteTxt});
  _pbPendingImgs[subj]=[];
  if(noteInp)noteInp.value='';
  pbRenderInlineQTab(idx,subj);
  // update card header badges
  pbRenderResultNotesSection();
  // switch to qs tab
  const card=document.getElementById('rcard-'+idx);
  if(card){const qBtn=card.querySelectorAll('.res-tab-btn')[2];if(qBtn)pbSwitchTab(idx,'qs',qBtn);}
}

function pbRemovePendingImg(subj,pi){
  if(_pbPendingImgs[subj])_pbPendingImgs[subj].splice(pi,1);
  const ctx=_pbActiveQSubj||{};
  if(ctx.subj===subj)pbRenderInlineQTab(ctx.idx,subj);
}

function pbRenderInlineQTab(idx,subj){
  const tabPane=document.getElementById('rtab-'+idx+'-qs');
  if(!tabPane)return;
  const questions=(_pbResultData.bySubj[subj]||{}).questions||[];
  const pending=_pbPendingImgs[subj]||[];
  const qCount=questions.length;

  let html='';

  // ── Pending buffer ──
  html+=`<div style="margin-bottom:14px;padding:12px;background:var(--acc-d);border:1px solid rgba(99,91,255,.25);border-radius:var(--rs)">
    <div style="font-size:11px;font-weight:800;color:var(--acc);margin-bottom:8px;text-transform:uppercase;letter-spacing:.5px">📎 تصاویر در انتظار (یک سوال)</div>
    <div style="font-size:10px;color:var(--txt3);margin-bottom:8px">می‌توانی با <b>Ctrl+V</b>، کلیک روی دکمه افزودن، یا کشیدن عکس اضافه کنی. تمام تصاویر به عنوان <b>یک سوال</b> ذخیره می‌شوند.</div>`;

  if(pending.length){
    html+=`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">`;
    pending.forEach((src,pi)=>{
      html+=`<div style="position:relative;width:70px;height:70px;border-radius:var(--rs);overflow:hidden;border:1px solid var(--acc)">
        <img src="${src}" style="width:100%;height:100%;object-fit:cover;cursor:pointer" onclick="fsContext=['${src}'];openFS(0)">
        <button style="position:absolute;top:2px;left:2px;width:18px;height:18px;background:rgba(244,63,94,.85);border:none;border-radius:4px;color:#fff;font-size:10px;cursor:pointer;display:flex;align-items:center;justify-content:center" onclick="pbRemovePendingImg('${subj}',${pi})">✕</button>
        <div style="position:absolute;bottom:2px;right:2px;background:rgba(0,0,0,.6);color:#fff;font-size:9px;padding:1px 5px;border-radius:5px;font-weight:700">${pN(pi+1)}</div>
      </div>`;
    });
    html+=`</div>`;
  }else{
    html+=`<div style="text-align:center;padding:12px 0;font-size:12px;color:var(--acc);opacity:.6">هنوز تصویری اضافه نشده</div>`;
  }

  html+=`<input id="pb-rqnote-${idx}" placeholder="یادداشت این سوال (اختیاری)..." style="font-size:12px;padding:8px 11px;width:100%;margin-bottom:8px">
    <div style="display:flex;gap:8px">
      <button class="btn bg bsm" onclick="pbInlineQOpen(${idx},'${subj}')">📷 افزودن تصویر</button>
      ${pending.length?`<button class="btn bp bsm" onclick="pbCommitPendingQ(${idx},'${subj}')">💾 ذخیره به عنوان یک سوال (${pN(pending.length)} تصویر)</button>`:''}
    </div>
  </div>`;

  // ── Committed questions ──
  if(qCount){
    html+=`<div style="font-size:11px;font-weight:800;color:var(--txt3);margin-bottom:8px;text-transform:uppercase;letter-spacing:.5px">✅ سوالات ذخیره‌شده (${pN(qCount)})</div>`;
    html+=`<div class="pb-q-grid">`;
    questions.forEach((q,qi)=>{
      html+=`<div class="pb-q-thumb" title="سوال ${pN(qi+1)} — ${pN((q.imgs||[]).length)} تصویر">
        <img src="${q.imgs&&q.imgs[0]?q.imgs[0]:''}" onclick="pbInlineViewQ(${idx},${qi})">
        <button class="rm" onclick="pbResultDelQ(${idx},'${subj}',${qi})">✕</button>
        ${(q.imgs||[]).length>1?`<div style="position:absolute;bottom:4px;right:4px;background:rgba(0,0,0,.65);color:#fff;font-size:9px;padding:1px 6px;border-radius:7px;font-weight:700">${pN((q.imgs||[]).length)} 🖼️</div>`:''}
      </div>`;
    });
    html+=`</div>`;
    html+=`<div style="font-size:11px;color:var(--txt3);margin-top:8px;padding:8px;background:var(--G-d);border-radius:var(--rs);border:1px solid rgba(0,199,129,.2)">
      ✅ ${pN(qCount)} سوال ثبت‌شده — با کلیک روی "ذخیره همه" در بخش سوالات منتخب ذخیره می‌شن
    </div>`;
  }

  tabPane.innerHTML=html;
}

function pbResultDelQ(idx,subj,qi){
  if(!_pbResultData.bySubj[subj]?.questions)return;
  _pbResultData.bySubj[subj].questions.splice(qi,1);
  pbRenderInlineQTab(idx,subj);
  // update badges in header
  pbRenderResultNotesSection();
  const card=document.getElementById('rcard-'+idx);
  if(card){const qBtn=card.querySelectorAll('.res-tab-btn')[2];if(qBtn)pbSwitchTab(idx,'qs',qBtn);}
}

function pbInlineViewQ(idx,qi){
  const subj=PB.config.find(c=>c.idx===idx)?.subj;
  if(!subj)return;
  const q=_pbResultData.bySubj[subj]?.questions?.[qi];
  if(!q||!q.imgs?.length)return;
  fsContext=q.imgs;
  openFS(0);
}

function pbSaveResultNotes(){
  // collect general note
  _pbResultData.general.note=document.getElementById('pb-result-note-general')?.value?.trim()||'';
  // collect per-subject notes from textareas
  PB.config.forEach(cfg=>{
    const ta=document.getElementById(`pb-rnote-${cfg.idx}`);
    if(ta){
      if(!_pbResultData.bySubj[cfg.subj])_pbResultData.bySubj[cfg.subj]={note:'',todos:[],questions:[]};
      _pbResultData.bySubj[cfg.subj].note=ta.value.trim();
    }
  });

  // find or create exam
  let exam=null;
  if(PB.linkedExamId){
    exam=S.exams.find(e=>e.id===PB.linkedExamId);
  }
  if(!exam&&PB.isNewExam){
    const name=document.getElementById('pb-new-exam-name')?.value?.trim()||'آزمون پاسخبرگ';
    const date=document.getElementById('pb-new-exam-date')?.value?.trim()||todayJ();
    exam=S.exams.find(e=>e.name===name&&e.date===date);
    if(!exam){
      exam={id:Date.now().toString(),name,date,subjects:{},examType:'full'};
      S.exams.push(exam);
      PB.linkedExamId=exam.id;
    }
  }
  if(!exam){
    const name='یادداشت‌های پاسخبرگ '+todayJ();
    exam={id:Date.now().toString(),name,date:todayJ(),subjects:{},examType:'full'};
    S.exams.push(exam);
    PB.linkedExamId=exam.id;
  }
  if(!exam.subjects)exam.subjects={};

  // save general notes to exam._pbNotes
  if(!exam._pbNotes)exam._pbNotes={};
  exam._pbNotes.note=_pbResultData.general.note;
  exam._pbNotes.todos=_pbResultData.general.todos;
  exam._pbNotes.bySubj={};

  // save per-subject notes, todos, and questions
  const qs=loadQs();
  let newQCount=0;
  PB.config.forEach(cfg=>{
    const d=_pbResultData.bySubj[cfg.subj]||{};
    if(!exam.subjects[cfg.subj])exam.subjects[cfg.subj]={};
    exam.subjects[cfg.subj].notes=d.note||'';
    exam.subjects[cfg.subj].todos=d.todos||[];
    exam._pbNotes.bySubj[cfg.subj]={note:d.note||''};

    // save inline questions to questions store
    (d.questions||[]).forEach(q=>{
      if(!q.imgs||!q.imgs.length)return;
      qs.push({
        id:Date.now().toString()+Math.random().toString(36).slice(2),
        subj:cfg.subj,
        examId:exam.id,
        examName:exam.name,
        examDate:exam.date,
        note:q.note||'',
        imgs:q.imgs,
        date:todayJ(),
        reviews:0
      });
      newQCount++;
    });
  });

  saveQs(qs);
  saveS();refresh();
  const msg=newQCount?`یادداشت‌ها، وظایف و ${pN(newQCount)} سوال ذخیره شد ✓`:'یادداشت‌ها و وظایف ذخیره شد ✓';
  alert(msg);
  populateQFilters();renderQs();
}

// ════════════════════════════════════════════════════════
// GOZARESH KAR
// ════════════════════════════════════════════════════════
var _gzEditId=null, _gzMood=0;
var GZ_MOOD={5:'🔥 عالی',4:'😊 خوب',3:'😐 معمولی',2:'😴 خسته',1:'😓 ضعیف'};

function gzInit(){
  var sel=document.getElementById('gz-fsubj');
  if(!sel)return;
  sel.innerHTML='<option value="all">همه دروس</option>'+getGzSubjects().map(function(s){return '<option value="'+esc(s)+'">'+esc(s)+'</option>';}).join('');
}

function gzOpenAdd(id,prefillDate){
  _gzEditId=id||null;
  var rec=id?S.gz.find(function(g){return g.id===id;}):null;
  document.getElementById('gz-modal-ttl').textContent=id?'✏️ ویرایش گزارش':'📊 ثبت گزارش روز';
  document.getElementById('gz-date').value=rec?rec.date:(prefillDate||todayJ());
  document.getElementById('gz-datehint').textContent='امروز: '+todayJ();
  document.getElementById('gz-note').value=rec&&rec.note?rec.note:'';
  document.getElementById('gz-goal').value=rec&&rec.goal?rec.goal:'';
  _gzMood=rec&&rec.mood?rec.mood:0;
  gzRefreshMoodBtns();
  // build rows
  var html='';
  getGzSubjects().forEach(function(s,i){
    var clr=CLR[i%CLR.length];
    var sd=rec&&rec.subjects&&rec.subjects[s]?rec.subjects[s]:{};
    var totalH=sd.hours||0;
    var wholeH=Math.floor(totalH);
    var mins=Math.round((totalH-wholeH)*60);
    html+='<div class="gz-subj-row">'
      +'<div class="gz-subj-name" style="color:'+clr+'"><span class="dot" style="background:'+clr+';margin-left:4px"></span>'+esc(s)+'</div>'
      +'<div><span class="gz-inp-lbl">ساعت</span><input type="number" class="gz-inp" id="gz-h-'+i+'" min="0" max="24" step="1" placeholder="0" value="'+(wholeH||'')+'"></div>'
      +'<div><span class="gz-inp-lbl">دقیقه</span><input type="number" class="gz-inp" id="gz-m-'+i+'" min="0" max="59" step="5" placeholder="0" value="'+(mins||'')+'"></div>'
      +'<div><span class="gz-inp-lbl">تعداد تست</span><input type="number" class="gz-inp" id="gz-t-'+i+'" min="0" placeholder="0" value="'+(sd.tests||'')+'"></div>'
      +'<div><span class="gz-inp-lbl">فعالیت</span><input type="text" class="gz-inp" id="gz-a-'+i+'" placeholder="مثلاً: مرور فصل ۳..." value="'+esc(sd.activity||'')+'"></div>'
      +'</div>';
  });
  document.getElementById('gz-rows').innerHTML=html;
  document.getElementById('m-gz').style.display='flex';
}

function gzMood(v){
  _gzMood=v;
  gzRefreshMoodBtns();
}

function gzRefreshMoodBtns(){
  document.querySelectorAll('.gz-mb').forEach(function(b){
    b.classList.toggle('sel',parseInt(b.dataset.v)===_gzMood);
  });
  var lbl=document.getElementById('gz-moodlbl');
  if(lbl)lbl.textContent=_gzMood?GZ_MOOD[_gzMood]:'';
}

function gzSave(){
  var date=document.getElementById('gz-date').value.trim();
  if(!date){alert('لطفاً تاریخ را وارد کن');return;}
  var note=document.getElementById('gz-note').value.trim();
  var goal=document.getElementById('gz-goal').value.trim();
  var subjects={};
  getGzSubjects().forEach(function(s,i){
    var h=parseInt(document.getElementById('gz-h-'+i).value)||0;
    var m=parseInt(document.getElementById('gz-m-'+i).value)||0;
    var totalHours=h+m/60;
    var t=parseInt(document.getElementById('gz-t-'+i).value)||0;
    var a=(document.getElementById('gz-a-'+i).value||'').trim();
    if(totalHours||t||a)subjects[s]={hours:totalHours,tests:t,activity:a};
  });
  var rec={id:_gzEditId||Date.now().toString(),date:date,mood:_gzMood,note:note,goal:goal,subjects:subjects,ts:Date.now()};
  if(_gzEditId){
    var idx=S.gz.findIndex(function(g){return g.id===_gzEditId;});
    if(idx>=0)S.gz[idx]=rec; else S.gz.push(rec);
  } else {
    var dup=S.gz.find(function(g){return g.date===date;});
    if(dup){if(!confirm('برای این تاریخ قبلاً گزارش ثبت شده. جایگزین شود؟'))return;S.gz=S.gz.filter(function(g){return g.date!==date;});}
    S.gz.push(rec);
  }
  saveS();closeM('m-gz');renderGz();
}

// ── Today inline panel ─────────────────────────────────
var _gzTodayMood=0;
var _gzTodayTargetDate=null;
function gzTodayInit(forDate){
  var today=forDate||todayJ();
  _gzTodayTargetDate=forDate||null;
  var isToday=today===todayJ();
  document.getElementById('gz-today-date').textContent=today+(isToday?' (امروز)':' (فردا 🌅)');
  var rec=S.gz.find(function(g){return g.date===today;});
  _gzTodayMood=rec&&rec.mood?rec.mood:0;
  gzTodayRefreshMoodBtns();

  // build subject rows
  var html='';
  getGzSubjects().forEach(function(s,i){
    var clr=CLR[i%CLR.length];
    var sd=rec&&rec.subjects&&rec.subjects[s]?rec.subjects[s]:{};
    var totalH=sd.hours||0;
    var wholeH=Math.floor(totalH);
    var mins=Math.round((totalH-wholeH)*60);
    html+='<div class="gz-subj-row">'
      +'<div class="gz-subj-name" style="color:'+clr+'"><span class="dot" style="background:'+clr+';margin-left:4px"></span>'+esc(s)+'</div>'
      +'<div><span class="gz-inp-lbl">ساعت</span><input type="number" class="gz-inp" id="gz-td-h-'+i+'" min="0" max="24" step="1" placeholder="0" value="'+(wholeH||'')+'"></div>'
      +'<div><span class="gz-inp-lbl">دقیقه</span><input type="number" class="gz-inp" id="gz-td-m-'+i+'" min="0" max="59" step="5" placeholder="0" value="'+(mins||'')+'"></div>'
      +'<div><span class="gz-inp-lbl">تعداد تست</span><input type="number" class="gz-inp" id="gz-td-t-'+i+'" min="0" placeholder="0" value="'+(sd.tests||'')+'"></div>'
      +'<div><span class="gz-inp-lbl">فعالیت</span><input type="text" class="gz-inp" id="gz-td-a-'+i+'" placeholder="مثلاً: مرور فصل ۳..." value="'+esc(sd.activity||'')+'"></div>'
      +'</div>';
  });
  document.getElementById('gz-today-rows').innerHTML=html;
  document.getElementById('gz-today-note').value=rec?rec.note||'':'';
  document.getElementById('gz-today-goal').value=rec?rec.goal||'':'';

  // show saved badge if exists
  var badge=document.getElementById('gz-today-saved-badge');
  if(badge)badge.style.display=rec?'':'none';
  // update save button label based on date
  var saveBtn=document.getElementById('gz-today-save-btn');
  if(saveBtn)saveBtn.innerHTML=isToday?'💾 ذخیره امروز':'💾 ذخیره فردا';
  var panel=document.getElementById('gz-today-panel');
  if(panel)panel.style.borderRightColor=isToday?'var(--acc)':'var(--G)';
  var backBtn=document.getElementById('gz-back-today-btn');
  if(backBtn)backBtn.style.display=isToday?'none':'';
  if(!isToday&&!rec){
    var todayRec2=S.gz.find(function(g){return g.date===todayJ();});
    var noteEl2=document.getElementById('gz-today-note');
    if(noteEl2&&todayRec2&&todayRec2.goal)noteEl2.placeholder='🎯 هدف امروز: '+todayRec2.goal;
  }
}

function gzTodayMood(v){
  _gzTodayMood=_gzTodayMood===v?0:v;
  gzTodayRefreshMoodBtns();
}
function gzTodayRefreshMoodBtns(){
  var row=document.getElementById('gz-today-moodrow');
  if(!row)return;
  row.querySelectorAll('.gz-mb').forEach(function(b){
    b.classList.toggle('active',parseInt(b.dataset.v)===_gzTodayMood);
  });
}

function gzTodaySave(){
  var today=_gzTodayTargetDate||todayJ();
  var subjects={};
  getGzSubjects().forEach(function(s,i){
    var hEl=document.getElementById('gz-td-h-'+i);
    var mEl=document.getElementById('gz-td-m-'+i);
    var tEl=document.getElementById('gz-td-t-'+i);
    var aEl=document.getElementById('gz-td-a-'+i);
    var h=parseInt((hEl?hEl.value:'')||0)||0;
    var m=parseInt((mEl?mEl.value:'')||0)||0;
    var totalHours=h+m/60;
    var t=parseInt((tEl?tEl.value:'')||0)||0;
    var a=(aEl?aEl.value||'':'').trim();
    if(totalHours||t||a)subjects[s]={hours:totalHours,tests:t,activity:a};
  });
  var note=(document.getElementById('gz-today-note').value||'').trim();
  var goal=(document.getElementById('gz-today-goal').value||'').trim();
  var existing=S.gz.find(function(g){return g.date===today;});
  if(existing){
    existing.mood=_gzTodayMood;existing.note=note;existing.goal=goal;existing.subjects=subjects;existing.ts=Date.now();
  }else{
    S.gz.push({id:Date.now().toString(),date:today,mood:_gzTodayMood,note:note,goal:goal,subjects:subjects,ts:Date.now()});
  }
  saveS();
  renderGz();
  // نشان دادن badge ذخیره‌شده
  var badge=document.getElementById('gz-today-saved-badge');
  if(badge){
    badge.style.display='';
    badge.textContent='✓ ذخیره شد!';
    // بعد از ذخیره‌ی امروز، پنل رو برای فردا آماده کن
    setTimeout(function(){
      gzTodayInit(tomorrowJ());
    },1200);
  }
}

function gzDel(id){
  if(!confirm('این گزارش حذف شود؟'))return;
  S.gz=S.gz.filter(function(g){return g.id!==id;});
  saveS();renderGz();
}

// ── GZ Subjects Manager ─────────────────────────────────
var _gzTmpSubjs=null;
function openGzSubjMgr(){
  _gzTmpSubjs=S.gzSubjects?[...S.gzSubjects]:[...getGzSubjects()];
  renderGzSubjMgrList();
  document.getElementById('m-gz-subj').style.display='flex';
}
function renderGzSubjMgrList(){
  var isSynced=S.gzSubjects===null;
  document.getElementById('gz-subj-mgr-list').innerHTML=(isSynced
    ?'<div style="font-size:11px;color:var(--G);font-weight:700;padding:8px;background:var(--G-d);border-radius:var(--rs);margin-bottom:8px">✅ در حال حاضر همگام با درس‌های آزمون است</div>':'')+
    (_gzTmpSubjs||[]).map(function(s,i){
      return'<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;padding:8px 12px;background:var(--sur2);border-radius:var(--rs);border:1px solid var(--bdr)">'
        +'<span class="dot" style="background:'+CLR[i%CLR.length]+';width:10px;height:10px"></span>'
        +'<span style="flex:1;font-size:13px;font-weight:600">'+esc(s)+'</span>'
        +'<button class="btn bd bxs" onclick="rmGzSubjItem('+i+')">حذف</button>'
      +'</div>';
    }).join('');
}
function rmGzSubjItem(i){if(_gzTmpSubjs)_gzTmpSubjs.splice(i,1);renderGzSubjMgrList();}
function addGzSubjItem(){
  var inp=document.getElementById('new-gz-subj-inp');var n=inp.value.trim();if(!n)return;
  if(!_gzTmpSubjs)_gzTmpSubjs=[];
  if(_gzTmpSubjs.includes(n)){alert('این درس قبلاً وجود دارد');return;}
  _gzTmpSubjs.push(n);inp.value='';renderGzSubjMgrList();
}
function gzSubjSyncWithMain(){
  _gzTmpSubjs=null; // null = sync with S.subjects
  // force renderGzSubjMgrList to show synced state
  S.gzSubjects=null;
  saveS();closeM('m-gz-subj');gzInit();renderGz();
}
function gzSubjCopyFromMain(){
  _gzTmpSubjs=[...S.subjects];renderGzSubjMgrList();
}
function saveGzSubjs(){
  S.gzSubjects=_gzTmpSubjs&&_gzTmpSubjs.length?_gzTmpSubjs:null;
  saveS();closeM('m-gz-subj');gzInit();renderGz();
}

function gzToggle(id){
  var el=document.getElementById(id);
  if(el)el.classList.toggle('open');
}

function renderGz(){
  var range=parseInt(document.getElementById('gz-range').value)||0;
  var fsubj=document.getElementById('gz-fsubj').value||'all';
  var fsort=document.getElementById('gz-fsort').value||'new';
  var all=S.gz.slice();

  // stats from ALL records
  var totH=0,totT=0;
  all.forEach(function(g){
    Object.values(g.subjects||{}).forEach(function(v){totH+=v.hours||0;totT+=v.tests||0;});
  });
  // streak — فقط تا امروز حساب کن (فردا رو نادیده بگیر)
  var streak=0;
  if(all.length){
    var today2=todayJ();
    var pastDates=all.map(function(g){return g.date;}).filter(function(d){return d<=today2;}).sort().reverse();
    var cur=today2;
    for(var di=0;di<pastDates.length;di++){
      if(pastDates[di]===cur){streak++;cur=gzYesterday(cur);}
      else break;
    }
  }
  document.getElementById('gz-days').textContent=pN(all.length);
  document.getElementById('gz-hours').textContent=gzFmtH(totH);
  document.getElementById('gz-tests').textContent=pN(totT);
  document.getElementById('gz-streak').textContent=pN(streak)+' روز';

  // filter by range (shared between subjbars + list)
  var filtered=all.slice();
  if(range>0){
    var cutoffDate=new Date(Date.now()-range*86400000);
    var cj=toJalali(cutoffDate.getFullYear(),cutoffDate.getMonth()+1,cutoffDate.getDate());
    var cutoffStr=cj.jy+'/'+String(cj.jm).padStart(2,'0')+'/'+String(cj.jd).padStart(2,'0');
    filtered=filtered.filter(function(g){return g.date>=cutoffStr;});
  }

  // subj bars — با فیلتر range و subj
  gzSubjBars(filtered, fsubj);

  // charts
  setTimeout(function(){gzBarChart('gz-hchart','hours',getCSSVar('--acc'),fsubj,filtered);gzBarChart('gz-tchart','tests',getCSSVar('--G'),fsubj,filtered);},60);

  // filter by subj for list
  var recs=filtered.slice();
  if(fsubj!=='all'){
    recs=recs.filter(function(g){return g.subjects&&g.subjects[fsubj];});
  }
  // sort
  recs.sort(function(a,b){
    if(fsort==='old')return a.ts-b.ts;
    if(fsort==='h'){
      var ha=Object.values(a.subjects||{}).reduce(function(s,v){return s+(v.hours||0);},0);
      var hb=Object.values(b.subjects||{}).reduce(function(s,v){return s+(v.hours||0);},0);
      return hb-ha;
    }
    if(fsort==='t'){
      var ta=Object.values(a.subjects||{}).reduce(function(s,v){return s+(v.tests||0);},0);
      var tb=Object.values(b.subjects||{}).reduce(function(s,v){return s+(v.tests||0);},0);
      return tb-ta;
    }
    return b.ts-a.ts;
  });

  var wrap=document.getElementById('gz-list');
  if(!recs.length){wrap.innerHTML='<div class="empty"><div class="ei">📊</div><h3>هنوز گزارشی ثبت نشده</h3><p>هر روز فعالیتت رو ثبت کن</p></div>';return;}

  var html='';
  recs.forEach(function(g){
    var totalH=Object.values(g.subjects||{}).reduce(function(s,v){return s+(v.hours||0);},0);
    var totalT=Object.values(g.subjects||{}).reduce(function(s,v){return s+(v.tests||0);},0);
    var moodEmoji=g.mood?GZ_MOOD[g.mood].split(' ')[0]:'';
    var hDisp=gzFmtH(totalH);

    var subjRows='';
    var gzSubjList=getGzSubjects();
    gzSubjList.forEach(function(s,i){
      var sd=g.subjects&&g.subjects[s];
      if(!sd)return;
      if(fsubj!=='all'&&s!==fsubj)return;
      var clr=CLR[i%CLR.length];
      subjRows+='<div class="gz-subj-row">'
        +'<span class="gz-subj-name" style="color:'+clr+'"><span class="dot" style="background:'+clr+';margin-left:4px"></span>'+esc(s)+'</span>'
        +'<span style="font-size:12px;font-weight:700">'+(sd.hours?'⏱ '+gzFmtH(sd.hours):'—')+'</span>'
        +'<span style="font-size:12px;font-weight:700">'+(sd.tests?'📝 '+pN(sd.tests):'—')+'</span>'
        +'<span style="font-size:12px;color:var(--txt2)">'+esc(sd.activity||'')+'</span>'
        +'</div>';
    });
    if(fsubj!=='all'&&!subjRows)return;

    html+='<div class="gz-day-card">'
      +'<div class="gz-day-hd" onclick="gzToggle(\'gz-b-'+g.id+'\')">'
        +'<div style="display:flex;align-items:center;gap:10px"><span class="gz-day-date">'+esc(g.date)+'</span>'+(moodEmoji?'<span>'+moodEmoji+'</span>':'')+'</div>'
        +'<div class="gz-day-meta">'
          +(totalH?'<span>⏱ '+hDisp+'</span>':'')
          +(totalT?'<span>📝 '+pN(totalT)+' تست</span>':'')
          +(g.goal?'<span style="color:var(--acc)">🎯 هدف</span>':'')
          +'<span>▼</span>'
        +'</div>'
      +'</div>'
      +'<div class="gz-day-body" id="gz-b-'+g.id+'">'
        +(subjRows?'<div style="margin-bottom:12px">'+subjRows+'</div>':'')
        +(g.note?'<div style="background:var(--sur2);border-radius:var(--rs);padding:10px 14px;font-size:13px;line-height:1.6;margin-bottom:8px;border:1px solid var(--bdr)"><b style="font-size:10px;color:var(--txt3)">📝 یادداشت:</b><br>'+esc(g.note)+'</div>':'')
        +(g.goal?'<div style="background:var(--acc-d);border-radius:var(--rs);padding:10px 14px;font-size:13px;color:var(--acc);font-weight:600;margin-bottom:8px">🎯 هدف فردا: '+esc(g.goal)+'</div>':'')
        +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px">'
          +'<button class="btn bg bsm" onclick="gzOpenAdd(\''+g.id+'\')">✏️ ویرایش</button>'
          +'<button class="btn bd bsm" onclick="gzDel(\''+g.id+'\')">🗑️ حذف</button>'
        +'</div>'
      +'</div>'
    +'</div>';
  });
  wrap.innerHTML=html||'<div class="empty"><div class="ei">🔍</div><h3>موردی پیدا نشد</h3></div>';
  // sync today panel badge
  var badge=document.getElementById('gz-today-saved-badge');
  if(badge){var td=todayJ();badge.style.display=S.gz.find(function(g){return g.date===td;})?'':'none';}
}

function gzSubjBars(all, fsubj){
  fsubj=fsubj||'all';
  var wrap=document.getElementById('gz-subjbars');
  if(!wrap)return;
  if(!all.length){wrap.innerHTML='<p style="font-size:12px;color:var(--txt3)">هنوز داده‌ای ثبت نشده</p>';return;}
  var subjects=getGzSubjects();
  if(fsubj!=='all') subjects=subjects.filter(function(s){return s===fsubj;});
  var totals=subjects.map(function(s,i){
    var origI=getGzSubjects().indexOf(s);
    var h=all.reduce(function(a,g){return a+(g.subjects&&g.subjects[s]?g.subjects[s].hours||0:0);},0);
    var t=all.reduce(function(a,g){return a+(g.subjects&&g.subjects[s]?g.subjects[s].tests||0:0);},0);
    var days=all.filter(function(g){return g.subjects&&g.subjects[s];}).length;
    return {s:s,i:origI,h:h,t:t,days:days};
  }).filter(function(d){return d.h||d.t;});
  if(!totals.length){wrap.innerHTML='<p style="font-size:12px;color:var(--txt3)">هنوز داده‌ای ثبت نشده</p>';return;}
  var maxH=Math.max.apply(null,totals.map(function(d){return d.h;}));
  var html='<div style="display:flex;flex-direction:column;gap:8px;padding-top:4px">';
  totals.forEach(function(d){
    var clr=CLR[d.i%CLR.length];
    var pct=maxH>0?Math.round(d.h/maxH*100):0;
    html+='<div style="display:flex;align-items:center;gap:10px">'
      +'<span style="width:90px;font-size:12px;font-weight:700;color:'+clr+';flex-shrink:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(d.s)+'</span>'
      +'<div class="prt" style="flex:1"><div class="prf" style="width:'+pct+'%;background:'+clr+'"></div></div>'
      +'<span style="font-size:11px;font-weight:800;color:'+clr+';white-space:nowrap;min-width:90px">⏱ '+gzFmtH(d.h)+'  📝 '+pN(d.t)+'</span>'
      +'<span style="font-size:10px;color:var(--txt3);white-space:nowrap">('+pN(d.days)+' روز)</span>'
    +'</div>';
  });
  html+='</div>';
  wrap.innerHTML=html;
}

function gzBarChart(canvasId,field,color,fsubj,filteredRecs){
  var canvas=document.getElementById(canvasId);
  if(!canvas)return;
  var ctx=canvas.getContext('2d');
  canvas.width=canvas.offsetWidth||500;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  var W=canvas.width,H=canvas.height;
  var recs=(filteredRecs||S.gz).slice().sort(function(a,b){return (a.ts||0)-(b.ts||0);}).slice(-14);
  if(!recs.length){noData(ctx,W,H);return;}
  var vals=recs.map(function(g){
    if(fsubj&&fsubj!=='all'){
      return g.subjects&&g.subjects[fsubj]?g.subjects[fsubj][field]||0:0;
    }
    return Object.values(g.subjects||{}).reduce(function(s,v){return s+(v[field]||0);},0);
  });
  var maxV=Math.max.apply(null,vals)||1;
  var pad={top:20,right:10,bottom:34,left:36};
  var cW=W-pad.left-pad.right,cH=H-pad.top-pad.bottom;
  var barW=Math.max(6,cW/recs.length-8);
  var gridClr=getCSSVar('--chart-grid');
  var lblClr=getCSSVar('--chart-lbl');
  [0,0.5,1].forEach(function(t){
    var y=pad.top+cH*(1-t);
    ctx.beginPath();ctx.moveTo(pad.left,y);ctx.lineTo(W-pad.right,y);
    ctx.strokeStyle=gridClr;ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle=lblClr;ctx.font='9px Vazirmatn,sans-serif';ctx.textAlign='right';
    ctx.fillText((maxV*t).toFixed(field==='hours'?1:0),pad.left-3,y+3);
  });
  recs.forEach(function(g,i){
    var v=vals[i];
    var x=pad.left+(cW/recs.length)*i+(cW/recs.length-barW)/2;
    var bH=cH*(v/maxV);
    var y=pad.top+cH-bH;
    ctx.fillStyle=v>0?color+'AA':gridClr;
    ctx.fillRect(x,y,barW,bH);
    if(v>0){ctx.fillStyle=color;ctx.font='bold 9px Vazirmatn,sans-serif';ctx.textAlign='center';ctx.fillText(field==='hours'?gzFmtH(v):String(v),x+barW/2,y-3);}
    ctx.fillStyle=lblClr;ctx.font='9px Vazirmatn,sans-serif';ctx.textAlign='center';
    ctx.fillText((g.date||'').slice(5),x+barW/2,pad.top+cH+13);
  });
}

function gzYesterday(dateStr){
  // محاسبه دیروز از روی رشته تاریخ جلالی - جمع‌وجورتر و بی‌باگ‌تر
  var parts=dateStr.split('/');
  var jy=parseInt(parts[0]),jm=parseInt(parts[1]),jd=parseInt(parts[2]);
  jd--;
  if(jd>0)return jy+'/'+String(jm).padStart(2,'0')+'/'+String(jd).padStart(2,'0');
  // برو به ماه قبل
  jm--;
  if(jm>0){
    // روزهای ماه‌های جلالی: ۱-۶ = ۳۱ روز، ۷-۱۱ = ۳۰ روز، ۱۲ = ۲۹ (یا ۳۰ کبیسه)
    var daysInMonth=jm<=6?31:jm<=11?30:29;
    return jy+'/'+String(jm).padStart(2,'0')+'/'+String(daysInMonth).padStart(2,'0');
  }
  // برو به سال قبل
  jy--;jm=12;
  return jy+'/12/29';
}


// ════════════════════════════════════════════════════════
// HELPER: format hours to H:MM display
// ════════════════════════════════════════════════════════
function gzFmtH(h){
  if(!h&&h!==0)return'—';
  var wh=Math.floor(h);
  var mm=Math.round((h-wh)*60);
  if(mm===60){wh++;mm=0;}
  return mm>0?pN(wh)+'ساعت '+pN(mm)+'دقیقه':pN(wh)+'ساعت';
}

// ════════════════════════════════════════════════════════
// STANDALONE TODOS
// ════════════════════════════════════════════════════════
function loadStandaloneTodos(){
  try{return JSON.parse(localStorage.getItem('az_std_todos')||'[]');}catch(e){return[];}
}
function saveStandaloneTodos(arr){
  try{localStorage.setItem('az_std_todos',JSON.stringify(arr));}catch(e){}
}

function openAddStandaloneTodo(){
  var sel=document.getElementById('std-todo-subj');
  sel.innerHTML=S.subjects.map(function(s){return'<option value="'+esc(s)+'">'+esc(s)+'</option>';}).join('');
  document.getElementById('std-todo-text').value='';
  document.getElementById('std-todo-priority').value='normal';
  document.getElementById('m-standalone-todo').style.display='flex';
  setTimeout(function(){document.getElementById('std-todo-text').focus();},100);
}

function saveStandaloneTodo(){
  var text=document.getElementById('std-todo-text').value.trim();
  if(!text){alert('متن وظیفه را وارد کن');return;}
  var subj=document.getElementById('std-todo-subj').value;
  var priority=document.getElementById('std-todo-priority').value;
  var arr=loadStandaloneTodos();
  arr.push({id:Date.now().toString(),text:text,subj:subj,priority:priority,done:false,date:todayJ()});
  saveStandaloneTodos(arr);
  closeM('m-standalone-todo');
  renderTodos();
}

function toggleStandaloneTodo(id,done){
  var arr=loadStandaloneTodos();
  var t=arr.find(function(x){return x.id===id;});
  if(t)t.done=done;
  saveStandaloneTodos(arr);
  renderTodos();
}

function deleteStandaloneTodo(id){
  saveStandaloneTodos(loadStandaloneTodos().filter(function(x){return x.id!==id;}));
  renderTodos();
}

// Patch renderTodos to include standalone todos
var _origRenderTodos=renderTodos;
function renderTodos(){
  var filter=document.getElementById('td-filter').value;
  var subjFilter=document.getElementById('td-subj-filter')?.value||'all';
  var wrap=document.getElementById('td-wrap');
  var stats=document.getElementById('td-stats');
  var css=getComputedStyle(document.documentElement);
  var tot=0,done=0,pend=0;
  var bySub={};
  S.subjects.forEach(function(s){bySub[s]=[];});

  // From exams
  S.exams.forEach(function(exam){
    S.subjects.forEach(function(s){
      (exam.subjects?.[s]?.todos||[]).forEach(function(t,ti){
        tot++;t.done?done++:pend++;
        bySub[s].push({...t,examId:exam.id,examName:exam.name,examDate:exam.date,ti:ti,isStandalone:false});
      });
    });
  });

  // Standalone todos
  loadStandaloneTodos().forEach(function(t){
    if(!bySub[t.subj])bySub[t.subj]=[];
    tot++;t.done?done++:pend++;
    var priLabel=t.priority==='high'?'🔴 مهم':t.priority==='low'?'⬇️ کم':' ';
    bySub[t.subj].push({...t,examName:'مستقل '+priLabel,examDate:t.date,isStandalone:true});
  });

  stats.innerHTML=`
    <span class="bdg by" style="padding:5px 14px;font-size:12px">📋 کل: ${pN(tot)}</span>
    <span class="bdg bb" style="padding:5px 14px;font-size:12px">⏳ باقی‌مانده: ${pN(pend)}</span>
    <span class="bdg" style="background:var(--G-d);color:var(--G);padding:5px 14px;font-size:12px;font-weight:700">✅ انجام‌شده: ${pN(done)}</span>`;
  if(!tot){wrap.innerHTML=`<div class="empty"><div class="ei">✅</div><h3>هیچ وظیفه‌ای ثبت نشده</h3><p>با دکمه "وظیفه جدید" کار اضافه کن</p></div>`;return;}

  var html='<div class="g2">',shown=false;
  var subjsToShow=subjFilter==='all'?S.subjects:S.subjects.filter(function(s){return s===subjFilter;});
  subjsToShow.forEach(function(s,idx){
    var i=S.subjects.indexOf(s);
    var clr=CLR[i%CLR.length];
    var items=(bySub[s]||[]).slice();
    if(filter==='pending')items=items.filter(function(t){return!t.done;});
    if(filter==='done')items=items.filter(function(t){return t.done;});
    if(!items.length)return;
    shown=true;
    var p=items.filter(function(t){return!t.done;}).length;
    var d=items.filter(function(t){return t.done;}).length;
    html+=`<div class="card">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--bdr)">
        <div style="display:flex;align-items:center;gap:9px">
          <span class="dot" style="background:${clr};box-shadow:0 0 8px ${clr}55;width:10px;height:10px"></span>
          <span style="font-size:14px;font-weight:800;color:${clr}">${esc(s)}</span>
        </div>
        <div style="display:flex;gap:6px">
          ${p?`<span class="bdg bb">${pN(p)} باقی</span>`:''}
          ${d?`<span class="bdg" style="background:var(--G-d);color:var(--G)">${pN(d)} انجام‌شده</span>`:''}
        </div>
      </div>`;
    items.forEach(function(t){
      var doneBadge=t.done?`background:var(--G-d);color:var(--G)`:`background:var(--acc-d);color:var(--acc)`;
      var srcBadge=t.isStandalone?`<span class="td-standalone-badge">📌 مستقل</span>`:' ';
      var chkAttr=t.isStandalone?
        `onchange="toggleStandaloneTodo('${t.id}',this.checked)"`:
        `onchange="globalChkTodo('${t.examId}','${esc(s)}',${t.ti},this.checked)"`;
      var delBtn=t.isStandalone?
        `<button class="tddl" onclick="deleteStandaloneTodo('${t.id}')">✕</button>`:
        '';
      html+=`<div class="tdi" style="padding:9px 4px">
        <input type="checkbox" class="tdcb" ${t.done?'checked':''} ${chkAttr}>
        <div style="flex:1">
          <div class="tdt ${t.done?'dn':''}" style="font-size:13px">${esc(t.text)}</div>
          <div style="font-size:10px;color:var(--txt3);margin-top:2px;font-weight:600;display:flex;gap:6px;align-items:center">${srcBadge} 📝 ${esc(t.examName)} — ${t.examDate}</div>
        </div>
        ${delBtn}
        <span style="font-size:10px;white-space:nowrap;padding:3px 9px;border-radius:7px;${doneBadge};font-weight:700">${t.done?'✅':'⏳'}</span>
      </div>`;
    });
    html+=`</div>`;
  });
  html+='</div>';
  wrap.innerHTML=shown?html:`<div class="empty"><div class="ei">🔍</div><h3>موردی پیدا نشد</h3></div>`;
}

// ════════════════════════════════════════════════════════
// DAILY REPORT (SCREENSHOT)
// ════════════════════════════════════════════════════════
function openDailyReport(){
  var sel=document.getElementById('dr-date-sel');
  var dates=S.gz.slice().sort(function(a,b){return b.ts-a.ts;}).map(function(g){return g.date;});
  if(!dates.length){alert('هنوز گزارشی ثبت نشده');return;}
  sel.innerHTML=dates.map(function(d){return'<option value="'+esc(d)+'">'+esc(d)+'</option>';}).join('');
  renderDailyReport();
  document.getElementById('m-daily-report').style.display='flex';
}

function renderDailyReport(){
  var date=document.getElementById('dr-date-sel').value;
  var rec=S.gz.find(function(g){return g.date===date;});
  var wrap=document.getElementById('daily-report-content');
  if(!rec){wrap.innerHTML='<p style="text-align:center;color:var(--txt3)">گزارشی یافت نشد</p>';return;}

  var totalH=Object.values(rec.subjects||{}).reduce(function(a,v){return a+(v.hours||0);},0);
  var totalT=Object.values(rec.subjects||{}).reduce(function(a,v){return a+(v.tests||0);},0);
  var subjCount=Object.keys(rec.subjects||{}).length;
  var moodTxt=rec.mood?GZ_MOOD[rec.mood]:'';

  var subjRowsHtml='';
  S.subjects.forEach(function(s,i){
    var sd=rec.subjects&&rec.subjects[s];
    if(!sd)return;
    var clr=CLR[i%CLR.length];
    var hStr=sd.hours?gzFmtH(sd.hours):'—';
    var tStr=sd.tests?pN(sd.tests)+' تست':'—';
    subjRowsHtml+=`
      <div class="daily-subj-item">
        <span class="dot" style="background:${clr};box-shadow:0 0 8px ${clr}55;width:10px;height:10px;flex-shrink:0"></span>
        <span style="font-size:13px;font-weight:800;color:${clr};flex:1">${esc(s)}</span>
        <span style="font-size:12px;font-weight:700;color:var(--txt2);margin-left:8px">⏱ ${hStr}</span>
        <span style="font-size:12px;font-weight:700;color:var(--txt2);margin-left:8px">📝 ${tStr}</span>
        ${sd.activity?`<span style="font-size:11px;color:var(--txt3);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(sd.activity)}</span>`:''}
      </div>`;
  });

  wrap.innerHTML=`
    <div class="daily-report-card" id="daily-report-card">
      <div class="daily-header">
        <div class="app-name">⚡ MEHRANFAR KONKOOR</div>
        <div class="daily-date">${esc(date)}</div>
        ${moodTxt?`<div style="font-size:16px;margin-top:8px;font-weight:700;color:var(--txt2)">${moodTxt}</div>`:''}
      </div>
      <div class="daily-stat-row">
        <div class="daily-stat-item">
          <div class="sv">${gzFmtH(totalH)}</div>
          <div class="sl">⏱ مطالعه</div>
        </div>
        <div class="daily-stat-item">
          <div class="sv">${pN(totalT)}</div>
          <div class="sl">📝 تست</div>
        </div>
        <div class="daily-stat-item">
          <div class="sv">${pN(subjCount)}</div>
          <div class="sl">📚 درس</div>
        </div>
      </div>
      ${subjRowsHtml?`<div class="daily-subj-list">${subjRowsHtml}</div>`:''}
      ${rec.note?`<div class="daily-note-box"><b style="font-size:10px;color:var(--txt3);font-weight:800">📝 یادداشت روز</b><div style="margin-top:6px">${esc(rec.note)}</div></div>`:''}
      ${rec.goal?`<div class="daily-goal-box">🎯 هدف فردا: ${esc(rec.goal)}</div>`:''}
      <div style="text-align:center;margin-top:18px;font-size:10px;color:var(--txt3);font-weight:700;letter-spacing:.5px">MEHRANFAR KONKOOR — پیگیری هوشمند کنکور</div>
    </div>`;
}

// ════════════════════════════════════════════════════════
// GZ ANALYTICS
// ════════════════════════════════════════════════════════
function gzRenderAnalytics(){
  gzRenderHeatmap();
  gzRenderWeekly();
  gzRenderMoodChart();
  gzRenderSummary();
  gzWgRender();
  gzRenderWeekCompare();
  jCalDraw();
}

function gzRenderHeatmap(){
  var el=document.getElementById('gz-heatmap-days');
  if(!el)return;

  // روزهای هفته جلالی: شنبه = 6 در Date.getDay() (0=Sun,6=Sat)
  var dayNames=['ش','ی','د','س','چ','پ','ج']; // شنبه تا جمعه

  // امروز رو پیدا کن
  var now=new Date();
  var nowDay=now.getDay(); // 0=Sun ... 6=Sat
  // تعداد روزهایی که باید به عقب بریم تا برسیم به اول هفته (شنبه)
  var daysToSat=(nowDay+1)%7; // شنبه = (6+1)%7=0, یکشنبه = (0+1)%7=1 ...
  
  // شروع از ۴ هفته کامل پیش (۲۸ روز قبل از شروع هفته فعلی = ۵ هفته کامل)
  var totalDays=35;
  var startOffset=daysToSat+(totalDays-7); // offset از امروز به عقب تا به اول ۵ هفته برسیم
  
  var html='';
  // هدر روزهای هفته
  dayNames.forEach(function(d){
    html+='<div class="gz-heatmap-day-lbl">'+d+'</div>';
  });
  
  // خانه‌های روزها
  for(var i=startOffset;i>=0;i--){
    var d=new Date(now.getTime()-i*86400000);
    var j=toJalali(d.getFullYear(),d.getMonth()+1,d.getDate());
    var dateStr=j.jy+'/'+String(j.jm).padStart(2,'0')+'/'+String(j.jd).padStart(2,'0');
    var rec=S.gz.find(function(g){return g.date===dateStr;});
    var h=rec?Object.values(rec.subjects||{}).reduce(function(a,v){return a+(v.hours||0);},0):0;
    var cls='gz-heatmap-cell';
    if(h>0&&h<=2)cls+=' h1';
    else if(h>2&&h<=5)cls+=' h2';
    else if(h>5&&h<=8)cls+=' h3';
    else if(h>8)cls+=' h4';
    var lbl=String(j.jd).replace(/\d/g,function(x){return'۰۱۲۳۴۵۶۷۸۹'[x];});
    var isFuture=i<0;
    if(isFuture)cls+=' future';
    html+='<div class="'+cls+'" title="'+dateStr+(h?' | '+gzFmtH(h):'')+'">'+lbl+'</div>';
  }
  el.innerHTML=html;
}

function gzRenderWeekly(){
  var barsEl=document.getElementById('gz-weekly-bars');
  var lblsEl=document.getElementById('gz-weekly-lbls');
  if(!barsEl)return;
  // last 8 weeks avg daily hours
  var weeks=[];
  for(var w=7;w>=0;w--){
    var sum=0,cnt=0;
    var now=new Date();
    for(var d=0;d<7;d++){
      var dayOff=(w*7+d);
      var dd=new Date(now.getTime()-dayOff*86400000);
      var j=toJalali(dd.getFullYear(),dd.getMonth()+1,dd.getDate());
      var ds=j.jy+'/'+String(j.jm).padStart(2,'0')+'/'+String(j.jd).padStart(2,'0');
      var rec=S.gz.find(function(g){return g.date===ds;});
      if(rec){sum+=Object.values(rec.subjects||{}).reduce(function(a,v){return a+(v.hours||0);},0);cnt++;}
    }
    weeks.unshift({avg:cnt?sum/cnt:0,cnt:cnt,w:8-w});
  }
  var maxH=Math.max.apply(null,weeks.map(function(w){return w.avg;}))||1;
  var accClr=getCSSVar('--acc');
  barsEl.innerHTML=weeks.map(function(w,i){
    var pct=Math.round((w.avg/maxH)*100);
    return '<div class="gz-week-bar" style="height:'+Math.max(pct,4)+'%;background:'+accClr+(w.cnt?'':'40')+'" title="'+gzFmtH(w.avg)+' میانگین"></div>';
  }).join('');
  lblsEl.innerHTML=weeks.map(function(w,i){
    return'<div class="gz-week-bar-lbl" style="flex:1">w'+pN(w.w)+'</div>';
  }).join('');
}

function gzRenderMoodChart(){
  var canvas=document.getElementById('gz-mood-chart');
  if(!canvas)return;
  var ctx=canvas.getContext('2d');
  canvas.width=canvas.offsetWidth||300;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  var W=canvas.width,H=canvas.height;
  var recs=S.gz.slice().sort(function(a,b){return (a.ts||0)-(b.ts||0);}).filter(function(g){return g.mood;}).slice(-14);
  if(recs.length<2){noData(ctx,W,H);return;}
  var pad={top:14,right:14,bottom:28,left:28};
  var cW=W-pad.left-pad.right,cH=H-pad.top-pad.bottom;
  var gridClr=getCSSVar('--chart-grid');
  var lblClr=getCSSVar('--chart-lbl');
  var accClr=getCSSVar('--acc');
  // grid
  [1,2,3,4,5].forEach(function(v){
    var y=pad.top+cH*(1-(v-1)/4);
    ctx.beginPath();ctx.moveTo(pad.left,y);ctx.lineTo(W-pad.right,y);
    ctx.strokeStyle=gridClr;ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle=lblClr;ctx.font='9px Vazirmatn,sans-serif';ctx.textAlign='right';
    ctx.fillText(['😓','😴','😐','😊','🔥'][v-1],pad.left-2,y+4);
  });
  var pts=recs.map(function(g,i){
    return{x:pad.left+(cW/(recs.length-1))*i,y:pad.top+cH*(1-(g.mood-1)/4)};
  });
  // line
  ctx.beginPath();pts.forEach(function(p,i){i===0?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y);});
  ctx.strokeStyle=getCSSVar('--Y');ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.stroke();
  // dots
  pts.forEach(function(p,pi){
    ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fillStyle=getCSSVar('--Y');ctx.fill();
    ctx.fillStyle=lblClr;ctx.font='8px Vazirmatn,sans-serif';ctx.textAlign='center';
    ctx.fillText((recs[pi].date||'').slice(5),p.x,H-4);
  });
}

function gzRenderSummary(){
  var el=document.getElementById('gz-summary-stats');
  if(!el)return;
  var all=S.gz;
  if(!all.length){el.innerHTML='<p style="color:var(--txt3);font-size:12px">هنوز داده‌ای ثبت نشده</p>';return;}
  var totalH=0,totalT=0,studyDays=0;
  var moodSum=0,moodCnt=0;
  var dayHours=[];
  all.forEach(function(g){
    var h=Object.values(g.subjects||{}).reduce(function(a,v){return a+(v.hours||0);},0);
    var t=Object.values(g.subjects||{}).reduce(function(a,v){return a+(v.tests||0);},0);
    totalH+=h;totalT+=t;
    if(h>0){studyDays++;dayHours.push(h);}
    if(g.mood){moodSum+=g.mood;moodCnt++;}
  });
  var avgH=studyDays?totalH/studyDays:0;
  var maxH=dayHours.length?Math.max.apply(null,dayHours):0;
  var avgMood=moodCnt?moodSum/moodCnt:0;
  var stats=[
    {v:gzFmtH(avgH),l:'میانگین روزانه',e:'📊'},
    {v:gzFmtH(maxH),l:'بهترین روز',e:'🏆'},
    {v:pN(studyDays),l:'روز مطالعه',e:'📅'},
    {v:pN(Math.round(totalT/(all.length||1))),l:'تست روزانه',e:'📝'},
    {v:avgMood?['','😓','😴','😐','😊','🔥'][Math.round(avgMood)]+'':' — ',l:'میانگین خلق',e:'😊'},
    {v:pN(totalT),l:'کل تست',e:'📋'},
  ];
  el.innerHTML=stats.map(function(s){
    return'<div style="background:var(--sur2);border:1px solid var(--bdr);border-radius:var(--rs);padding:14px;text-align:center">'
      +'<div style="font-size:20px;margin-bottom:4px">'+s.e+'</div>'
      +'<div style="font-size:18px;font-weight:900;color:var(--acc);letter-spacing:-.5px">'+s.v+'</div>'
      +'<div style="font-size:10px;color:var(--txt3);margin-top:3px;font-weight:700;text-transform:uppercase;letter-spacing:.3px">'+s.l+'</div>'
      +'</div>';
  }).join('');
}



// ════════════════════════════════════════════════════════
// WEEKLY GOAL
// ════════════════════════════════════════════════════════
function gzWgSave(){
  var v=parseInt(document.getElementById('gz-wg-inp').value)||35;
  localStorage.setItem('az_wg_target',v);
  gzWgRender();
}
function gzWgAdjust(delta){
  var inp=document.getElementById('gz-wg-inp');
  if(!inp)return;
  var v=Math.max(1,Math.min(200,(parseInt(inp.value)||35)+delta));
  inp.value=v;
  gzWgSave();
}
function gzWgFromPlan(){
  var plan=loadWPlan();
  var totalMin=0;
  plan.forEach(function(day){(day||[]).forEach(function(it){var o=typeof it==='object'&&it?it:{h:0,m:0};totalMin+=(parseInt(o.h)||0)*60+(parseInt(o.m)||0);});});
  var totalH=Math.ceil(totalMin/60);
  if(!totalH){alert('هیچ تسکی با زمان در برنامه ثبت نشده');return;}
  var inp=document.getElementById('gz-wg-inp');
  if(inp){inp.value=totalH;gzWgSave();}
}
function wplanCalcStats(){
  var plan=loadWPlan();
  var done=loadWPlanDone();
  var totalMin=0,totalTasks=0,doneMin=0,doneTasks=0;
  var subjMap={};
  plan.forEach(function(day,di){(day||[]).forEach(function(it,ji){
    var o=typeof it==='object'&&it?it:{text:it,subjIdx:-1,h:0,m:0};
    var min=(parseInt(o.h)||0)*60+(parseInt(o.m)||0);
    totalMin+=min;totalTasks++;
    var isDone=!!done[di+'-'+ji];
    if(isDone){doneMin+=min;doneTasks++;}
    if(o.subjIdx>=0&&S.subjects[o.subjIdx]){
      var sn=S.subjects[o.subjIdx];
      if(!subjMap[sn])subjMap[sn]={min:0,done:0,idx:o.subjIdx};
      subjMap[sn].min+=min;
      if(isDone)subjMap[sn].done+=min;
    }
  });});
  return{totalMin,totalTasks,doneMin,doneTasks,subjMap};
}
function gzWgRender(){
  var target=parseInt(localStorage.getItem('az_wg_target'))||35;
  var inpEl=document.getElementById('gz-wg-inp');
  if(inpEl)inpEl.value=target;
  var lbl=document.getElementById('gz-wg-target-lbl');
  if(lbl)lbl.textContent=pN(target);
  var now=new Date();
  var nowDay=now.getDay();
  var daysFromSat=(nowDay+1)%7;
  var weekH=0;
  for(var i=0;i<=daysFromSat;i++){
    var d=new Date(now.getTime()-(daysFromSat-i)*86400000);
    var j=toJalali(d.getFullYear(),d.getMonth()+1,d.getDate());
    var ds=j.jy+'/'+String(j.jm).padStart(2,'0')+'/'+String(j.jd).padStart(2,'0');
    var rec=S.gz.find(function(g){return g.date===ds;});
    if(rec)weekH+=Object.values(rec.subjects||{}).reduce(function(a,v){return a+(v.hours||0);},0);
  }
  var pct=Math.min(Math.round((weekH/target)*100),999);
  var bar=document.getElementById('gz-wg-bar');
  if(bar){
    bar.style.width=Math.min(pct,100)+'%';
    bar.className='wg-bar-fill'+(weekH>=target?' done':pct>100?' over':'');
  }
  var pctLbl=document.getElementById('gz-wg-pct');
  if(pctLbl)pctLbl.textContent=pN(pct)+'٪';
  var doneLbl=document.getElementById('gz-wg-done');
  if(doneLbl)doneLbl.textContent=gzFmtH(weekH);

  // wplan planned hours (برنامه‌ریزی‌شده از تسک‌ها)
  var stats=wplanCalcStats();
  var plannedH=stats.totalMin/60;
  var el;
  el=document.getElementById('gz-wg-planned');
  if(el)el.textContent=stats.totalMin>0?(Math.floor(plannedH)>0?pN(Math.floor(plannedH))+' ساعت'+(stats.totalMin%60?' و '+pN(stats.totalMin%60)+' دق':''):''+pN(stats.totalMin)+' دق'):'--';
  el=document.getElementById('gz-wg-planned-tasks');
  if(el)el.textContent=pN(stats.totalTasks)+' تسک برنامه‌ریزی‌شده';

  // "انجام‌شده" = فقط از گزارش کار (weekH)
  el=document.getElementById('gz-wg-done2');
  if(el)el.textContent=gzFmtH(weekH);
  el=document.getElementById('gz-wg-done-tasks');
  if(el)el.textContent='از گزارش کار این هفته';

  // subject breakdown from study log
  var bdEl=document.getElementById('gz-wg-subj-breakdown');
  if(bdEl){
    // collect this week subject hours from gz
    var subjH={};
    for(var i=0;i<=daysFromSat;i++){
      var d2=new Date(now.getTime()-(daysFromSat-i)*86400000);
      var j2=toJalali(d2.getFullYear(),d2.getMonth()+1,d2.getDate());
      var ds2=j2.jy+'/'+String(j2.jm).padStart(2,'0')+'/'+String(j2.jd).padStart(2,'0');
      var rec2=S.gz.find(function(g){return g.date===ds2;});
      if(rec2)Object.entries(rec2.subjects||{}).forEach(function(e2){subjH[e2[0]]=(subjH[e2[0]]||0)+(e2[1].hours||0);});
    }
    var keys=Object.keys(subjH).filter(function(k){return subjH[k]>0;});
    if(keys.length){
      var html='<div style="display:flex;flex-wrap:wrap;gap:8px">';
      keys.forEach(function(sn){
        var si=S.gz_subjects?S.gz_subjects.indexOf(sn):S.subjects.indexOf(sn);
        var clr=CLR[(si>=0?si:Math.abs(sn.charCodeAt(0)))%CLR.length];
        var h=Math.floor(subjH[sn]),m=Math.round((subjH[sn]-h)*60);
        var timeStr=pN(h)+'س'+(m?pN(m)+'د':'');
        html+='<div style="display:flex;align-items:center;gap:5px;padding:5px 10px;background:'+clr+'18;border:1px solid '+clr+'44;border-radius:var(--rs)">';
        html+='<span style="width:8px;height:8px;border-radius:50%;background:'+clr+';flex-shrink:0"></span>';
        html+='<span style="font-size:11px;font-weight:800;color:'+clr+'">'+esc(sn)+'</span>';
        html+='<span style="font-size:10px;color:var(--txt3)">'+timeStr+'</span>';
        html+='</div>';
      });
      html+='</div>';
      bdEl.innerHTML=html;
    } else {
      bdEl.innerHTML='<div style="font-size:11px;color:var(--txt3);padding:4px 0">هنوز گزارش کاری این هفته ثبت نشده</div>';
    }
  }
}

// ════════════════════════════════════════════════════════
// WEEK COMPARE
// ════════════════════════════════════════════════════════
function gzRenderWeekCompare(){
  var el=document.getElementById('gz-week-compare');
  if(!el)return;
  function getWeekData(offsetWeeks){
    var now=new Date();var nowDay=now.getDay();var daysFromSat=(nowDay+1)%7;
    var h=0,t=0,cnt=0;
    for(var i=0;i<7;i++){
      var dayOff=daysFromSat-i+(offsetWeeks*7);
      var d=new Date(now.getTime()-dayOff*86400000);
      if(d>now)continue;
      var j=toJalali(d.getFullYear(),d.getMonth()+1,d.getDate());
      var ds=j.jy+'/'+String(j.jm).padStart(2,'0')+'/'+String(j.jd).padStart(2,'0');
      var rec=S.gz.find(function(g){return g.date===ds;});
      if(rec){
        h+=Object.values(rec.subjects||{}).reduce(function(a,v){return a+(v.hours||0);},0);
        t+=Object.values(rec.subjects||{}).reduce(function(a,v){return a+(v.tests||0);},0);
        cnt++;
      }
    }
    return{h:h,t:t,cnt:cnt};
  }
  var tw=getWeekData(0),lw=getWeekData(1);
  function diff(a,b){
    if(!b)return{cls:'eq',txt:''};
    var d=a-b,pct=Math.round((d/b)*100);
    if(Math.abs(pct)<2)return{cls:'eq',txt:'≈ مشابه'};
    return d>0?{cls:'up',txt:'▲ '+pN(Math.abs(pct))+'% بیشتر'}:{cls:'dn',txt:'▼ '+pN(Math.abs(pct))+'% کمتر'};
  }
  var hd=diff(tw.h,lw.h),td=diff(tw.t,lw.t);
  var rows=[
    {val:gzFmtH(tw.h),lbl:'ساعت این هفته',dif:hd},
    {val:gzFmtH(lw.h),lbl:'ساعت هفته قبل',dif:{cls:'eq',txt:''}},
    {val:pN(tw.t),lbl:'تست این هفته',dif:td},
    {val:pN(lw.t),lbl:'تست هفته قبل',dif:{cls:'eq',txt:''}},
  ];
  el.innerHTML=rows.map(function(s){
    return '<div class="wc-stat"><div class="wc-val">'+s.val+'</div><div class="wc-lbl">'+s.lbl+'</div>'
      +(s.dif.txt?'<div class="wc-diff '+s.dif.cls+'">'+s.dif.txt+'</div>':'')+'</div>';
  }).join('');
}

// ════════════════════════════════════════════════════════
// JALALI CALENDAR
// ════════════════════════════════════════════════════════
var _jCalYear=0,_jCalMonth=0;
function jCalRender(){
  if(!_jCalYear){var t=todayJ().split('/');_jCalYear=parseInt(t[0]);_jCalMonth=parseInt(t[1]);}
  jCalDraw();
}
function jCalPrev(){_jCalMonth--;if(_jCalMonth<1){_jCalMonth=12;_jCalYear--;}jCalDraw();}
function jCalNext(){_jCalMonth++;if(_jCalMonth>12){_jCalMonth=1;_jCalYear++;}jCalDraw();}
function toGregorian(jy,jm,jd){
  var g=[31,28,31,30,31,30,31,31,30,31,30,31],j=[31,31,31,31,31,31,30,30,30,30,30,29];
  var jy2=jy-979,jm2=jm-1,jd2=jd-1;
  var jdn=365*jy2+Math.floor(jy2/4)*8-Math.floor(jy2/100)*2+Math.floor(jy2/400);
  for(var i=0;i<jm2;i++)jdn+=j[i];jdn+=jd2;
  var gdn=jdn+79,gy=1600+400*Math.floor(gdn/146097);gdn%=146097;
  var leap=true;
  if(gdn>=36525){gdn++;gy+=100*Math.floor(gdn/36524);gdn%=36524;if(gdn>=365)gdn++;else leap=false;}
  gy+=4*Math.floor(gdn/1461);gdn%=1461;
  if(gdn>=366){leap=false;gdn--;gy+=Math.floor(gdn/365);gdn%=365;}
  var ii=0;while(gdn>=g[ii]+(ii===1&&leap?1:0)){gdn-=g[ii]+(ii===1&&leap?1:0);ii++;}
  return{gy:gy,gm:ii+1,gd:gdn+1};
}
function jCalDraw(){
  var el=document.getElementById('jcal-grid');var titleEl=document.getElementById('jcal-title');
  if(!el)return;
  var mN=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
  if(titleEl)titleEl.textContent=mN[_jCalMonth-1]+' '+pN(_jCalYear);
  var dayN=['ش','ی','د','س','چ','پ','ج'];
  var days=_jCalMonth<=6?31:(_jCalMonth<=11?30:29);
  var fg=toGregorian(_jCalYear,_jCalMonth,1);
  var fd=new Date(fg.gy,fg.gm-1,fg.gd);
  var fdow=fd.getDay();
  var startCol=(fdow===6)?0:(fdow+1)%7;
  var today=todayJ();
  var html=dayN.map(function(d){return'<div class="jcal-day-hdr">'+d+'</div>';}).join('');
  for(var c=0;c<startCol;c++)html+='<div class="jcal-cell empty"></div>';
  for(var d=1;d<=days;d++){
    var ds=_jCalYear+'/'+String(_jCalMonth).padStart(2,'0')+'/'+String(d).padStart(2,'0');
    var rec=S.gz.find(function(g){return g.date===ds;});
    var gd2=toGregorian(_jCalYear,_jCalMonth,d);
    var future=new Date(gd2.gy,gd2.gm-1,gd2.gd)>new Date();
    var cls='jcal-cell';
    if(ds===today)cls+=' today';
    else if(future)cls+=' future';
    else if(rec)cls+=' has-rec';
    else cls+=' no-rec';
    var h2=rec?Object.values(rec.subjects||{}).reduce(function(a,v){return a+(v.hours||0);},0):0;
    html+='<div class="'+cls+'" title="'+ds+(h2?' | '+gzFmtH(h2):'')+'"'
      +(rec&&!future?' onclick="jCalOpenDay(\''+ds+'\')"':'')+'>'+pN(d)+'</div>';
  }
  el.innerHTML=html;
}
function jCalOpenDay(ds){
  var rec=S.gz.find(function(g){return g.date===ds;});
  gzOpenAdd(rec?rec.id:null,ds);
}

// ════════════════════════════════════════════════════════
// WEEKLY PLAN
// ════════════════════════════════════════════════════════
var WPLAN_NAMES=['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
var WPLAN_DOW=[6,0,1,2,3,4,5];
function loadWPlan(){return JSON.parse(localStorage.getItem('az_wplan')||'[[],[],[],[],[],[],[]]');}
function saveWPlan(p){localStorage.setItem('az_wplan',JSON.stringify(p));}
function loadWPlanDone(){return JSON.parse(localStorage.getItem('az_wplan_done')||'{}');}
function saveWPlanDone(d){localStorage.setItem('az_wplan_done',JSON.stringify(d));}
function wplanToggleDone(i,j){
  var key=i+'-'+j;
  var d=loadWPlanDone();
  d[key]=!d[key];
  saveWPlanDone(d);
  renderWeekPlan();
  gzWgRender();
}
function renderWeekPlan(){
  var el=document.getElementById('wplan-grid');if(!el)return;
  var plan=loadWPlan();
  var done=loadWPlanDone();
  var todayDow=new Date().getDay();
  var html='';
  WPLAN_NAMES.forEach(function(name,i){
    var isToday=WPLAN_DOW[i]===todayDow;
    var items=plan[i]||[];
    var doneCount=items.filter(function(_,j){return done[i+'-'+j];}).length;
    html+='<div class="wplan-day-card'+(isToday?' today':'')+'">';
    // header
    // calc planned total minutes for this day
    var dayMinutes=items.reduce(function(sum,it){var o=typeof it==='object'&&it?it:{h:0,m:0};return sum+(parseInt(o.h)||0)*60+(parseInt(o.m)||0);},0);
    var dayTimeStr=dayMinutes>0?(Math.floor(dayMinutes/60)>0?pN(Math.floor(dayMinutes/60))+'س ':'')+(dayMinutes%60>0?pN(dayMinutes%60)+'د':''):'';
    html+='<div class="wplan-day-hdr">';
    html+='<div class="wday-name">'+name+'</div>';
    if(items.length){
      html+='<div class="wday-count">'+pN(doneCount)+'/'+pN(items.length)+'</div>';
    }
    if(dayTimeStr)html+='<div class="wday-count" style="font-size:9px;margin-top:1px">⏱ '+dayTimeStr+'</div>';
    html+='</div>';
    // body items
    html+='<div class="wplan-day-body">';
    items.forEach(function(item,j){
      var isDone=!!done[i+'-'+j];
      var itemObj=(typeof item==='object'&&item!==null)?item:{text:item,subjIdx:-1,h:0,m:0};
      var clr=itemObj.subjIdx>=0?CLR[itemObj.subjIdx%CLR.length]:'var(--txt3)';
      var subjName=itemObj.subjIdx>=0&&getGzSubjects()[itemObj.subjIdx]?getGzSubjects()[itemObj.subjIdx]:'';
      var totalMin=(parseInt(itemObj.h)||0)*60+(parseInt(itemObj.m)||0);
      var timeStr=totalMin>0?(totalMin>=60?pN(Math.floor(totalMin/60))+'س'+(totalMin%60?pN(totalMin%60)+'د':''):pN(totalMin)+'د'):'';
      html+='<div class="wplan-item-new'+(isDone?' done':'')+'" style="border-right:3px solid '+clr+';padding-right:5px">';
      html+='<div class="wplan-item-check" onclick="wplanToggleDone('+i+','+j+')">'+(isDone?'✓':'')+'</div>';
      html+='<div style="flex:1;min-width:0">';
      if(subjName)html+='<div style="font-size:9px;font-weight:900;color:'+clr+';margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(subjName)+'</div>';
      html+='<span class="wplan-item-txt">'+esc(itemObj.text||itemObj)+'</span>';
      html+='</div>';
      if(timeStr)html+='<span style="font-size:9px;font-weight:900;color:var(--txt3);flex-shrink:0;background:var(--sur3);padding:1px 4px;border-radius:3px;white-space:nowrap">'+timeStr+'</span>';
      html+='<button class="wplan-item-del-new" onclick="wplanDel('+i+','+j+')" title="حذف">✕</button>';
      html+='</div>';
    });
    html+='</div>';
    // footer add
    html+='<div class="wplan-day-footer">';
    html+='<div class="wplan-inline-add" id="wplan-add-form-'+i+'">';
    // subject dropdown
    var subjOpts=getGzSubjects().map(function(s,si){return'<option value="'+si+'">'+esc(s)+'</option>';}).join('');
    html+='<select class="wplan-inline-inp" id="wplan-subj-'+i+'" style="margin-bottom:4px"><option value="-1">— انتخاب درس —</option>'+subjOpts+'</select>';
    html+='<input class="wplan-inline-inp" id="wplan-inp-'+i+'" placeholder="عنوان تسک..." style="margin-bottom:4px" '
      +'onkeydown="if(event.key===\'Enter\'){wplanAdd('+i+');} if(event.key===\'Escape\'){wplanHideAdd('+i+')}">';
    html+='<div style="display:flex;gap:4px;align-items:center;margin-bottom:4px">';
    html+='<input type="number" class="wplan-inline-inp" id="wplan-h-'+i+'" placeholder="ساعت" min="0" max="24" style="flex:1;min-width:0" value="1">';
    html+='<span style="font-size:10px;color:var(--txt3);flex-shrink:0">ساعت</span>';
    html+='<input type="number" class="wplan-inline-inp" id="wplan-m-'+i+'" placeholder="دقیقه" min="0" max="59" style="flex:1;min-width:0" value="0">';
    html+='<span style="font-size:10px;color:var(--txt3);flex-shrink:0">دقیقه</span>';
    html+='</div>';
    html+='<div class="wplan-inline-btns">';
    html+='<button class="wplan-inline-confirm" onclick="wplanAdd('+i+')">✓ ثبت</button>';
    html+='<button class="wplan-inline-cancel" onclick="wplanHideAdd('+i+')">✕</button>';
    html+='</div></div>';
    html+='<button class="wplan-add-btn" id="wplan-add-btn-'+i+'" onclick="wplanShowAdd('+i+')">+ افزودن تسک</button>';
    html+='</div>';
    html+='</div>';
  });
  el.innerHTML=html;
}
function wplanShowAdd(i){
  document.getElementById('wplan-add-form-'+i).classList.add('open');
  document.getElementById('wplan-add-btn-'+i).style.display='none';
  setTimeout(function(){var inp=document.getElementById('wplan-inp-'+i);if(inp)inp.focus();},30);
}
function wplanHideAdd(i){
  var form=document.getElementById('wplan-add-form-'+i);
  if(form){form.classList.remove('open'); var inp=document.getElementById('wplan-inp-'+i);if(inp)inp.value='';}
  var btn=document.getElementById('wplan-add-btn-'+i);
  if(btn)btn.style.display='';
}
function wplanAdd(i){
  var inp=document.getElementById('wplan-inp-'+i);
  if(!inp||!inp.value.trim())return;
  var subjIdx=parseInt(document.getElementById('wplan-subj-'+i)?.value??-1);
  var h=parseInt(document.getElementById('wplan-h-'+i)?.value)||0;
  var m=parseInt(document.getElementById('wplan-m-'+i)?.value)||0;
  var p=loadWPlan();p[i]=p[i]||[];
  p[i].push({text:inp.value.trim(),subjIdx:subjIdx,h:h,m:m});
  saveWPlan(p);
  wplanHideAdd(i);
  renderWeekPlan();
  gzWgRender();
}
function wplanDel(i,j){
  var p=loadWPlan();p[i].splice(j,1);saveWPlan(p);
  // also clean done state
  var d=loadWPlanDone();
  delete d[i+'-'+j];
  saveWPlanDone(d);
  renderWeekPlan();
  gzWgRender();
}
function wplanReset(){
  if(!confirm('برنامه هفتگی پاک بشه؟'))return;
  saveWPlan([[],[],[],[],[],[],[]]);
  saveWPlanDone({});
  renderWeekPlan();
  gzWgRender();
}


// ════════════════════════════════════════════════════════
// دروس عمومی
// ════════════════════════════════════════════════════════
function omLoad(){return JSON.parse(localStorage.getItem('az_omoomi')||'[]');}
function omSave(d){localStorage.setItem('az_omoomi',JSON.stringify(d));}

function omAddSubjModal(){
  document.getElementById('om-subj-name').value='';
  document.getElementById('om-subj-coeff').value='1';
  document.getElementById('m-om-subj').style.display='flex';
  setTimeout(()=>document.getElementById('om-subj-name').focus(),50);
}
function omConfirmAddSubj(){
  var name=document.getElementById('om-subj-name').value.trim();
  if(!name)return;
  var coeff=parseFloat(document.getElementById('om-subj-coeff').value)||1;
  var data=omLoad();
  data.push({id:'om-'+Date.now(),name,coeff,topics:[]});
  omSave(data);
  closeM('m-om-subj');
  omRender();
}

function omTopicWeightInput(){
  // update the used bar in modal dynamically
  var inp=document.getElementById('om-topic-weight');
  var subjId=document.getElementById('om-topic-subj-id').value;
  if(!inp||!subjId)return;
  var val=parseFloat(inp.value)||0;
  var data=omLoad();
  var s=data.find(x=>x.id===subjId);
  if(!s)return;
  var used=(s.topics||[]).reduce(function(a,t){return a+(t.weight||0);},0);
  var total=20;
  var usedAfter=used+val;
  var pct=Math.min(usedAfter/total*100,100);
  var bar=document.getElementById('om-topic-used-bar');
  if(bar)bar.style.width=pct+'%';
  var remaining=Math.max(0,total-used);
  var remLbl=document.getElementById('om-topic-remaining-lbl');
  if(remLbl)remLbl.textContent=pN2(Math.max(0,total-usedAfter))+' نمره';
  if(usedAfter>20){inp.style.borderColor='var(--P)';}
  else{inp.style.borderColor='';}
}
function omSetWeight(w){
  var inp=document.getElementById('om-topic-weight');
  if(inp){inp.value=w;omTopicWeightInput();}
}
function omSetRemainingWeight(){
  var subjId=document.getElementById('om-topic-subj-id').value;
  var data=omLoad();
  var s=data.find(x=>x.id===subjId);
  if(!s)return;
  var used=(s.topics||[]).reduce(function(a,t){return a+(t.weight||0);},0);
  var remaining=Math.max(0,20-used);
  omSetWeight(Math.round(remaining*4)/4);
}

function omAddTopicModal(subjId){
  document.getElementById('om-topic-name').value='';
  document.getElementById('om-topic-weight').value='1';
  document.getElementById('om-topic-subj-id').value=subjId;
  var data=omLoad();
  var s=data.find(x=>x.id===subjId);
  var sName=s?s.name:'';
  document.getElementById('om-topic-modal-title').textContent='افزودن مبحث';
  document.getElementById('om-topic-modal-sub').textContent=sName?'درس: '+sName:'';
  // update used weight bar
  var topics=s?s.topics||[]:[];
  var used=topics.reduce(function(a,t){return a+(t.weight||0);},0);
  var remaining=Math.max(0,20-used);
  var usedPct=Math.min(used/20*100,100);
  var bar=document.getElementById('om-topic-used-bar');
  if(bar){bar.style.width=usedPct+'%';bar.style.background=used>=20?'var(--P)':'';}
  var usedLbl=document.getElementById('om-topic-used-lbl');
  if(usedLbl)usedLbl.textContent=pN2(used)+' از ۲۰ نمره';
  var remLbl=document.getElementById('om-topic-remaining-lbl');
  if(remLbl)remLbl.textContent=pN2(remaining)+' نمره';
  if(used>=20){alert('بارم این درس به ۲۰ نمره رسیده. ابتدا یک مبحث را ویرایش یا حذف کن.');return;}
  document.getElementById('m-om-topic').style.display='flex';
  setTimeout(()=>document.getElementById('om-topic-name').focus(),50);
}
function omConfirmAddTopic(){
  var name=document.getElementById('om-topic-name').value.trim();
  var weight=parseFloat(document.getElementById('om-topic-weight').value)||1;
  var subjId=document.getElementById('om-topic-subj-id').value;
  if(!name)return;
  if(!subjId)return;
  var data=omLoad();
  var s=data.find(x=>x.id===subjId);
  if(!s)return;
  s.topics=s.topics||[];
  var used=s.topics.reduce(function(a,t){return a+(t.weight||0);},0);
  if(used+weight>20.01){
    alert('بارم‌بندی از ۲۰ نمره بیشتر میشه! باقی‌مانده: '+pN2(Math.max(0,20-used))+' نمره');
    return;
  }
  s.topics.push({id:'t-'+Date.now(),name,weight,done:false});
  omSave(data);
  closeM('m-om-topic');
  omRender();
}

function omToggleTopic(subjId,topicId){
  var data=omLoad();
  var s=data.find(x=>x.id===subjId);
  if(!s)return;
  var t=s.topics.find(x=>x.id===topicId);
  if(!t)return;
  t.done=!t.done;
  omSave(data);
  omRender();
}
function omDelTopic(subjId,topicId,e){
  e.stopPropagation();
  var data=omLoad();
  var s=data.find(x=>x.id===subjId);
  if(!s)return;
  s.topics=s.topics.filter(x=>x.id!==topicId);
  omSave(data);
  omRender();
}
function omDelSubj(subjId){
  if(!confirm('این درس و تمام مباحثش پاک بشه؟'))return;
  var data=omLoad().filter(x=>x.id!==subjId);
  omSave(data);
  omRender();
}

function omDonut(doneW, totalW, clr, size){
  // Draw SVG donut chart
  var r=size/2-8, cx=size/2, cy=size/2;
  var circ=2*Math.PI*r;
  var pct=totalW>0?doneW/totalW:0;
  var dash=pct*circ;
  var gap=circ-dash;
  var scoreClr=pct>=0.8?'var(--G)':pct>=0.5?'var(--Y)':'var(--P)';
  var pctTxt=Math.round(pct*100);
  return '<svg class="om-donut-svg" width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'">'
    +'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="'+clr+'22" stroke-width="12"/>'
    +'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="'+clr+'" stroke-width="12"'
    +' stroke-dasharray="'+dash.toFixed(2)+' '+gap.toFixed(2)+'"'
    +' stroke-dashoffset="'+( circ*0.25 ).toFixed(2)+'"'
    +' stroke-linecap="round" transform="rotate(-90 '+cx+' '+cy+')" style="transition:stroke-dasharray .6s"/>'
    +'<text x="'+cx+'" y="'+(cy+2)+'" text-anchor="middle" dominant-baseline="middle"'
    +' font-size="13" font-weight="900" fill="'+scoreClr+'" font-family="Vazirmatn,sans-serif">'+pctTxt+'٪</text>'
    +'</svg>';
}

function omRender(){
  var data=omLoad();
  var grid=document.getElementById('om-grid');
  var empty=document.getElementById('om-empty');
  var summary=document.getElementById('om-summary');
  if(!grid)return;
  if(!data.length){
    grid.innerHTML='';
    empty.style.display='block';
    if(summary)summary.style.display='none';
    return;
  }
  empty.style.display='none';

  // ── weighted summary (each subject out of 20, weighted by coeff)
  var sumWeightedScore=0, sumTotalCoeff=0;
  data.forEach(function(s){
    var topics=s.topics||[];
    var totalW=topics.reduce(function(a,t){return a+(t.weight||0);},0);
    var doneW=topics.filter(function(t){return t.done;}).reduce(function(a,t){return a+(t.weight||0);},0);
    var coeff=s.coeff||1;
    // score out of 20 for this subject
    var scoreOf20=totalW>0?(doneW/totalW)*20:0;
    sumWeightedScore+=scoreOf20*coeff;
    sumTotalCoeff+=coeff;
  });
  var avgScore20=sumTotalCoeff>0?sumWeightedScore/sumTotalCoeff:0;
  var avgPct=avgScore20/20*100;

  var allTopics=data.flatMap(function(s){return s.topics||[];});
  var allTotal=allTopics.reduce(function(a,t){return a+(t.weight||0);},0);
  var allDone=allTopics.filter(function(t){return t.done;}).reduce(function(a,t){return a+(t.weight||0);},0);

  if(summary){
    summary.style.display='flex';
    var sv=document.getElementById('om-sum-score');
    if(sv)sv.textContent=parseFloat(avgScore20.toFixed(2)).toLocaleString('fa-IR');
    var st=document.getElementById('om-sum-total-score');
    if(st)st.textContent='از ۲۰ نمره (میانگین وزن‌دار)';
    var sb=document.getElementById('om-sum-bar');
    if(sb){sb.style.width=Math.min(avgPct,100)+'%';sb.style.background=avgScore20>=16?'linear-gradient(90deg,var(--G),#00e5a0)':avgScore20>=10?'linear-gradient(90deg,var(--Y),#ffcd3c)':'linear-gradient(90deg,var(--P),#ff6b6b)';}
    var stp=document.getElementById('om-sum-topics');
    if(stp)stp.textContent=pN(allTopics.filter(function(t){return t.done;}).length)+' از '+pN(allTopics.length)+' مبحث تکمیل';
    var spc=document.getElementById('om-sum-pct');
    if(spc)spc.textContent=pN(Math.round(avgPct))+'٪';
  }

  var CLR_OM=['#6366f1','#22c55e','#f59e0b','#ef4444','#06b6d4','#a855f7','#ec4899','#14b8a6','#f97316','#84cc16'];

  grid.innerHTML=data.map(function(s,si){
    var clr=CLR_OM[si%CLR_OM.length];
    var topics=s.topics||[];
    var totalW=topics.reduce(function(a,t){return a+(t.weight||0);},0);
    var doneW=topics.filter(function(t){return t.done;}).reduce(function(a,t){return a+(t.weight||0);},0);
    var scoreOf20=totalW>0?(doneW/totalW)*20:0;
    var pct=totalW>0?Math.round(doneW/totalW*100):0;
    var remaining=Math.max(0,20-totalW);
    var scoreClr=pct>=80?'var(--G)':pct>=50?'var(--Y)':'var(--P)';
    var coeff=s.coeff||1;

    var topicsHtml=topics.map(function(t){
      var rowClass='om-topic-row'+(t.done?' done':'');
      var checkStyle=t.done?('border-color:'+clr+';background:'+clr):'';
      var sid=s.id, tid=t.id;
      return '<div class="'+rowClass+'" onclick="omToggleTopic(\''+sid+'\',\''+tid+'\')">'
        +'<div class="om-topic-check" style="'+checkStyle+'">'+(t.done?'✓':'')+'</div>'
        +'<span class="om-topic-name">'+esc(t.name)+'</span>'
        +'<span class="om-topic-weight" style="background:'+clr+'18;border:1px solid '+clr+'40;color:'+clr+'">'+pN2(t.weight)+' نمره</span>'
        +'<button class="om-topic-del" onclick="event.stopPropagation();omDelTopic(\''+sid+'\',\''+tid+'\',event)" title="حذف">✕</button>'
        +'</div>';
    }).join('');

    var segBar=topics.length?'<div style="display:flex;height:6px;border-radius:99px;overflow:hidden;gap:1px">'
      +topics.map(function(t){
        var w=(t.weight/Math.max(totalW,0.001)*100).toFixed(1);
        return '<div style="flex:'+w+';background:'+(t.done?clr:clr+'28')+';transition:background .3s" title="'+esc(t.name)+': '+pN2(t.weight)+' نمره"></div>';
      }).join('')+'</div>':'';

    return '<div class="om-subj-card">'
      +'<div class="om-subj-hdr">'
      +'<div style="display:flex;align-items:center;gap:10px">'
      +'<div style="width:12px;height:12px;border-radius:50%;background:'+clr+';flex-shrink:0;box-shadow:0 0 8px '+clr+'88"></div>'
      +'<div>'
      +'<span class="om-subj-name">'+esc(s.name)+'</span>'
      +(coeff!==1?'<span style="font-size:10px;color:var(--txt3);margin-right:6px;background:var(--sur3);padding:1px 5px;border-radius:99px">ضریب '+pN2(coeff)+'</span>':'')
      +'</div>'
      +'</div>'
      +'<div style="display:flex;align-items:center;gap:6px">'
      +'<div class="om-score-badge" style="background:'+scoreClr+'18;border:1px solid '+scoreClr+'44;color:'+scoreClr+'">'
      +pN2(Math.round(scoreOf20*100)/100)+'<span>از ۲۰ نمره</span>'
      +'</div>'
      +'<button onclick="omDelSubj(\''+s.id+'\')" style="background:none;border:none;color:var(--txt3);cursor:pointer;font-size:13px;padding:2px 4px" title="حذف درس">🗑</button>'
      +'</div>'
      +'</div>'
      // donut
      +'<div class="om-donut-wrap">'
      +omDonut(doneW,totalW,clr,88)
      +'<div class="om-donut-legend">'
      +'<div class="om-donut-legend-row"><span class="om-donut-legend-dot" style="background:'+clr+'"></span><span style="font-weight:800;color:var(--txt)">'+pN(topics.filter(function(t){return t.done;}).length)+' مبحث تکمیل</span></div>'
      +'<div class="om-donut-legend-row"><span class="om-donut-legend-dot" style="background:'+clr+'30"></span><span style="color:var(--txt3)">'+(topics.length-topics.filter(function(t){return t.done;}).length)+' مبحث باقی</span></div>'
      +(remaining>0?'<div class="om-donut-legend-row"><span class="om-donut-legend-dot" style="background:var(--Y)"></span><span style="color:var(--Y);font-size:10px">'+pN2(remaining)+' نمره بارم ثبت‌نشده</span></div>':'')
      +'</div>'
      +'</div>'
      +(segBar?'<div style="padding:0 16px 8px">'+segBar+'</div>':'')
      +(topics.length?'<div class="om-topics-list">'+topicsHtml+'</div>':'<div style="padding:14px 16px;font-size:12px;color:var(--txt3);text-align:center;font-style:italic">هنوز مبحثی اضافه نشده</div>')
      +'<div class="om-subj-footer">'
      +(totalW>=20
        ?'<button class="btn bg bsm" style="flex:1;font-size:12px;opacity:.6;cursor:not-allowed" disabled>✓ بارم کامل شد (۲۰/۲۰)</button>'
        :'<button class="btn bp bsm" style="flex:1;font-size:12px" onclick="omAddTopicModal(\''+s.id+'\')">+ افزودن مبحث ('+pN2(Math.round((20-totalW)*100)/100)+' نمره باقی)</button>'
      )
      +'</div>'
      +'</div>';
  }).join('');
}



function pN2(n){
  // persian number with possible decimal
  var s=parseFloat(n).toLocaleString('fa-IR');
  return s;
}

// ════════════════════════════════════════════════════════
// PWA INSTALL
// ════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════
// PWA DETECTION & INSTALL
// ═══════════════════════════════════════════════════════════
let _deferredInstall=null;
window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();
  _deferredInstall=e;
  const el=document.getElementById('pwa-auto-install');
  if(el)el.style.display='block';
  const mg=document.getElementById('pwa-manual-guide');
  if(mg)mg.style.display='none';
});
function installPWA(){
  if(!_deferredInstall)return;
  _deferredInstall.prompt();
  _deferredInstall.userChoice.then(r=>{
    if(r.outcome==='accepted'){
      const ai=document.getElementById('pwa-auto-install');
      if(ai)ai.style.display='none';
      const im=document.getElementById('pwa-installed-msg');
      if(im)im.style.display='block';
      const mg=document.getElementById('pwa-manual-guide');
      if(mg)mg.style.display='none';
    }
    _deferredInstall=null;
  });
}
window.addEventListener('appinstalled',()=>{
  const ai=document.getElementById('pwa-auto-install');
  if(ai)ai.style.display='none';
  const im=document.getElementById('pwa-installed-msg');
  if(im)im.style.display='block';
  const mg=document.getElementById('pwa-manual-guide');
  if(mg)mg.style.display='none';
  _deferredInstall=null;
});
function pwaDetectAndShowGuide(){
  // اگه standalone هست، نصب شده
  if(window.matchMedia('(display-mode:standalone)').matches||window.navigator.standalone){
    const ai=document.getElementById('pwa-auto-install');if(ai)ai.style.display='none';
    const im=document.getElementById('pwa-installed-msg');if(im)im.style.display='block';
    const mg=document.getElementById('pwa-manual-guide');if(mg)mg.style.display='none';
    return;
  }
  // تشخیص پلتفرم
  var ua=navigator.userAgent;
  var isIOS=/iPhone|iPad|iPod/i.test(ua);
  var isAndroid=/Android/i.test(ua);
  var isChromeDesktop=!isIOS&&!isAndroid&&(/Chrome/i.test(ua)&&!/Edg|OPR/i.test(ua));
  document.getElementById('pwa-guide-ios').style.display=isIOS?'block':'none';
  document.getElementById('pwa-guide-android').style.display=isAndroid?'block':'none';
  document.getElementById('pwa-guide-chrome').style.display=isChromeDesktop?'block':'none';
}


// ════ GOZARESH SUB-TABS ════
var _gzActiveTab = 'today';
function gzSwitchTab(tab){
  _gzActiveTab = tab;
  ['today','stats','cal','plan','history'].forEach(function(t){
    var btn = document.getElementById('gztab-'+t);
    var panel = document.getElementById('gzp-'+t);
    if(btn) btn.classList.toggle('active', t===tab);
    if(panel) panel.classList.toggle('active', t===tab);
  });
  // show shared filters only for stats & history
  var sharedFilters = document.getElementById('gz-shared-filters');
  if(sharedFilters) sharedFilters.style.display = (tab==='stats'||tab==='history') ? 'flex' : 'none';
  // trigger renders for specific tabs
  if(tab==='cal'){ jCalRender(); }
  if(tab==='stats'){ renderGz(); }
  if(tab==='plan'){ renderWeekPlan(); gzWgRender(); }
  if(tab==='history'){ renderGz(); }
  if(tab==='today'){ gzTodayInit(); }
}

// ════ SIDEBAR TOGGLE ════
function _syncSidebarUI(collapsed){
  var sb=document.querySelector('.sidebar');
  var mn=document.querySelector('.main');
  var btn=document.getElementById('sidebar-toggle-btn');
  var miniTabs=document.getElementById('sidebar-mini-tabs');
  if(sb){ sb.classList.toggle('collapsed', collapsed); }
  if(mn){ mn.classList.toggle('sidebar-collapsed', collapsed); }
  if(btn){
    btn.style.display = 'flex';
    btn.textContent = collapsed ? '☰' : '‹';
    btn.style.right = collapsed ? '52px' : '250px';
  }
  if(miniTabs){
    miniTabs.classList.toggle('visible', collapsed);
    // sync logo image
    var iconLink = document.getElementById('pwa-icon-link');
    var miniLogo = document.getElementById('mini-rail-logo');
    if(iconLink && miniLogo && iconLink.href) miniLogo.src = iconLink.href;
  }
  // update active mini tab
  var cur=document.querySelector('.sec.active');
  if(cur){
    var id=cur.id.replace('sec-','');
    document.querySelectorAll('.sidebar-mini-tab').forEach(function(t){
      var oc=t.getAttribute('onclick')||'';
      t.classList.toggle('active', oc.includes("'"+id+"'"));
    });
  }
}
function toggleSidebar(){
  var collapsed=!document.querySelector('.sidebar').classList.contains('collapsed');
  _syncSidebarUI(collapsed);
  localStorage.setItem('sb_collapsed', collapsed?'1':'0');
}
function openSidebarTo(section){
  // just navigate, keep sidebar state as-is
  go(section);
  // update active highlights in mini rail
  setTimeout(function(){
    var cur=document.querySelector('.sec.active');
    if(cur){
      var id=cur.id.replace('sec-','');
      document.querySelectorAll('.sidebar-mini-tab').forEach(function(t){
        var oc=t.getAttribute('onclick')||'';
        t.classList.toggle('active', oc.includes("'"+id+"'"));
      });
    }
  }, 50);
}
// ════════════════════════════════════════════════════════
// RESTORE SIDEBAR STATE
// ════════════════════════════════════════════════════════
(function(){
  var collapsed=localStorage.getItem('sb_collapsed')==='1';
  _syncSidebarUI(collapsed);
  var btn=document.getElementById('sidebar-toggle-btn');
  if(btn) btn.style.right = collapsed ? '52px' : '250px';
  // فقط اگه sidebar باز بود، انیمیشن ورود بده
  if(!collapsed){
    var sb=document.querySelector('.sidebar');
    if(sb){ sb.classList.add('anim-init'); setTimeout(()=>sb.classList.remove('anim-init'),600); }
  }
})();

// ════════════════════════════════════════════════════════
// RIPPLE EFFECT — افکت موج دکمه‌ها
// ════════════════════════════════════════════════════════
document.addEventListener('click', function(e) {
  const btn = e.target.closest('.btn');
  if (!btn) return;
  const r = document.createElement('span');
  r.className = 'ripple';
  const rect = btn.getBoundingClientRect();
  r.style.left = (e.clientX - rect.left) + 'px';
  r.style.top  = (e.clientY - rect.top)  + 'px';
  btn.appendChild(r);
  setTimeout(() => r.remove(), 600);
});

// ════════════════════════════════════════════════════════
// INTERSECTION OBSERVER — انیمیشن ورود کارت‌ها به صفحه
// ════════════════════════════════════════════════════════
(function(){
  if (!window.IntersectionObserver) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.animationPlayState = 'running';
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });

  function observeCards() {
    document.querySelectorAll('.card, .stc, .qcard, .om-subj-card, .theme-card, .gz-day-card').forEach(el => {
      el.style.animationPlayState = 'paused';
      io.observe(el);
    });
  }
  
  // observe on load and after dynamic content
  window.addEventListener('load', () => setTimeout(observeCards, 100));
  const origRefresh = window.refresh;
  if (origRefresh) {
    window.refresh = function() { origRefresh.apply(this, arguments); setTimeout(observeCards, 120); };
  }
})();
