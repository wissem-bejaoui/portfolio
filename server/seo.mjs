/* Generated French default metadata, restricted to the nine existing public HTML pages. */
export const SEO_PAGES=['index','experience','projects','skills','education','contact','cv','cnc','n8n'];
const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
export function metadata(files,page){
 if(!SEO_PAGES.includes(page))throw Error('Unknown SEO page');
 const data=files['data/portfolio.json'],fr=files['locales/fr.json'],custom=data.settings?.seo?.[page];
 const project=['cnc','n8n'].includes(page)?data.projects.find(p=>p.id===page):null;
 const text=(value,fallback)=>typeof value==='string'&&value.trim()?value.trim():fallback;
 return {title:text(custom?.title?.fr,text(fr[page+'.title'],data.profile.firstName.fr+' '+data.profile.lastName.fr)),
 description:text(custom?.description?.fr,text(project?.description?.fr,text(fr[page+'.description'],data.profile.summary.fr)))};
}
export function changedSeo(before,after){return SEO_PAGES.filter(page=>JSON.stringify(metadata(before,page))!==JSON.stringify(metadata(after,page)));}
export function rewriteMetadata(html,meta){
 const match=/<head\b[^>]*>[\s\S]*?<\/head>/i.exec(html);if(!match)throw Error('HTML head missing');
 let head=match[0];
 const title=/<title\b[^>]*>[\s\S]*?<\/title>/gi,description=/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/gi;
 if([...head.matchAll(title)].length!==1||[...head.matchAll(description)].length!==1)throw Error('Unexpected metadata template');
 head=head.replace(title,()=>'<title>'+esc(meta.title)+'</title>').replace(description,()=>'<meta name="description" content="'+esc(meta.description)+'">');
 return html.slice(0,match.index)+head+html.slice(match.index+match[0].length);
}
