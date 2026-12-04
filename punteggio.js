// Punteggio «Quanto conviene contattarlo», da 0 a 100, per il motore surgelati di Di Tacchio.
// Regole dichiarate, senza dati storici di vendita: e' una stima per decidere da chi partire.
// NON e' tarato su clienti veri: i valori per tipo di attivita' sono scelte nostre da verificare con chi vende.
// Ogni indicatore vale da 0 a 100, oppure null se non lo sappiamo: quelli che non sappiamo
// non abbassano il punteggio, i pesi si ridistribuiscono sugli altri.
(function(){
  // tipi in ordine di priorita'; bisogno = quanto quel tipo di attivita' usa di solito surgelati (stima nostra);
  // reparti = i reparti di Di Tacchio che gli si propongono
  const TIPI = {
    fast:        {label:'Hamburgerie, paninoteche e street food', rango:1, bisogno:90, reparti:'Burger, Stuzzicheria'},
    pasticceria: {label:'Pasticcerie e panifici', rango:2, bisogno:85, reparti:'Pasticceria, Brioche'},
    bar:         {label:'Bar e caffetterie', rango:3, bisogno:85, reparti:'Brioche, Pasticceria, Stuzzicheria'},
    gelateria:   {label:'Gelaterie', rango:4, bisogno:80, reparti:'Gelateria'},
    pizzeria:    {label:'Pizzerie', rango:5, bisogno:75, reparti:'Stuzzicheria, Ortofrutta'},
    ristorante:  {label:'Ristoranti e sale ricevimenti', rango:6, bisogno:65, reparti:'Stuzzicheria, Ittici, Ortofrutta'},
    pesce:       {label:'Ristoranti di pesce e pescherie', rango:7, bisogno:70, reparti:'Ittici'},
    mensa:       {label:'Mense e catering', rango:8, bisogno:80, reparti:'Ortofrutta, Ittici, Burger'},
    lido:        {label:'Stabilimenti balneari', rango:9, bisogno:80, reparti:'Gelateria, Stuzzicheria, Burger', stagione:true},
    hotel:       {label:'Hotel e B&B', rango:10, bisogno:55, reparti:'Brioche, Pasticceria', stagione:true},
    alimentari:  {label:'Alimentari e supermercati (retail)', rango:11, bisogno:70, reparti:'Retail'}
  };
  const NOMI = {A:'Quanto può comprare', B:'Quanto usa surgelati nel suo settore', E:'Come contattarlo'};
  const PESI = {A:.35, B:.45, E:.20};

  function scala(n, soglie){ for(const [s,v] of soglie) if(n>=s) return v; return soglie[soglie.length-1][1]; }

  // l: {type, nome, cat, canale (0 WhatsApp, 1 email, 2 telefono), li (cosa dice il sito), sedi}
  // quello che arriva dal sito letto resta salvato nel browser: se un dato vecchio o rovinato non ha la forma giusta, lo sistemo
  function pulisci(li){
    if(!li || typeof li!=='object') return null;
    const o={...li};
    o.concorrenti = Array.isArray(li.concorrenti) ? li.concorrenti.filter(x=>typeof x==='string').slice(0,10) : [];
    for(const k of ['coperti','camere','sedi']){ const n=+li[k]; o[k] = Number.isFinite(n)&&n>0 ? Math.min(n,3000) : null; }
    for(const k of ['cerimonie','catering','surgelati','fresco','colazione','burger','gelato','pesce','fritti','dolci','asporto','lavoro']){ const n=+li[k]; o[k] = Number.isFinite(n)&&n>0 ? n : 0; }
    return o;
  }

  function calcola(l, ctx){
    l = {...l, li:pulisci(l.li)}; ctx = ctx || {};
    const li = (l.li && l.li.vivo) ? l.li : null;
    const ind = {}, perche = [], manca = [], crit = [];
    const t = TIPI[l.type] || {bisogno:50};

    // A · quanto puo' comprare: solo da quello che dice il suo sito
    let A = null;
    if(li){
      const v = [];
      if(li.coperti) v.push(scala(li.coperti, [[150,100],[80,80],[40,55],[0,30]]));
      if(li.camere) v.push(scala(li.camere, [[40,100],[15,80],[5,50],[0,25]]));
      if(li.cerimonie>0) v.push(90);
      if(li.catering>0) v.push(80);
      if(v.length) A = Math.max(...v);
      if(li.cerimonie>0) perche.push('Organizza cerimonie o banchetti: ordini grandi e ripetuti.');
      if(li.catering>0) perche.push('Fa catering o eventi: compra in quantità.');
      if(li.coperti) perche.push('Sul sito parla di circa '+li.coperti+' coperti.');
      if(li.camere) perche.push('Sul sito parla di circa '+li.camere+' camere: colazioni ogni mattina.');
    }
    if(A==null) manca.push('Quanto compra (coperti, camere, eventi): non lo dice nessun dato aperto.');
    ind.A = A;

    // B · quanto usa surgelati: la base del suo tipo, piu' quello che dice il sito
    let B = t.bisogno;
    if(li){
      if(li.surgelati>0){ B += 10; perche.push('Sul sito parla di surgelati: li usa già.'); }
      if(li.fresco>0){ B -= 20; crit.push('Sul sito dice di fare tutto in casa o fresco: compra meno surgelato.'); }
      const spunto = {fast:li.burger, bar:li.colazione, pasticceria:li.colazione, gelateria:li.gelato, pesce:li.pesce, pizzeria:li.fritti, ristorante:li.fritti||li.pesce, lido:li.gelato||li.fritti};
      if(spunto[l.type]>0){ B += 10; perche.push('Il suo sito parla di '+({fast:'hamburger e panini',bar:'colazione e cornetti',pasticceria:'colazione e cornetti',gelateria:'gelato',pesce:'pesce',pizzeria:'fritti e stuzzicheria',ristorante:'fritti e pesce',lido:'gelato e fritti'}[l.type]||'prodotti')+': è il suo reparto.'); }
      if(li.asporto>0 && ['fast','pizzeria','ristorante','bar'].includes(l.type)){ B += 5; perche.push('Fa asporto o consegne: più volumi in cucina.'); }
    }
    ind.B = Math.max(0, Math.min(100, B));
    if(!li) manca.push('Cosa serve davvero alla sua cucina: il sito non è stato letto, e lo dice comunque solo una chiacchierata.');

    // E · come contattarlo
    ind.E = l.canale===0?100 : l.canale===1?70 : l.canale===2?45 : 0;
    if(l.canale===2) crit.push('Solo telefono: niente WhatsApp né email.');

    let s = 0, w = 0;
    for(const k of Object.keys(PESI)) if(ind[k]!=null){ s += ind[k]*PESI[k]; w += PESI[k]; }
    let lead = w ? Math.round(s/w) : 0;

    // «gia»: dice di fare tutto in casa o fresco: si abbassa, non si esclude
    let gia = false;
    if(li && li.fresco>0){ gia = true; lead = Math.max(0, lead-15); }
    const catena = (l.sedi||1)>=2 || (li && li.sedi>=2);
    if(catena){ lead = Math.min(100, lead+5); perche.push('Ha più sedi: una trattativa, più punti di consegna.'); }
    if(t.stagione) crit.push('Lavora a stagione: il momento giusto per proporre è aprile-maggio.');
    if(li && li.lavoro>0) perche.push('Cerca personale: sta crescendo.');

    const conf = Math.round(100*w);
    const classe = lead>=70?'hi' : lead>=55?'mid' : lead>=40?'val' : 'low';
    return {lead, classe, ind, pesi:PESI, nomi:NOMI, perche, manca, crit, gia, catena, conf, stagione:!!t.stagione, reparti:t.reparti||''};
  }

  window.MD_PUNTEGGIO = {TIPI, NOMI, PESI, calcola};
})();
