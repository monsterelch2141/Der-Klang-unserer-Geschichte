(() => {
  'use strict';
  const root = document.querySelector('#songs');
  const tracks = Array.isArray(window.SONGS) ? window.SONGS.filter(t => t && t.title) : [];
  let active = null;
  const make = (tag, cls, txt) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (txt !== undefined) node.textContent = txt;
    return node;
  };
  const time = seconds => Number.isFinite(seconds) && seconds >= 0
    ? Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0') : '0:00';
  const placeholder = () => {
    const box = make('span','cover-symbol');
    box.setAttribute('aria-hidden','true');
    box.append(make('span','cover-stars','✧ ✦ ✧'),document.createTextNode('♫'),make('span','cover-stars','✧ ❦ ✧'));
    return box;
  };
  function renderLyrics(track, audio) {
    const details = make('details','lyrics');
    const summary = make('summary','lyrics-toggle');
    const symbol = make('span','lyrics-icon','▤');
    symbol.setAttribute('aria-hidden','true');
    summary.append(symbol, make('span','','Liedtext'));
    details.append(summary);
    const panel = make('div','lyrics-panel');
    details.append(panel);
    const sections = Array.isArray(track.lyrics) ? track.lyrics : [];
    const timed = [];
    let last = null;
    const validSections = sections.filter(s=>s && Array.isArray(s.lines) && s.lines.length);
    if (!validSections.length) {
      panel.append(make('p','lyrics-empty','Der Liedtext wird noch ergänzt.'));
      return details;
    }
    const reader = make('div','lyrics-reader');
    reader.lang='en';
    reader.setAttribute('aria-label','Liedtext zu '+track.title);
    for(const section of validSections) {
      const group = make('section','lyric-section');
      if(section.label) {const title=make('h4','lyric-section-name',section.label);title.lang='de';group.append(title);}
      for(const row of section.lines) {
        const line = typeof row === 'string' ? {text:row} : row;
        if(!line || typeof line.text !== 'string') continue;
        if(!line.text.trim()) {
          const gap=make('div','lyric-space');gap.setAttribute('aria-hidden','true');group.append(gap);continue;
        }
        const p = make('p','lyric-line',line.text);
        group.append(p);
        if(Number.isFinite(line.start) && line.start>=0) timed.push({node:p,start:line.start,end:Number.isFinite(line.end)?line.end:null});
      }
      reader.append(group);
    }
    if(audio && timed.length) {
      timed.sort((a,b)=>a.start-b.start);
      const follow = make('label','lyrics-follow');
      const check = make('input');check.type='checkbox';check.checked=true;
      follow.append(check,make('span','','Beim Hören mitlesen'));
      panel.append(follow);
      reader.classList.add('has-timing');
      function followLine(node){
        // Scroll only inside the lyrics panel, never the outer page.
        const panelRect=reader.getBoundingClientRect(), lineRect=node.getBoundingClientRect();
        reader.scrollTo({top:reader.scrollTop+lineRect.top-panelRect.top-(reader.clientHeight-lineRect.height)/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
      }
      function highlight(){
        const t=audio.currentTime;
        let current=null;
        for(let i=0;i<timed.length;i++){
          const item=timed[i],end=item.end??timed[i+1]?.start??Infinity;
          if(t>=item.start && t<end)current=item;
          if(item.start>t)break;
        }
        if(current===last)return;
        if(last){last.node.classList.remove('current');last.node.removeAttribute('aria-current');}
        if(current){current.node.classList.add('current');current.node.setAttribute('aria-current','true');if(details.open&&check.checked)followLine(current.node);}
        last=current;
      }
      for(const event of ['timeupdate','seeked','loadedmetadata','play','ended'])audio.addEventListener(event,highlight);
      details.addEventListener('toggle',()=>{if(details.open){highlight();if(last&&check.checked)followLine(last.node);}});
      check.addEventListener('change',()=>{if(check.checked&&last&&details.open)followLine(last.node);});
    }
    panel.append(reader);
    return details;
  }
  function render(track) {
    const available = !!track.audio;
    const card = make('article','song');
    const heading = make('div','song-heading');
    const cover = make('div','cover');
    if (track.cover) {
      const image = make('img');
      image.src = track.cover;
      image.alt = 'Cover: ' + track.title;
      image.addEventListener('error',()=>cover.replaceChildren(placeholder()),{once:true});
      cover.append(image);
    } else cover.append(placeholder());
    const info = make('div','track-info');
    info.append(make('h3','',track.title),make('p','',[track.artist,track.album].filter(Boolean).join(' · ')));
    heading.append(cover,info);
    const controls = make('div','song-controls');
    const play = make('button','play','▶');
    play.type = 'button'; play.disabled = !available;
    play.setAttribute('aria-label',track.title+' abspielen');
    const progress = make('div','progress');
    const seek = make('input','seek');
    seek.type='range'; seek.min='0'; seek.max='1000'; seek.step='1'; seek.value='0'; seek.disabled=true;
    seek.setAttribute('aria-label','Wiedergabeposition für '+track.title);
    const times = make('div','times');
    const elapsed = make('span','','0:00'), length = make('span','','–:––');
    times.append(elapsed,length); progress.append(seek,times); controls.append(play,progress);
    const download = make(available?'a':'span','download','↓ MP3 herunterladen');
    if (available) { download.href = track.audio; download.download = track.filename || track.title+'.mp3'; }
    else download.setAttribute('aria-disabled','true');
    const status = make('p','song-status',available?'':'Die Aufnahme folgt.');
    status.setAttribute('role','status');
    card.append(heading,controls,download,status);
    if (available) {
      const audio = make('audio');
      audio.src=track.audio; audio.preload='metadata'; card.append(renderLyrics(track,audio),audio);
      const sync = () => {
        elapsed.textContent=time(audio.currentTime);
        length.textContent=Number.isFinite(audio.duration)?time(audio.duration):'–:––';
        seek.disabled=!(Number.isFinite(audio.duration)&&audio.duration>0);
        seek.value=seek.disabled?'0':String(Math.round(audio.currentTime/audio.duration*1000));
      };
      const setPlaying = playing => {
        play.textContent=playing?'Ⅱ':'▶';
        play.setAttribute('aria-label',track.title+(playing?' pausieren':' abspielen'));
      };
      play.addEventListener('click',async()=>{
        if (!audio.paused) {audio.pause();return;}
        if (active && active!==audio) active.pause();
        active=audio;status.textContent='';
        try { await audio.play(); }
        catch (_) {status.textContent='Das Lied konnte nicht abgespielt werden.';setPlaying(false);}
      });
      seek.addEventListener('input',()=>{
        if(Number.isFinite(audio.duration))audio.currentTime=Number(seek.value)/1000*audio.duration;
        sync();
      });
      audio.addEventListener('play',()=>{
        if(active && active!==audio)active.pause();
        active=audio;setPlaying(true);
        if ('mediaSession' in navigator && 'MediaMetadata' in window) {
          try{navigator.mediaSession.metadata=new MediaMetadata({title:track.title,artist:track.artist||'',album:track.album||'Der Klang unserer Geschichte',artwork:track.cover?[{src:new URL(track.cover,location.href).href}]:[]});}catch(_){}
        }
      });
      audio.addEventListener('pause',()=>setPlaying(false));
      audio.addEventListener('ended',()=>{setPlaying(false);sync();});
      audio.addEventListener('error',()=>{setPlaying(false);status.textContent='Die Audiodatei ist derzeit nicht verfügbar.';});
      for (const event of ['loadedmetadata','durationchange','timeupdate','seeked']) audio.addEventListener(event,sync);
    } else card.append(renderLyrics(track,null));
    return card;
  }
  if(tracks.length) for(const track of tracks) root.append(render(track));
  else root.append(render({title:'Ein Lied für dich',artist:'Demnächst'}));
})();
