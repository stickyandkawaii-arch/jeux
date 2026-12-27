import React, { useState } from 'react';
const games = [
 ['beffroi','Le mécanisme du beffroi','Synchronise les aiguilles des roues couplées.'],
 ['gare','Le chef de gare','Règle les voies et évite les collisions.'],
 ['reserve','La réserve de la papeterie','Range les cartons sans bloquer le passage.']
];
export function AteliersValbrume(){
 const [active,setActive]=useState<number|null>(null);
 return <section aria-label="Les ateliers de Valbrume" style={{margin:'1rem 0'}}>
 <h2>Les ateliers de Valbrume</h2>
 {active===null ? <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,230px),1fr))',gap:12}}>
 {games.map(([id,title,summary],i)=><button type="button" key={id} onClick={()=>setActive(i)} style={{background:'#fbf6ea',border:'1px solid #d5c7ac',borderRadius:16,color:'#234942',padding:20,textAlign:'left'}}>
 <strong>{title}</strong><p>{summary}</p><small>4 niveaux · Jouer →</small></button>)}</div> :
 <><button type="button" onClick={()=>setActive(null)}>← Retour aux ateliers</button>
 <iframe title={games[active][1]} src={'/ateliers/'+games[active][0]+'.html'} style={{display:'block',border:0,width:'100%',height:'85dvh',borderRadius:14}} /></>}
 </section>
}
