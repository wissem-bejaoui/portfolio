/* Canonical, multilingual portfolio records. No HTML is accepted from data. */
(() => {
  'use strict';
  const langs=['fr','en','ar'];
  const local=(value,lang)=>typeof value==='string'?value:(value?.[lang]??value?.fr??'');
  const visible=(record,where)=>record.visibility?.[where]!==false;
  const element=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  const dataUrl=new URL('../data/portfolio.json',document.currentScript.src);
  let dataPromise;
  function load(){
    if(!dataPromise)dataPromise=(window.PortfolioPreview?.active?Promise.resolve(window.PortfolioPreview.read('data/portfolio.json')):fetch(dataUrl).then(r=>{if(!r.ok)throw Error('Portfolio data unavailable');return r.json();})).then(d=>{
      if(d.schemaVersion!==1||!d.profile||!['experience','skills','education','projects','additional'].every(k=>Array.isArray(d[k])))throw Error('Invalid portfolio data');
      return d;
    }).catch(e=>{dataPromise=null;throw e;});
    return dataPromise;
  }
  function projectRecord(project,d){
    const skill=d.skills.find(s=>s.id===project.skillRef);
    return skill?{...project,title:skill.title,description:skill.description,cvDescription:skill.cvDescription}:project;
  }
  function translations(d,lang){
    const t={},p=d.profile,put=(key,value)=>{t[key]=local(value,lang);};
    put('brand.first',p.firstName);put('brand.last',p.lastName);
    t['index.h1.text.1']=t['brand.first']+' ';t['index.span.text.1']=t['brand.last'];
    for(const [key,value] of Object.entries({'index.p.text.1':p.headline,'index.p.text.2':p.role,'index.p.text.3':p.intro,'cv.location':p.location,'cv.mobility':p.mobility,'cv.profile':p.summary,'education.p.text.2':d.languages.summary}))put(key,value);
    const cnc=d.projects.find(p=>p.id==='cnc'),n8n=d.projects.find(p=>p.id==='n8n');
    if(cnc){put('cnc.h1.text.1',cnc.title);put('cnc.small.text.1',cnc.subtitle);put('cnc.p.text.1',cnc.description);put('cnc.description',cnc.description);}
    if(n8n){put('n8n.h1.text.1',n8n.title);put('n8n.p.text.1',n8n.description);put('n8n.description',n8n.description);}
    return t;
  }
  function render(d,lang,t){
    const page=document.documentElement.dataset.page;
    window.PortfolioPresentation?.apply(d,page);
    const tr=(key,fallback='')=>t[key]??fallback;
    const L=v=>local(v,lang);
    const make=(tag,cls,value)=>element(tag,cls,L(value));
    const prefer=(value,fallback)=>L(value).trim()?value:fallback;
    const item=(label,description)=>{const p=element('p','cv-item');if(L(label).trim())p.append(make('strong','',label),document.createTextNode(' — '));p.append(make('span','',description));return p;};
    const safeId=id=>String(id).replace(/[^a-zA-Z0-9_-]/g,'-');
    const order=(rows,where)=>d.settings?.[where==='cv'?'experienceCvOrder':'experienceWebsiteOrder']==='newest-first'?[...rows].reverse():rows;
    function updateContact(){
      const p=d.profile,phone=p.phone, email=p.email;
      if(!/^\+[0-9]{6,15}$/.test(phone)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return;
      document.querySelectorAll('a[href^="tel:"]').forEach(a=>{a.href='tel:'+phone;a.textContent=p.phoneDisplay||phone;});
      document.querySelectorAll('a[href^="mailto:"]').forEach(a=>{a.href='mailto:'+encodeURIComponent(email).replace('%40','@');if(page==='cv')a.textContent=email;});
      document.querySelectorAll('a[href^="https://wa.me/"]').forEach(a=>{a.href='https://wa.me/'+phone.slice(1);});
    }
    updateContact();
    if(page==='index'&&window.PortfolioPresentation){
      const V=window.PortfolioPresentation,main=document.querySelector('main');
      if(main){
        main.querySelector('#builder-home-sections')?.remove();
        const host=element('div','builder-home-sections');host.id='builder-home-sections';
        const headings={about:{fr:'À propos',en:'About',ar:'نبذة عني'},projects:{fr:'Projets sélectionnés',en:'Selected projects',ar:'مشاريع مختارة'},skills:{fr:'Compétences',en:'Skills',ar:'المهارات'},experience:{fr:'Expérience',en:'Experience',ar:'الخبرة'},contact:{fr:'Contact',en:'Contact',ar:'تواصل'}};
        const link=(target,label)=>{const a=element('a','secondary',label);a.href=target;return a;};
        for(const entry of V.home(d).filter(x=>x.visible)){
          const section=element('section','builder-home-section');section.dataset.homeSection=entry.id;section.append(make('h2','',headings[entry.id]));
          if(entry.id==='about')section.append(make('p','',d.profile.summary));
          if(entry.id==='projects'||entry.id==='skills'||entry.id==='experience'){
            const rows=d[entry.id].filter(r=>visible(r,'website')).slice(0,6),grid=element('div','builder-home-grid');
            for(const row of rows){const r=entry.id==='projects'?projectRecord(row,d):row,card=element('article','card');if(entry.id==='projects'){const cover=V.media(r).find(m=>['photo','svg'].includes(m.type))||V.media(r).find(m=>['video','youtube','vimeo'].includes(m.type));if(cover){const img=V.node(cover);if(img)card.append(img);}}card.append(make('h3','',r.title),make('p','',entry.id==='projects'?prefer(r.subtitle,r.description):r.description));if(entry.id==='projects')card.append(link(/^(cnc|n8n)\.html$/.test(r.page||'')?r.page:'projects.html?project='+encodeURIComponent(r.id),tr('projects.a.text.1','View project')));grid.append(card);}
            if(!rows.length)continue;
            section.append(grid,link(entry.id+'.html',tr('nav.'+entry.id,headings[entry.id][lang])));
          }
          if(entry.id==='contact')section.append(link('contact.html',tr('nav.contact','Contact')));
          host.append(section);
        }
        if(host.children.length)main.append(host);
      }
    }
    if(['cnc','n8n'].includes(page)){
      const project=d.projects.find(r=>r.id===page);
      if(!project||!visible(project,'website')){
        const url=new URL('projects.html',location.href);
        url.searchParams.set('lang',lang);
        if(window.PortfolioPreview?.active)url.searchParams.set('preview','1');
        location.replace(url.href);
        return false;
      }
      const canvasRecord=document.getElementById(page);if(canvasRecord)canvasRecord.dataset.canvasRecord='projects:'+project.id;
      if((project.media!==undefined||project.mediaLayout!==undefined)&&window.PortfolioPresentation){
        const article=document.getElementById(page);
        if(article&&!article.querySelector('.portfolio-media-gallery')){
          const gallery=window.PortfolioPresentation.gallery(project);
          if(page==='cnc')article.querySelector('.engraver-drawing')?.remove();
          if(gallery.children.length)article.append(gallery);
        }
      }
    }
    if(page==='experience'){
      const host=document.querySelector('#atelier');
      if(!host)return;
      host.querySelectorAll('.row').forEach(n=>n.remove());
      for(const r of order(d.experience,'website').filter(r=>visible(r,'website'))){
        const row=element('article','row');row.id=safeId(r.id);row.dataset.canvasRecord='experience:'+r.id;
        const body=element('div'),p=element('p');p.append(make('strong','',r.company),document.createTextNode(' · '+L(r.description)));
        body.append(make('h3','',r.title),p);row.append(make('small','',r.period),body);host.append(row);
      }
    }
    if(page==='skills'){
      const host=document.querySelector('.skills');if(!host)return;host.replaceChildren();
      for(const r of d.skills.filter(r=>visible(r,'website'))){const card=element('article','card');card.dataset.canvasRecord='skills:'+r.id;card.append(make('h3','',r.title),make('p','',r.description));host.append(card);}
    }
    if(page==='education'){
      const host=document.querySelector('.training');if(!host)return;
      const first=host.firstElementChild,second=host.lastElementChild;
      first.querySelectorAll(':scope > :not(h1)').forEach(n=>n.remove());
      for(const r of d.education.filter(r=>visible(r,'website'))){const heading=make('h3','',r.title),description=make('p','',r.description);heading.dataset.canvasRecord=description.dataset.canvasRecord='education:'+r.id;first.append(heading,description);}
      second.hidden=!visible(d.languages,'website');
      const summary=second.querySelector('p');if(summary)summary.textContent=L(d.languages.summary);
    }
    if(page==='projects'){
      const host=document.querySelector('.focus-switch');if(!host)return;
      const selected=host.querySelector('input:checked')?.value||host.querySelector('input:checked')?.id?.replace('pick-','');
      const rows=d.projects.filter(r=>visible(r,'website')).map(r=>projectRecord(r,d));
      const detailId=new URLSearchParams(location.search).get('project');
      const detailProject=detailId&&rows.find(r=>r.id===detailId);
      if(detailProject){
        document.documentElement.dataset.projectDetail='true';
        document.title=L(detailProject.title)+' · '+L(d.profile.firstName)+' '+L(d.profile.lastName);
        const meta=document.querySelector('meta[name="description"]');if(meta)meta.content=L(detailProject.description);
        if(host.dataset.dataReady==='detail'){
          const copy=host.querySelector('.focus-copy');
          copy.querySelector('h2').textContent=L(detailProject.title);
          copy.querySelector('p').textContent=L(detailProject.description);
          copy.querySelector('a').textContent=tr('cnc.a.text.1','All projects');
          return;
        }
        host.replaceChildren(element('legend','sr',L(detailProject.title)));
        const panel=element('article','focus-panel');panel.style.display='block';
        if(window.PortfolioPresentation){const gallery=window.PortfolioPresentation.gallery(detailProject);if(gallery.children.length)panel.append(gallery);}
        const copy=element('div','focus-copy'),back=element('a','',tr('cnc.a.text.1','All projects'));back.href='projects.html';
        copy.append(make('h2','',detailProject.title),make('p','',detailProject.description),back);panel.append(copy);host.append(panel);host.dataset.dataReady='detail';return;
      }
      // Language changes update the existing preview nodes, preserving the selected project and SVG playback.
      if(host.dataset.dataReady==='true'){
        host.querySelector('legend').textContent=tr('projects.legend.text.1','Choisir un projet');
        const empty=host.querySelector('.portfolio-empty');if(empty)empty.textContent=({fr:'Aucun projet à afficher.',en:'No projects to display.',ar:'لا توجد مشاريع للعرض.'})[lang];
        for(const r of rows){
          const id=safeId(r.id),label=host.querySelector('label[for="pick-'+id+'"]'),panel=document.getElementById('preview-'+id);
          if(!label||!panel)continue;
          label.textContent=L(r.shortName);
          panel.querySelector('h2').textContent=L(r.title);
          const paragraphs=panel.querySelectorAll('.focus-copy p');
          if(paragraphs[0])paragraphs[0].textContent=L(r.subtitle)||L(r.description);
          if(paragraphs[1])paragraphs[1].textContent=L(r.description);
          const a=panel.querySelector('.focus-copy a');
          if(a)a.textContent=tr('projects.a.text.1','Voir le projet').trim()+' '+(lang==='ar'?'←':'→');
        }
        return;
      }
      const legend=element('legend','sr',tr('projects.legend.text.1','Choisir un projet'));
      host.replaceChildren(legend);
      if(!rows.length){
        const empty=element('p','portfolio-empty',({fr:'Aucun projet à afficher.',en:'No projects to display.',ar:'لا توجد مشاريع للعرض.'})[lang]);
        host.append(empty);host.dataset.dataReady='true';return;
      }
      host.style.gridTemplateColumns='repeat('+Math.min(4,Math.max(1,rows.length))+',minmax(0,1fr))';
      const panels=[];
      for(const r of rows){
        const id=safeId(r.id),input=element('input','focus-radio');input.type='radio';input.name='project';input.id='pick-'+id;input.value=id;input.setAttribute('aria-controls','preview-'+id);
        const label=make('label','',r.shortName);label.htmlFor=input.id;
        const panel=element('div','focus-panel');panel.id='preview-'+id;panel.dataset.canvasRecord='projects:'+r.id;label.dataset.canvasRecord='projects:'+r.id;
        if(window.PortfolioPresentation&&(r.media!==undefined||r.mediaLayout!==undefined)){const gallery=window.PortfolioPresentation.gallery(r);if(gallery.children.length)panel.append(gallery);}
        else if(/^assets\/[\w./-]+\.(?:svg|webp|png|jpe?g)$/i.test(r.image||'')&&!r.image.includes('..')){const img=element('img','focus-art');img.src=r.image;img.alt='';panel.append(img);}
        const copy=element('div','focus-copy');copy.append(make('h2','',r.title),element('p','',L(r.subtitle)||L(r.description)));
        if(/^(?:cnc|n8n)\.html$/.test(r.page||'')){const a=element('a','',tr('projects.a.text.1','Voir le projet')+' '+(lang==='ar'?'←':'→'));a.href=r.page;copy.append(a);}
        else{if(L(r.subtitle)&&r.description)copy.append(make('p','',r.description));const a=element('a','',tr('projects.a.text.1','View project')+' '+(lang==='ar'?'←':'→'));a.href='projects.html?project='+encodeURIComponent(r.id);copy.append(a);}
        panel.append(copy);host.append(input,label);panels.push({input,panel});
      }
      for(const {panel} of panels)host.append(panel);
      const initial=panels.find(p=>p.input.value===selected)||panels[0];
      if(initial)initial.input.checked=true;
      function choose(){const all=['gallery','showcase'].includes(document.documentElement.dataset.layout);for(const {input,panel} of panels){panel.hidden=!all&&!input.checked;panel.style.display=all||input.checked?'block':'none';if(panel.hidden){panel.querySelectorAll('video').forEach(v=>v.pause());panel.querySelectorAll('.portfolio-embed').forEach(h=>h.resetVideo?.());}}}
      panels.forEach(({input})=>input.addEventListener('change',choose));choose();host.dataset.dataReady='true';
    }
    if(page==='cv'){
      const nodes=[...document.querySelectorAll('.cv-paper>.cv-section')];
      if(nodes.length!==5)return;
      const ids=['profile','skills','experience','education','projects'];
      nodes.forEach((node,i)=>{if(!node.dataset.cvSection)node.dataset.cvSection=ids[i];});
      const sections=ids.map(id=>nodes.find(n=>n.dataset.cvSection===id));
      if(sections.some(n=>!n))return;
      const reset=i=>{const host=sections[i];host.hidden=false;host.querySelectorAll(':scope > :not(h2)').forEach(n=>n.remove());return host;};
      const skills=reset(1);
      for(const r of d.skills.filter(r=>visible(r,'cv')))skills.append(item(r.title,prefer(r.cvDescription,r.description)));
      const exp=reset(2);
      for(const r of order(d.experience,'cv').filter(r=>visible(r,'cv'))){const job=element('article','cv-job'),heading=element('div','cv-job-heading');heading.append(make('strong','',r.title),make('span','cv-date',r.period));job.append(heading,make('p','cv-company',r.company),make('p','',prefer(r.cvDescription,r.description)));exp.append(job);}
      const edu=reset(3);
      for(const r of d.education.filter(r=>visible(r,'cv')))edu.append(make('strong','',r.title),make('p','',prefer(r.cvDescription,r.description)));
      if(visible(d.languages,'cv'))edu.append(item(tr('education.h2.text.1','Langues'),d.languages.summary));
      for(const r of d.additional.filter(r=>visible(r,'cv')))edu.append(item(r.title,r.description));
      const projects=reset(4);
      for(const r of d.projects.filter(r=>visible(r,'cv')).map(r=>projectRecord(r,d)))projects.append(item(prefer(r.cvTitle,r.title),prefer(r.cvDescription,r.description)));
      for(const host of [skills,exp,edu,projects])host.hidden=host.children.length===1;
      if(d.settings.cvOrder&&window.PortfolioPresentation){const paper=document.querySelector('.cv-paper');for(const id of window.PortfolioPresentation.cvOrder(d)){const node=sections[ids.indexOf(id)];if(node)paper.append(node);}}
    }
  }
  window.PortfolioData={load,translations,render,local,visible,languages:langs};
})();
