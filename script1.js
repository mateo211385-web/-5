// ════════════════════════════════════════════════════════
// MONTHLY REPORT
// ════════════════════════════════════════════════════════

function openMonthlyReport(){
  // populate month selector
  var months = getAvailableMonths();
  var sel = document.getElementById('mr-month-sel');
  sel.innerHTML = '';
  if(!months.length){
    document.getElementById('mr-body').innerHTML = '<div style="text-align:center;padding:40px;color:var(--txt3)">هنوز گزارش کاری ثبت نشده</div>';
    document.getElementById('m-monthly').style.display='flex';
    return;
  }
  months.forEach(function(m){
    var o = document.createElement('option');
    o.value = m.key;
    o.textContent = m.label;
    sel.appendChild(o);
  });
  sel.value = months[months.length-1].key; // latest month
  document.getElementById('m-monthly').style.display='flex';
  renderMonthlyReport();
}

function getAvailableMonths(){
  var seen = {}, result = [];
  S.gz.forEach(function(g){
    if(!g.date) return;
    var parts = g.date.split('/');
    if(parts.length < 2) return;
    var key = parts[0]+'/'+parts[1];
    if(!seen[key]){
      seen[key] = true;
      var MONTHS_FA = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
      var mIdx = parseInt(parts[1])-1;
      result.push({ key: key, year: parts[0], month: parts[1], label: MONTHS_FA[mIdx]+' '+parts[0] });
    }
  });
  result.sort(function(a,b){ return a.key > b.key ? 1 : -1; });
  return result;
}

