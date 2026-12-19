import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ZonesApp from './components/ZonesApp';
import './styles.css';

function TournamentRouter(){
  const [mode,setMode]=useState<'zones'|'elimination'>(()=>{try{return localStorage.getItem('code-coffee-burako-mode')==='elimination'?'elimination': 'zones'}catch{return 'zones'}});
  function change(next:'zones'|'elimination'){if(next===mode)return;try{localStorage.setItem('code-coffee-burako-mode',next)}catch{}setMode(next)}
  return <><nav className="z-mode" aria-label="Modalidad del torneo"><button className="secondary" aria-pressed={mode==='zones'} onClick={()=>change('zones')}>Torneo por zonas</button><button className="secondary" aria-pressed={mode==='elimination'} onClick={()=>change('elimination')}>Eliminación directa</button></nav>{mode==='zones'?<ZonesApp/>:<App/>}</>;
}
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><TournamentRouter/></React.StrictMode>);
