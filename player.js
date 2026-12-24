(() => {
  'use strict';
  const root = document.querySelector('#songs');
  const tracks = Array.isArray(window.SONGS) ? window.SONGS.filter(t => t && t.audio && t.title) : [];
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
    const status = make('p','song-status',available?'':'Hier erscheint bald dein erstes Lied.');
    status.setAttribute('role','status');
    card.append(heading,controls,download,status);
    if (available) {
      const audio = make('audio');
      audio.src=track.audio; audio.preload='metadata'; card.append(audio);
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
    }
    return card;
  }
  if(tracks.length) for(const track of tracks) root.append(render(track));
  else root.append(render({title:'Ein Lied für dich',artist:'Demnächst'}));
})();