function renderMonthlyReport(){
  var sel = document.getElementById('mr-month-sel');
  var key = sel.value; // e.g. "1403/04"
  var parts = key.split('/');
  var year = parts[0], month = parts[1];
  
  // filter gz records for this month
  var recs = S.gz.filter(function(g){ 
    return g.date && g.date.startsWith(key+'/');
  }).sort(function(a,b){ return (a.date||'') > (b.date||'') ? 1 : -1; });

  // filter exams for this month
  var examsMonth = S.exams.filter(function(e){
    return e.date && e.date.startsWith(key+'/');
  });

  // ── aggregate stats
  var totalH = 0, totalTests = 0, daysStudied = 0;
  var bestDay = null, bestH = 0;
  var moodSum = 0, moodCount = 0;
  var moodDist = {5:0,4:0,3:0,2:0,1:0};
  var subjHours = {}, subjTests = {};
  
  recs.forEach(function(g){
    var dayH = Object.values(g.subjects||{}).reduce(function(a,v){return a+(v.hours||0);},0);
    var dayT = Object.values(g.subjects||{}).reduce(function(a,v){return a+(v.tests||0);},0);
    totalH += dayH;
    totalTests += dayT;
    if(dayH > 0) daysStudied++;
    if(dayH > bestH){ bestH = dayH; bestDay = g.date; }
    if(g.mood){ moodSum += g.mood; moodCount++; moodDist[g.mood] = (moodDist[g.mood]||0)+1; }
    Object.entries(g.subjects||{}).forEach(function(kv){
      subjHours[kv[0]] = (subjHours[kv[0]]||0)+(kv[1].hours||0);
      subjTests[kv[0]] = (subjTests[kv[0]]||0)+(kv[1].tests||0);
    });
  });

  var avgH = daysStudied > 0 ? totalH/daysStudied : 0;
  var avgMood = moodCount > 0 ? (moodSum/moodCount).toFixed(1) : '—';
  var MOOD_LABELS = {5:'🔥 عالی',4:'😊 خوب',3:'😐 معمولی',2:'😴 خسته',1:'😓 ضعیف'};
  var MONTHS_FA = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
  var monthName = MONTHS_FA[parseInt(month)-1]+' '+year;

  // ── daily hours for chart
  var daysInMonth = parseInt(month) <= 6 ? 31 : parseInt(month) <= 11 ? 30 : 29;
  var dailyHours = new Array(daysInMonth).fill(0);
  recs.forEach(function(g){
    var d = parseInt((g.date||'').split('/')[2]||'0')-1;
    if(d >= 0 && d < daysInMonth){
      dailyHours[d] = Object.values(g.subjects||{}).reduce(function(a,v){return a+(v.hours||0);},0);
    }
  });

  // ── exam avg scores
  var examRows = examsMonth.map(function(e){
    if(!e.subjects||!e.subjects.length) return null;
    var total = e.subjects.reduce(function(a,s){ return a+(parseFloat(s.score)||0)*parseFloat(s.coef||1); },0);
    var coefs = e.subjects.reduce(function(a,s){ return a+parseFloat(s.coef||1); },0);
    return { name: e.name, date: e.date, avg: coefs ? (total/coefs).toFixed(1) : '—' };
  }).filter(Boolean);

  // ── subject table rows (sorted by hours desc)
  var subjRows = Object.keys(subjHours).sort(function(a,b){return subjHours[b]-subjHours[a];});

  // ── build HTML
  var ac = 'var(--acc)', g = 'var(--G)', p = 'var(--P)', y = 'var(--Y)';
  var html = '';

  // title
  html += '<div style="text-align:center;margin-bottom:22px">'
    +'<div style="font-size:22px;font-weight:900;color:var(--txt)">'+monthName+'</div>'
    +'<div style="font-size:12px;color:var(--txt3);margin-top:4px">'+pN(recs.length)+' روز ثبت‌شده</div>'
    +'</div>';

  // KPI cards
  html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;margin-bottom:22px">';
  var kpis = [
    { icon:'⏱', val: gzFmtH(totalH), lbl:'مجموع مطالعه', clr: ac },
    { icon:'📅', val: pN(daysStudied), lbl:'روز فعال', clr: g },
    { icon:'📊', val: gzFmtH(avgH), lbl:'میانگین روزانه', clr: 'var(--B)' },
    { icon:'📝', val: pN(totalTests), lbl:'تست زده', clr: 'var(--V)' },
    { icon:'😊', val: avgMood, lbl:'میانگین انرژی', clr: y },
  ];
  kpis.forEach(function(k){
    html += '<div style="background:var(--sur);border:1px solid var(--bdr);border-radius:var(--r);padding:16px;text-align:center">'
      +'<div style="font-size:22px;margin-bottom:4px">'+k.icon+'</div>'
      +'<div style="font-size:18px;font-weight:900;color:'+k.clr+';line-height:1.1">'+k.val+'</div>'
      +'<div style="font-size:10px;color:var(--txt3);margin-top:4px;font-weight:700">'+k.lbl+'</div>'
      +'</div>';
  });
  html += '</div>';

  // best day
  if(bestDay){
    html += '<div style="background:var(--G-d);border:1px solid var(--G);border-radius:var(--rs);padding:10px 16px;margin-bottom:18px;display:flex;align-items:center;gap:10px">'
      +'<span style="font-size:20px">🏆</span>'
      +'<div><span style="font-size:12px;font-weight:800;color:var(--G)">بهترین روز ماه: </span>'
      +'<span style="font-size:12px;color:var(--txt)">'+bestDay+' — '+gzFmtH(bestH)+'</span></div>'
      +'</div>';
  }

  // daily hours chart (canvas)
  html += '<div style="background:var(--sur);border:1px solid var(--bdr);border-radius:var(--r);padding:16px;margin-bottom:18px">'
    +'<div style="font-size:12px;font-weight:800;color:var(--txt2);margin-bottom:12px;text-transform:uppercase;letter-spacing:.5px">⏱ ساعات مطالعه روزانه</div>'
    +'<canvas id="mr-daily-chart" height="120" style="width:100%;display:block"></canvas>'
    +'</div>';

  // subject breakdown table
  if(subjRows.length){
    html += '<div style="background:var(--sur);border:1px solid var(--bdr);border-radius:var(--r);overflow:hidden;margin-bottom:18px">'
      +'<div style="font-size:12px;font-weight:800;color:var(--txt2);padding:12px 16px;background:var(--sur2);border-bottom:1px solid var(--bdr);text-transform:uppercase;letter-spacing:.5px">📚 تفکیک درس‌ها</div>'
      +'<table style="width:100%;border-collapse:collapse">'
      +'<thead><tr>'
      +'<th style="padding:10px 16px;font-size:10px;font-weight:800;color:var(--txt3);text-align:right;background:var(--sur2);border-bottom:1px solid var(--bdr)">درس</th>'
      +'<th style="padding:10px 16px;font-size:10px;font-weight:800;color:var(--txt3);text-align:center;background:var(--sur2);border-bottom:1px solid var(--bdr)">ساعت</th>'
      +'<th style="padding:10px 16px;font-size:10px;font-weight:800;color:var(--txt3);text-align:center;background:var(--sur2);border-bottom:1px solid var(--bdr)">تست</th>'
      +'<th style="padding:10px 16px;font-size:10px;font-weight:800;color:var(--txt3);text-align:center;background:var(--sur2);border-bottom:1px solid var(--bdr)">سهم</th>'
      +'</tr></thead><tbody>';
    subjRows.forEach(function(s,i){
      var h = subjHours[s]||0, t = subjTests[s]||0;
      var pct = totalH > 0 ? Math.round(h/totalH*100) : 0;
      var barW = pct+'%';
      html += '<tr style="border-bottom:1px solid var(--bdr)">'
        +'<td style="padding:10px 16px;font-size:13px;font-weight:700;color:var(--txt)">'+s+'</td>'
        +'<td style="padding:10px 16px;font-size:12px;font-weight:700;color:var(--acc);text-align:center">'+gzFmtH(h)+'</td>'
        +'<td style="padding:10px 16px;font-size:12px;font-weight:700;color:var(--txt2);text-align:center">'+pN(t)+'</td>'
        +'<td style="padding:10px 16px;min-width:100px">'
          +'<div style="display:flex;align-items:center;gap:8px">'
          +'<div style="flex:1;height:6px;background:var(--sur3);border-radius:99px;overflow:hidden">'
          +'<div style="width:'+barW+';height:100%;background:var(--acc);border-radius:99px"></div></div>'
          +'<span style="font-size:11px;font-weight:700;color:var(--txt3);min-width:30px">'+pct+'٪</span>'
          +'</div>'
        +'</td>'
        +'</tr>';
    });
    html += '</tbody></table></div>';
  }

  // exams this month
  if(examRows.length){
    html += '<div style="background:var(--sur);border:1px solid var(--bdr);border-radius:var(--r);overflow:hidden;margin-bottom:18px">'
      +'<div style="font-size:12px;font-weight:800;color:var(--txt2);padding:12px 16px;background:var(--sur2);border-bottom:1px solid var(--bdr);text-transform:uppercase;letter-spacing:.5px">📝 آزمون‌های این ماه</div>';
    examRows.forEach(function(e){
      var scoreColor = parseFloat(e.avg) >= 60 ? 'var(--G)' : parseFloat(e.avg) >= 35 ? 'var(--Y)' : 'var(--P)';
      html += '<div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid var(--bdr)">'
        +'<div><div style="font-size:13px;font-weight:700;color:var(--txt)">'+e.name+'</div>'
        +'<div style="font-size:11px;color:var(--txt3);margin-top:2px">'+e.date+'</div></div>'
        +'<div style="font-size:20px;font-weight:900;color:'+scoreColor+'">'+pN(e.avg)+'٪</div>'
        +'</div>';
    });
    html += '</div>';
  }

  // mood distribution
  if(moodCount > 0){
    html += '<div style="background:var(--sur);border:1px solid var(--bdr);border-radius:var(--r);padding:16px;margin-bottom:18px">'
      +'<div style="font-size:12px;font-weight:800;color:var(--txt2);margin-bottom:12px;text-transform:uppercase;letter-spacing:.5px">😊 توزیع حال و انرژی</div>'
      +'<div style="display:flex;flex-direction:column;gap:8px">';
    var moodColors = {5:'var(--G)',4:'var(--acc)',3:'var(--Y)',2:'var(--V)',1:'var(--P)'};
    [5,4,3,2,1].forEach(function(m){
      var cnt = moodDist[m]||0;
      var pct = moodCount > 0 ? Math.round(cnt/moodCount*100) : 0;
      html += '<div style="display:flex;align-items:center;gap:10px">'
        +'<span style="font-size:12px;min-width:80px;color:var(--txt2)">'+MOOD_LABELS[m]+'</span>'
        +'<div style="flex:1;height:8px;background:var(--sur3);border-radius:99px;overflow:hidden">'
        +'<div style="width:'+pct+'%;height:100%;background:'+moodColors[m]+';border-radius:99px;transition:width .6s ease"></div></div>'
        +'<span style="font-size:11px;color:var(--txt3);min-width:28px;text-align:left">'+pN(cnt)+'×</span>'
        +'</div>';
    });
    html += '</div></div>';
  }

  // daily notes section (collapsible)
  if(recs.length){
    html += '<div style="background:var(--sur);border:1px solid var(--bdr);border-radius:var(--r);overflow:hidden">'
      +'<div style="font-size:12px;font-weight:800;color:var(--txt2);padding:12px 16px;background:var(--sur2);border-bottom:1px solid var(--bdr);text-transform:uppercase;letter-spacing:.5px">📖 یادداشت‌های روزانه</div>';
    recs.filter(function(g){ return g.note||g.goal; }).forEach(function(g){
      html += '<div style="padding:12px 16px;border-bottom:1px solid var(--bdr)">'
        +'<div style="font-size:11px;font-weight:800;color:var(--acc);margin-bottom:4px">'+g.date+'</div>';
      if(g.note) html += '<div style="font-size:12px;color:var(--txt2);margin-bottom:3px">'+g.note+'</div>';
      if(g.goal) html += '<div style="font-size:11px;color:var(--txt3)">🎯 '+g.goal+'</div>';
      html += '</div>';
    });
    html += '</div>';
  }

  document.getElementById('mr-body').innerHTML = html;

  // draw daily chart after DOM update
  setTimeout(function(){
    var canvas = document.getElementById('mr-daily-chart');
    if(!canvas) return;
    canvas.width = canvas.offsetWidth || 600;
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    var maxH = Math.max.apply(null, dailyHours) || 1;
    var pad = {top:16, right:8, bottom:20, left:30};
    var cW = W-pad.left-pad.right, cH = H-pad.top-pad.bottom;
    var barW = Math.max(4, cW/daysInMonth - 3);
    var gridClr = getCSSVar('--chart-grid');
    var lblClr = getCSSVar('--chart-lbl');
    var accClr = getCSSVar('--acc');
    // grid lines
    [0,0.5,1].forEach(function(t){
      var y = pad.top + cH*(1-t);
      ctx.beginPath(); ctx.moveTo(pad.left,y); ctx.lineTo(W-pad.right,y);
      ctx.strokeStyle = gridClr; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = lblClr; ctx.font = '9px Vazirmatn,sans-serif'; ctx.textAlign='right';
      ctx.fillText((maxH*t).toFixed(1)+'h', pad.left-3, y+3);
    });
    // bars
    dailyHours.forEach(function(h,i){
      var x = pad.left + (cW/daysInMonth)*i + (cW/daysInMonth-barW)/2;
      var bH = cH*(h/maxH);
      var y = pad.top+cH-bH;
      ctx.fillStyle = h > 0 ? accClr+'BB' : gridClr;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x,y,barW,bH,2) : ctx.rect(x,y,barW,bH);
      ctx.fill();
      // day label every 5 days
      if((i+1)%5===0 || i===0){
        ctx.fillStyle = lblClr; ctx.font='8px Vazirmatn,sans-serif'; ctx.textAlign='center';
        ctx.fillText(pN(i+1), x+barW/2, pad.top+cH+13);
      }
    });
  }, 80);
}

