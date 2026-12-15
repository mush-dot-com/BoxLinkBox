const $ = id => document.getElementById(id);
let state = {library:{groups:[],theme:'system'},tabs:[],active:null,undo:false,browsing:false};
let selected, edit, pendingConfirm, toastTimer, saved, focusSearch, activeTab;
const post = (action, rest={}) => window.ipc.postMessage(JSON.stringify({action,...rest}));
const group = () => state.library.groups.find(g=>g.id===selected);
const activePage = () => state.tabs.find(t=>t.id===state.active);
const fold = s => s.normalize('NFKC').toLocaleLowerCase('ja').trim();

function element(tag,cls,text){
    const el=document.createElement(tag);
    el.className=cls;
    el.textContent=text;
    return el;
}
function button(text,fn,cls=''){
    const b=element('button',cls,text);
    b.type='button';
    const label={'↑':'上に移動','↓':'下に移動','×':'タブを閉じる'}[text];
    if(label){b.title=label;b.setAttribute('aria-label',label);}
    b.onclick=fn;
    return b;
}
function message(text){
    $('toast').textContent=text;
    $('toast').style.display='block';
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('toast').style.display='none',4000);
}
function selectGroup(id,open){
    selected=id;
    $('search').value='';
    $('library').scrollTop=0;
    render(true);
    post(open?'open_group':'manage',{id});
}
function renderGroups(){
    const query=fold($('groupSearch').value);
    const nav=$('groups');
    const top=nav.scrollTop;
    nav.replaceChildren();
    for(const g of state.library.groups){
        if(!fold(g.name).includes(query))continue;
        const row=element('div','groupRow'+(g.id===selected?' current':''),'');
        const b=button('',()=>selectGroup(g.id,true),g.id===selected?'selected':'');
        b.title=g.name+' をまとめて開く';
        b.append(element('span','groupname',g.name),element('span','count',g.links.length));
        const list=button('一覧',()=>selectGroup(g.id,false),'listOnly');
        list.title=g.name+' のURLを管理';
        row.append(b,list);
        nav.append(row);
    }
    if(query&&!nav.children.length)nav.textContent='該当するグループがありません';
    nav.scrollTop=top;
}
window.receive=data=>{
    if(data.kind==='page'){openEditor('link',null,data);return;}
    if(data.kind==='document'){
        $('legalTitle').textContent=data.title;
        $('legalText').value=data.text;
        $('legalDocument').showModal();
        return;
    }
    if(data.kind==='message'||data.kind==='error'){
        if(data.kind==='error'&&$('editor').open){
            $('saveEdit').disabled=false;
            $('formError').textContent=data.text;
            $('formError').scrollIntoView({block:'nearest'});
        }else if($('preferences').open){
            $('backupStatus').textContent=data.text;
        }else message(data.text);
        return;
    }
    if(data.kind==='saved'){
        if($('editor').open)$('editor').close();
        saved=data;
        return;
    }
    if(data.kind!=='state')return;
    const libraryChanged=Object.hasOwn(data,'library');
    state={...state,...data};
    if(saved?.group || !group()){
        selected=saved?.group || state.library.groups[0]?.id;
        $('search').value='';
        $('groupSearch').value='';
    }
    render(libraryChanged||!!saved?.group);
    if(saved?.group){
        document.querySelector('.groupRow.current')?.scrollIntoView({block:'nearest'});
        if(saved.link)document.querySelector('.linkrow[data-id="'+saved.link+'"]')?.scrollIntoView({block:'nearest'});
        else $('library').scrollTop=0;
    }
    saved=null;
    if(focusSearch&&!state.browsing){focusSearch=false;$('search').focus();$('search').select();}
};
function syncTabArrows(){
    const tabs=$('tabs');
    $('prevTabs').disabled=tabs.scrollLeft<1;
    $('nextTabs').disabled=tabs.scrollLeft+tabs.clientWidth>=tabs.scrollWidth-1;
}
function render(libraryChanged){
    document.body.dataset.theme=state.library.theme;
    document.body.classList.toggle('browsing',state.browsing);
    $('theme').value=state.library.theme;
    $('undo').disabled=!state.undo;
    $('dataDirectory').value=state.data_directory||'';
    if(libraryChanged){renderGroups();renderLinks();}
    const g=group();
    $('heading').textContent=g?.name||'ワークスペース';
    for(const id of ['addLink','renameGroup','deleteGroup'])$(id).disabled=!g;
    for(const id of ['browse','back','forward','reload','closeAll'])$(id).disabled=!state.tabs.length;
    const tabs=$('tabs'), ids=new Set(state.tabs.map(t=>String(t.id)));
    for(const node of [...tabs.children])if(!ids.has(node.dataset.id))node.remove();
    for(const t of state.tabs){
        let wrap=tabs.querySelector('[data-id="'+t.id+'"]');
        if(!wrap){
            wrap=element('div','tab','');
            wrap.dataset.id=t.id;
            const name=button('',()=>post('select_tab',{id:t.id}),'tabname');
            name.setAttribute('role','tab');
            wrap.append(name,button('×',()=>post('close_tab',{id:t.id})));
            tabs.append(wrap);
        }
        wrap.className='tab'+(t.id===state.active?' active':'')+(t.loading?' loading':'');
        const name=wrap.firstElementChild;
        name.textContent=t.title||t.url;
        name.title=t.url;
        name.setAttribute('aria-selected',String(t.id===state.active));
    }
    const switched=activeTab!==state.active;
    activeTab=state.active;
    if(switched)tabs.querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'});
    syncTabArrows();
    $('savePage').disabled=!activePage()||!g;
    $('savePage').title=g?'表示中のページをグループに保存':'先にグループを作成してください';
    if(switched||document.activeElement!==$('address'))$('address').value=activePage()?.url||'';
}
function visibleLinks(){
    const query=fold($('search').value);
    const links=(group()?.links||[]).filter(l=>[l.title,l.url,l.note].some(v=>fold(v).includes(query)));
    if($('sort').value==='name')links.sort((a,b)=>a.title.localeCompare(b.title,'ja'));
    return links;
}
function renderLinks(){
    const g=group(),query=fold($('search').value),links=visibleLinks();
    $('openGroup').disabled=!links.length;
    $('openGroup').textContent=query?'検索結果を開く ('+links.length+')':'すべて開く';
    $('matchCount').textContent=query?links.length+' / '+(g?.links.length||0)+' 件':'';
    const list=$('links');
    list.replaceChildren();
    if(!links.length){
        const box=element('div','empty','');
        box.append(element('h3','',query?'一致するURLがありません':g?'最初のURLを登録しましょう':'グループを作成しましょう'));
        box.append(element('p','',query?'検索キーワードを変えてください。':g?'調べたいテーマのサイトをまとめると、次回からワンクリックで開けます。':'AI・昆虫・仕事など、テーマごとにURLを整理できます。'));
        if(!query)box.append(button(g?'＋ URLを追加':'＋ グループを作成',()=>openEditor(g?'link':'group'),'primary'));
        list.append(box);
        return;
    }
    for(const [index,l] of links.entries()){
        const row=element('div','linkrow','');
        row.dataset.id=l.id;
        const body=element('div','linkbody','');
        const url=element('small','',l.url);
        url.title=l.url;
        body.append(element('strong','',l.title),url);
        if(l.note)body.append(element('div','note',l.note));
        const actions=element('div','rowactions','');
        const target={group:g.id,id:l.id};
        actions.append(button('開く',()=>post('open_link',target)),button('編集',()=>openEditor('link',l)));
        for(const direction of [-1,1]){
            const move=button(direction<0?'↑':'↓',()=>post('move_link',{...target,direction}));
            const manual=!query&&$('sort').value==='manual';
            move.disabled=!manual||!links[index+direction];
            if(!manual)move.title='検索を解除し、登録順で並べ替えてください';
            actions.append(move);
        }
        actions.append(button('削除',()=>confirmAction('URLを削除しますか？',l.title+' を削除します。',()=>post('delete_link',target)),'danger subtle'));
        row.append(element('div','siteicon',[...l.title][0].toUpperCase()),body,actions);
        list.append(row);
    }
}
function openEditor(type,item=null,page=null){
    post('manage');
    edit={type,item,group:selected};
    const link=type==='link';
    $('editTitle').textContent=type==='group'?'グループを作成':type==='rename'?'グループ名を変更':item?'URLを編集':page?'表示中のページを保存':'URLを追加';
    $('editSubtitle').textContent=link?'グループに保存して、いつでもまとめて開けます。':'テーマが分かる短い名前を付けてください。';
    $('destinationLabel').hidden=!link;
    $('destination').replaceChildren(...state.library.groups.map(g=>new Option(g.name,g.id)));
    $('destination').value=String(selected);
    $('destination').disabled=!!item;
    $('nameInput').maxLength=link?200:80;
    $('nameInput').value=item?.title||item?.name||[...(page?.title||'')].slice(0,80).join('');
    $('urlInput').value=item?.url||page?.url||'';
    $('noteInput').value=item?.note||'';
    $('urlLabel').hidden=$('noteLabel').hidden=!link;
    $('urlInput').required=link;
    $('formError').textContent='';
    $('saveEdit').disabled=false;
    $('editor').showModal();
    $('nameInput').focus();
    $('nameInput').select();
}
$('editorform').onsubmit=e=>{
    e.preventDefault();
    if($('saveEdit').disabled)return;
    const name=$('nameInput').value.trim();
    if(!name){$('formError').textContent='名前を入力してください。';return;}
    $('saveEdit').disabled=true;
    $('formError').textContent='';
    if(edit.type==='link'){
        post('save_link',{group:Number($('destination').value),id:edit.item?.id||null,title:name,url:$('urlInput').value.trim(),note:$('noteInput').value});
    }else if(edit.type==='rename')post('rename_group',{id:edit.group,name});
    else post('add_group',{name});
};
function confirmAction(title,text,fn){
    post('manage');
    pendingConfirm=fn;
    $('confirmTitle').textContent=title;
    $('confirmText').textContent=text;
    $('confirm').showModal();
}
$('confirmOK').onclick=()=>{$('confirm').close();pendingConfirm?.();pendingConfirm=null;};
$('confirmCancel').onclick=()=>{$('confirm').close();pendingConfirm=null;};
$('cancelEdit').onclick=()=>$('editor').close();
$('newGroup').onclick=()=>openEditor('group');
$('addLink').onclick=()=>openEditor('link');
$('savePage').onclick=()=>post('capture_page');
$('renameGroup').onclick=()=>openEditor('rename',group());
$('deleteGroup').onclick=()=>{
    const {id,name,links}=group();
    confirmAction('グループを削除しますか？','「'+name+'」と登録されたURL '+links.length+' 件を削除します。',()=>post('delete_group',{id}));
};
$('manage').onclick=()=>post('manage');
$('browse').onclick=()=>post('browse');
$('openGroup').onclick=()=>post('open_group',{id:selected,links:visibleLinks().map(l=>l.id)});
$('undo').onclick=()=>post('undo');
$('search').oninput=renderLinks;
$('groupSearch').oninput=renderGroups;
$('sort').onchange=renderLinks;
$('tabs').onscroll=syncTabArrows;
window.addEventListener('resize',syncTabArrows);
$('prevTabs').onclick=()=>$('tabs').scrollBy(-$('tabs').clientWidth*0.8,0);
$('nextTabs').onclick=()=>$('tabs').scrollBy($('tabs').clientWidth*0.8,0);
$('tabs').onwheel=e=>{
    if(!e.deltaY||e.ctrlKey)return;
    e.preventDefault();
    $('tabs').scrollLeft+=e.deltaY;
};
for(const id of ['back','forward','reload'])$(id).onclick=()=>post(id);
$('closeAll').onclick=()=>{
    if(state.tabs.length>1)confirmAction('すべてのタブを閉じますか？',state.tabs.length+' 件のページを閉じます。入力中の内容は失われます。',()=>post('close_all'));
    else post('close_all');
};
$('addressform').onsubmit=e=>{
    e.preventDefault();
    $('address').blur();
    post('navigate',{url:$('address').value});
};
$('address').onkeydown=e=>{
    if(e.key==='Escape'){$('address').value=activePage()?.url||'';$('address').blur();}
};
$('settings').onclick=()=>{post('manage');$('backupStatus').textContent='';$('preferences').showModal();};
$('closeSettings').onclick=()=>$('preferences').close();
$('theme').onchange=()=>post('theme',{theme:$('theme').value});
$('export').onclick=()=>post('export');
$('import').onclick=()=>{
    $('preferences').close();
    confirmAction('バックアップから復元しますか？','現在のグループ・URL・テーマを置き換えます。',()=>post('import'));
};
document.addEventListener('keydown',e=>{
    if(!e.ctrlKey||e.altKey||e.isComposing||document.querySelector('dialog[open]'))return;
    const key=e.key.toLowerCase();
    if(key==='q'){e.preventDefault();post('quit');}
    if(key==='n'){e.preventDefault();openEditor(group()?'link':'group');}
    if(key==='f'){e.preventDefault();focusSearch=true;post('manage');}
    if(key==='l'){e.preventDefault();$('address').focus();$('address').select();}
    if(key==='z'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();post('undo');}
});
for(const [id,document] of [['showLicenses','licenses'],['showPrivacy','privacy'],['showTerms','terms'],['showLicense','license']]){
    $(id).onclick=()=>post('legal',{document});
}
$('closeLegal').onclick=()=>$('legalDocument').close();
post('ready');
