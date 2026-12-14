const STORAGE_KEY='kitchenAccountingPrepWorkshopV1';
const GROUPS=['Кулинарные заготовки','Мясные заготовки'];
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=value=>{const n=Number(String(value??'').replace(',','.'));return Number.isFinite(n)?n:0};
const fmt=value=>String(Number(Number(value||0).toFixed(2))).replace('.',',');
const today=()=>new Date().toLocaleDateString('ru-RU');
const longDate=()=>{const value=new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});return value.charAt(0).toUpperCase()+value.slice(1)};
function readState(){
 try{
  const value=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
  if(!value||typeof value!=='object')return{list:[],names:{},group:GROUPS[0],sent:false};
  return{
   list:Array.isArray(value.list)?value.list.filter(x=>x&&typeof x.name==='string'&&number(x.qty)>0).map(x=>({id:String(x.id||crypto.randomUUID()),name:x.name.trim(),qty:number(x.qty),group:GROUPS.includes(x.group)?x.group:GROUPS[0]})):[],
   names:value.names&&typeof value.names==='object'&&!Array.isArray(value.names)?value.names:{},
   group:GROUPS.includes(value.group)?value.group:GROUPS[0],
   sent:value.sent===true
  };
 }catch(_){return{list:[],names:{},group:GROUPS[0],sent:false}}
}
function saveState(state){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));return true}catch(_){return false}}
function toast(message){const node=$('prepToast');if(!node)return;node.textContent=message;node.classList.add('on');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('on'),2600)}
function buildWorkbook(list){
 const encoder=new TextEncoder(),columns='ABCDEFGHIJK';
 const CULINARY=['Кур бульон','Луковый суп','Голландский','Мусс пармезан','Грибной соус','Биск','Мусс грибной','Джем','Томатный ббк','Соус бургер','Д/м','Прованское масло','Нуазетт','Крем пончики','Масса творог','Пюре корнеплод','Паштет','Улитки','Начинка на блины','Лук мармелад'];
 const MEAT=['Бавет стейк','Фарш гов','Фарш индейка','Куриное филе','Лосось','Креветки','Креветки панцирь','Краб','Тунец','Бавет Тт','Лосось Тт'];
 const crcTable=(()=>{const table=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;table[n]=c>>>0}return table})();
 const crc32=bytes=>{let c=0xFFFFFFFF;for(let i=0;i<bytes.length;i++)c=crcTable[(c^bytes[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
 function zip(files){
  const local=[],central=[];let offset=0;const now=new Date(),time=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1),day=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
  for(const [name,text] of files){
   const nameBytes=encoder.encode(name),data=encoder.encode(text),crc=crc32(data),lh=new DataView(new ArrayBuffer(30));
   lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(8,0,true);lh.setUint16(10,time,true);lh.setUint16(12,day,true);lh.setUint32(14,crc,true);lh.setUint32(18,data.length,true);lh.setUint32(22,data.length,true);lh.setUint16(26,nameBytes.length,true);
   local.push(lh.buffer,nameBytes,data);
   const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(10,0,true);ch.setUint16(12,time,true);ch.setUint16(14,day,true);ch.setUint32(16,crc,true);ch.setUint32(20,data.length,true);ch.setUint32(24,data.length,true);ch.setUint16(28,nameBytes.length,true);ch.setUint32(42,offset,true);
   central.push(ch.buffer,nameBytes);offset+=30+nameBytes.length+data.length;
  }
  const centralSize=central.reduce((sum,item)=>sum+item.byteLength,0),end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,centralSize,true);end.setUint32(16,offset,true);
  return new Blob([...local,...central,end.buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 }
 const normalized=list.map(item=>({...item,name:item.name.trim(),key:item.name.trim().toLocaleLowerCase('ru-RU')})),cells={};
 const put=(col,row,value,style=0)=>{cells[columns[col]+row]={value,style,n:typeof value==='number'}};
 put(0,1,'ЧЕК-ЛИСТ КУХНИ — ЗАГОТОВОЧНЫЙ ЦЕХ',1);put(0,2,'Дата:',2);put(1,2,today(),3);put(3,2,'Ответственный:',2);put(0,4,GROUPS[0],4);put(6,4,GROUPS[1],4);
 const headers=['Наименование заготовки','Ед.','Мин. остаток','Факт. остаток','Нужно сделать'];
 headers.forEach((value,index)=>{put(index,5,value,5);put(index+6,5,value,5)});
 const fill=(names,group,start)=>{
  const items=names.map(name=>({name,qty:normalized.filter(item=>item.group===group&&item.key===name.toLocaleLowerCase('ru-RU')).reduce((sum,item)=>sum+item.qty,0)}));
  normalized.filter(item=>item.group===group&&!names.some(name=>name.toLocaleLowerCase('ru-RU')===item.key)).forEach(item=>{const found=items.find(entry=>entry.name.toLocaleLowerCase('ru-RU')===item.key);if(found)found.qty+=item.qty;else items.push({name:item.name,qty:item.qty})});
  let row=6;
  for(const item of items){put(start,row,item.name,3);put(start+1,row,'кг',6);put(start+2,row,1,6);put(start+3,row,null,7);if(item.qty>0)put(start+4,row,item.qty,8);else put(start+4,row,null,7);row++}
  return row;
 };
 const last=Math.max(fill(CULINARY,GROUPS[0],0),fill(MEAT,GROUPS[1],6),7)-1;let rows='';
 for(let row=1;row<=last;row++){let out='';for(let col=0;col<11;col++){const address=columns[col]+row,cell=cells[address];if(!cell)continue;out+=cell.value==null?`<c r="${address}" s="${cell.style}"/>`:cell.n?`<c r="${address}" s="${cell.style}"><v>${cell.value}</v></c>`:`<c r="${address}" s="${cell.style}" t="inlineStr"><is><t xml:space="preserve">${esc(cell.value)}</t></is></c>`}rows+=`<row r="${row}"${row===1?' ht="26" customHeight="1"':row===5?' ht="32" customHeight="1"':''}>${out}</row>`}
 const widths=[26,7,13,13,15,3,26,7,13,13,15].map((width,index)=>`<col min="${index+1}" max="${index+1}" width="${width}" customWidth="1"/>`).join('');
 const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><cols>${widths}</cols><sheetData>${rows}</sheetData><mergeCells count="3"><mergeCell ref="A1:K1"/><mergeCell ref="A4:E4"/><mergeCell ref="G4:K4"/></mergeCells><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/></worksheet>`;
 const border='<border><left style="thin"><color rgb="FFBBBBBB"/></left><right style="thin"><color rgb="FFBBBBBB"/></right><top style="thin"><color rgb="FFBBBBBB"/></top><bottom style="thin"><color rgb="FFBBBBBB"/></bottom><diagonal/></border>',center='<alignment horizontal="center" vertical="center" wrapText="1"/>';
 const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="15"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2EE"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF3C4"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${border}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${center}</xf><xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${center}</xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">${center}</xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">${center}</xf><xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">${center}</xf></cellXfs></styleSheet>`;
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 return zip([['[Content_Types].xml',xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],['_rels/.rels',xml+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],['xl/workbook.xml',xml+`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="Заготовочный цех" sheetId="1" r:id="rId1"/></sheets></workbook>`],['xl/_rels/workbook.xml.rels',xml+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',sheet]]);
}
export function createPrepWorkshopUI(){
 let state=readState(),busy=false;
 const persist=()=>{if(!saveState(state)){toast('Не удалось сохранить список. Проверь свободное место на устройстве.');return false}render();return true};
 const markChanged=()=>{state.sent=false;persist()};
 function render(){
  const date=$('prepToday'),count=$('prepCount'),sent=$('prepSent'),listNode=$('prepList'),share=$('prepShare'),clear=$('prepClear'),datalist=$('prepNameOptions');
  if(!date||!count||!sent||!listNode)return;
  date.textContent=longDate();count.textContent=String(state.list.length);sent.textContent=state.sent?'Отправлено':'Не отправлено';sent.classList.toggle('is-sent',state.sent);sent.parentElement?.classList.toggle('is-sent',state.sent);
  listNode.innerHTML=state.list.length?state.list.map(item=>'<article class="prep-item"><div class="prep-item-name"><strong>'+esc(item.name)+'</strong><small>'+esc(item.group)+'</small></div><strong class="prep-item-qty">'+fmt(item.qty)+' кг</strong><button class="prep-remove" type="button" data-prep-remove="'+esc(item.id)+'" aria-label="Удалить '+esc(item.name)+'">×</button></article>').join(''):'<div class="empty">Список пока пуст. Добавь первую заготовку.</div>';
  if(datalist)datalist.innerHTML=Object.keys(state.names).sort((a,b)=>a.localeCompare(b,'ru')).map(name=>'<option value="'+esc(name)+'">').join('');
  if(share)share.disabled=!state.list.length||busy;if(clear)clear.hidden=!state.list.length;
  const total=state.list.reduce((sum,item)=>sum+item.qty,0);const totalNode=$('prepTotal');if(totalNode)totalNode.textContent=fmt(total)+' кг';
  const dateLabel=$('prepDateLabel');if(dateLabel)dateLabel.textContent=today();
 }
 function setGroup(group){state.group=GROUPS.includes(group)?group:GROUPS[0];$('prepGroup').value=state.group}
 function addItem(){
  const name=$('prepName').value.trim().replace(/\s+/g,' '),qty=number($('prepQty').value);
  if(!name){toast('Укажи название заготовки');$('prepName').focus();return}
  if(!(qty>0)){toast('Укажи количество больше нуля');$('prepQty').focus();return}
  const existing=state.list.find(item=>item.group===state.group&&item.name.toLocaleLowerCase('ru-RU')===name.toLocaleLowerCase('ru-RU'));
  if(existing)existing.qty=Math.round((existing.qty+qty)*1000)/1000;
  else state.list.push({id:crypto.randomUUID(),name,qty,group:state.group});
  state.names[name]=state.group;state.sent=false;saveState(state);$('prepName').value='';$('prepQty').value='';render();$('prepName').focus();
 }
 function textSummary(){
  let text='ЗАГОТОВОЧНЫЙ ЦЕХ\nДата: '+today()+'\n';
  for(const group of GROUPS){const items=state.list.filter(item=>item.group===group);if(items.length)text+='\n'+group+':\n'+items.map(item=>'• '+item.name+' — '+fmt(item.qty)+' кг').join('\n')+'\n'}
  return text.trim();
 }
 async function share(){
  if(busy||!state.list.length)return;busy=true;render();
  const fileName='Чек-лист заготовочный цех '+today().replace(/\./g,'-')+'.xlsx';
  try{
   const blob=buildWorkbook(state.list),file=new File([blob],fileName,{type:blob.type});
   if(navigator.canShare&&navigator.canShare({files:[file]})){
    await navigator.share({files:[file],text:textSummary()});state.sent=true;saveState(state);toast('Список передан в меню «Поделиться».');
   }else{
    const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=fileName;document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
    state.sent=true;saveState(state);toast('Excel-файл сохранён. Текст списка можно отправить в Telegram.');
    setTimeout(()=>{location.href='https://t.me/share/url?url=%20&text='+encodeURIComponent(textSummary())},700);
   }
  }catch(error){if(error?.name!=='AbortError')toast('Не удалось подготовить отправку: '+(error?.message||String(error)))}
  finally{busy=false;render()}
 }
 $('prepAdd')?.addEventListener('click',addItem);
 $('prepName')?.addEventListener('input',()=>{const value=$('prepName').value.trim().toLocaleLowerCase('ru-RU');const match=Object.keys(state.names).find(name=>name.toLocaleLowerCase('ru-RU')===value);if(match&&GROUPS.includes(state.names[match]))setGroup(state.names[match])});
 $('prepName')?.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();$('prepQty').focus()}});
 $('prepQty')?.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();addItem()}});
 $('prepGroup')?.addEventListener('change',event=>{setGroup(event.target.value);saveState(state)});
 $('prepList')?.addEventListener('click',event=>{const button=event.target.closest('[data-prep-remove]');if(!button)return;state.list=state.list.filter(item=>item.id!==button.dataset.prepRemove);markChanged()});
 $('prepClear')?.addEventListener('click',()=>{if(!state.list.length)return;if(confirm('Очистить список заготовок на сегодня?')){state.list=[];markChanged()}});
 $('prepShare')?.addEventListener('click',share);
 document.querySelectorAll('[data-prep-step]').forEach(button=>button.addEventListener('click',()=>{$('prepQty').value=fmt(Math.max(0,number($('prepQty').value)+number(button.dataset.prepStep))) }));
 document.querySelectorAll('[data-prep-qty]').forEach(button=>button.addEventListener('click',()=>{$('prepQty').value=button.dataset.prepQty}));
 setGroup(state.group);render();
 return{
  render,
  exportState:()=>JSON.parse(JSON.stringify(state)),
  mergeBackup(source){
   if(!source||typeof source!=='object')return 0;
   const byId=new Set(state.list.map(item=>String(item.id)));let added=0,changed=false;
   if(Array.isArray(source.list))for(const item of source.list){if(!item||typeof item.name!=='string'||!(number(item.qty)>0))continue;const normalized={id:String(item.id||crypto.randomUUID()),name:item.name.trim(),qty:number(item.qty),group:GROUPS.includes(item.group)?item.group:GROUPS[0]};if(byId.has(normalized.id))continue;byId.add(normalized.id);state.list.push(normalized);added++;changed=true}
   if(source.names&&typeof source.names==='object'){const validNames=Object.fromEntries(Object.entries(source.names).filter(([name,group])=>name.trim()&&GROUPS.includes(group)));if(Object.keys(validNames).length){state.names={...state.names,...validNames};changed=true}}
   if(GROUPS.includes(source.group)&&state.group!==source.group){state.group=source.group;changed=true}
   if(changed){state.sent=false;saveState(state);setGroup(state.group);render()}
   return added;
  }
 };
}