// ════════════════════════════════════════════════════════
// WEBHOOK AUTO BACKUP
// ════════════════════════════════════════════════════════

function wbGetUrl(){ return localStorage.getItem('az_wb_url')||''; }
function wbSaveUrl(){
  var url = document.getElementById('wb-url').value.trim();
  if(!url){ alert('آدرس Webhook را وارد کنید'); return; }
  localStorage.setItem('az_wb_url', url);
  wbSetStatus('✅ آدرس ذخیره شد', 'var(--G)');
}
function wbSetStatus(msg, color){
  var el = document.getElementById('wb-status');
  if(el){ el.textContent = msg; el.style.color = color||'var(--txt2)'; }
}
function wbUpdateLastBackupUI(){
  var el = document.getElementById('wb-last-backup');
  if(!el) return;
  var last = localStorage.getItem('az_wb_last');
  var count = localStorage.getItem('az_wb_count')||'0';
  if(last){
    el.innerHTML = '🕐 آخرین پشتیبان‌گیری: <b style="color:var(--acc)">'+last+'</b> &nbsp;·&nbsp; مجموع ارسال: <b style="color:var(--acc)">'+count+' بار</b>';
  } else {
    el.textContent = 'هنوز پشتیبان‌گیری انجام نشده';
  }
}

async function wbCollectAllData(){
  var qs = await loadQsAsync();
  return {
    version: 3,
    app: 'MEHRANFAR KONKOOR',
    backupDate: new Date().toISOString(),
    backupDateJalali: new Date().toLocaleDateString('fa-IR'),
    // ── آزمون‌ها
    exams: S.exams,
    subjects: S.subjects,
    field: S.field,
    // ── گزارش کار روزانه
    gz: S.gz,
    gzSubjects: S.gzSubjects,
    // ── سوالات منتخب (با تصاویر base64)
    questions: qs,
    qTopics: S.qTopics,
    // ── برنامه هفتگی
    weeklyPlan: JSON.parse(localStorage.getItem('az_wplan')||'[[],[],[],[],[],[],[]]'),
    weeklyPlanDone: JSON.parse(localStorage.getItem('az_wplan_done')||'{}'),
    weeklyGoalTarget: parseInt(localStorage.getItem('az_wg_target'))||35,
    // ── دروس عمومی
    omoomi: JSON.parse(localStorage.getItem('az_omoomi')||'[]'),
    // ── وظایف
    todos: JSON.parse(localStorage.getItem('az_std_todos')||'[]'),
    // ── تنظیمات پاسخ‌برگ سفارشی
    pasakhbargCustom: JSON.parse(localStorage.getItem('az_pb_custom')||'null'),
    // ── ظاهر
    theme: localStorage.getItem('az_theme')||'mkpro',
  };
}

async function wbSendBackup(isManual){
  var url = wbGetUrl();
  if(!url) return false;
  try {
    var data = await wbCollectAllData();
    // estimate size
    var json = JSON.stringify(data);
    var sizeKb = (new Blob([json]).size/1024).toFixed(1);
    var res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-App': 'MEHRANFAR-KONKOOR', 'X-Backup-Size-KB': sizeKb },
      body: json
    });
    if(!res.ok) throw new Error('HTTP '+res.status);
    // record success
    var now = new Date().toLocaleString('fa-IR');
    localStorage.setItem('az_wb_last', now);
    localStorage.setItem('az_wb_last_date', new Date().toISOString().slice(0,10));
    var count = parseInt(localStorage.getItem('az_wb_count')||'0')+1;
    localStorage.setItem('az_wb_count', count);
    if(isManual) wbSetStatus('✅ ارسال موفق — '+sizeKb+' KB', 'var(--G)');
    wbUpdateLastBackupUI();
    return true;
  } catch(err){
    if(isManual) wbSetStatus('❌ خطا: '+err.message, 'var(--P)');
    return false;
  }
}

function wbTestNow(){ wbSendBackup(true); wbSetStatus('⏳ در حال ارسال...', 'var(--Y)'); }

function wbAutoBackupIfNeeded(){
  var url = wbGetUrl();
  if(!url) return;
  var lastDate = localStorage.getItem('az_wb_last_date')||'';
  var today = new Date().toISOString().slice(0,10);
  if(lastDate === today) return; // already done today
  // backup silently
  setTimeout(function(){ wbSendBackup(false); }, 3000);
}

// init webhook UI when settings section becomes visible
window.addEventListener('load', function(){
  // populate webhook url input if saved
  var urlInp = document.getElementById('wb-url');
  if(urlInp) urlInp.value = wbGetUrl();
  wbUpdateLastBackupUI();
  // run auto backup
  wbAutoBackupIfNeeded();
});
