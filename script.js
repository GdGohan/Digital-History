/* =========================================================
   História Digital - ANT & JP — MOTOR DA NARRATIVA
   =========================================================

   CONFIGURAÇÃO EM JSON

   texto/config/historias.json
   texto/config/default.json

   O JSON controla:
   - histórias
   - capítulos
   - títulos
   - capas
   - numeração
   - arquivos TXT

   Os arquivos TXT continuam controlando:
   - narrativa
   - imagens
   - transições
   - títulos/subtítulos
   - personagens
   - áudio

   ========================================================= */

"use strict";


/* =========================================================
   CONFIGURAÇÃO
   ========================================================= */

const CONFIG = {

  /*
    Estes dois arquivos substituem:

      historias.ini
      default.ini
  */

  catalogFile:
    "historias.json",

  legacyCatalogFile:
    "texto/config/historias.json",

  defaultsFile:
    "texto/config/default.json",


  /*
    Arquivo atualmente aberto.

    Ele é alterado dinamicamente quando
    um capítulo é aberto.
  */

  textFile:
    "texto/teresa.txt",


  /*
    Posição onde começa a transição.

    0.78 = 78% da altura da tela.
  */

  transitionStart:
    0.78,


  /*
    Posição onde termina a transição.

    0 = topo da tela.
  */

  transitionEnd:
    0.0,


  /*
    Blur máximo durante a transição.
  */

  maxBlur:
    50

};


/* =========================================================
   ESTADO
   ========================================================= */

let scenes = [];

let currentSceneIndex = -1;

let backgroundStage = null;

let backgroundLayerA = null;
let backgroundLayerB = null;

let layers = [];

let activeLayerIndex = 0;

let scrollQueued = false;

let audioPlayer = null;

/*
  Estado global do áudio.

  true  = 🔊 ligado
  false = 🔇 desligado
*/
let audioEnabled = false;
  //localStorage.getItem("audioEnabled") !== "false";

let catalog = [];
const unlockedItems = new Set();
let categoriaFiltroHistoria = "";

let currentHistoria = null;

let currentCapitulo = null;

let currentParte = null;

/* Personagens vindos do historias.db (null = usar default.json) */
let dbPersonagens = null;

let visibilityObserver = null;


/* =========================================================
   ELEMENTOS DA INTERFACE
   ========================================================= */

const audioToggle =
  document.getElementById(
    "audio-toggle"
  );

const btnVoltar =
  document.getElementById(
    "btn-voltar"
  );

const menuHistorias =
  document.getElementById(
    "menu-historias"
  );

const listaHistorias =
  document.getElementById(
    "lista-historias"
  );

const menuCapitulos =
  document.getElementById(
    "menu-capitulos"
  );

const listaCapitulos =
  document.getElementById(
    "lista-capitulos"
  );

const tituloHistoriaAtual =
  document.getElementById(
    "titulo-historia-atual"
  );

const btnVoltarCapitulos =
  document.getElementById(
    "btn-voltar-capitulos"
  );

const storyContainer =
  document.getElementById(
    "story"
  );


/* =========================================================
   INICIALIZAÇÃO
   ========================================================= */

document.addEventListener(
  "DOMContentLoaded",
  async () => {

    try {

      await initMenu();

    } catch (error) {

      showError(
        error,
        listaHistorias
      );

    }

  }
);


/* =========================================================
   MENU DE HISTÓRIAS
   ========================================================= */

async function initMenu() {

  catalog =
    await loadCatalog();

  renderMenu(catalog);

}


async function pedirSenhaAcesso(item, tipo) {
  if (!item || !item.senha) return true;
  const key = tipo === "historia" ? `historia:${item.id||item.titulo}` : `${tipo}:${currentHistoria&&currentHistoria.id||""}:${currentParte&&currentParte.id||""}:${item.id||item.titulo}`;
  if (unlockedItems.has(key)) return true;
  const senha = await new Promise(resolve => {
    const overlay=document.createElement("div"); overlay.className="password-overlay";
    overlay.innerHTML=`<div class=\"password-box\"><h3>Conteúdo protegido</h3><p>Digite a senha para acessar ${escapeHtml(item.titulo||tipo)}.</p><input type=\"password\" autocomplete=\"off\" placeholder=\"Senha\"><div class=\"password-actions\"><button type=\"button\" class=\"cancel\">Cancelar</button><button type=\"button\" class=\"confirm\">Desbloquear</button></div></div>`;
    const inp=overlay.querySelector("input");
    overlay.querySelector(".cancel").onclick=()=>{overlay.remove();resolve(null);};
    overlay.querySelector(".confirm").onclick=()=>{const v=inp.value;overlay.remove();resolve(v);};
    inp.addEventListener("keydown",e=>{if(e.key==="Enter")overlay.querySelector(".confirm").click();});
    document.body.appendChild(overlay); inp.focus();
  });
  if (senha === null) return false;
  if (senha !== item.senha) { showAccessError("Senha incorreta."); return false; }
  unlockedItems.add(key); return true;
}
function escapeHtml(value){return String(value||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;");}

function showAccessError(msg){const el=document.createElement("div");el.className="access-toast";el.textContent=msg;document.body.appendChild(el);setTimeout(()=>el.remove(),2300);}
function categoriaLabel(cat){if(!cat)return "";const s=document.createElement("span");s.className="categoria-badge";s.textContent=cat;return s;}

function renderMenu(entries) {

  listaHistorias.innerHTML = "";

  if (!entries.length) {

    listaHistorias.className =
      "status";

    listaHistorias.textContent =
      "Nenhuma história encontrada.";

    return;

  }

  listaHistorias.className =
    "historias-grid";

  const cats=[...new Set(entries.map(x=>x.categoria).filter(Boolean))];
  if(cats.length){const filter=document.createElement("select");filter.className="categoria-filtro";filter.innerHTML=`<option value=\"\">Todas as categorias</option>`+cats.map(c=>`<option value=\"${escapeHtml(c)}\">${escapeHtml(c)}</option>`).join("");filter.value=categoriaFiltroHistoria;filter.onchange=()=>{categoriaFiltroHistoria=filter.value;renderMenu(entries);};listaHistorias.appendChild(filter);}
  const filtered= categoriaFiltroHistoria ? entries.filter(e=>e.categoria===categoriaFiltroHistoria) : entries;
  for (const entry of filtered) {

    const card =
      document.createElement(
        "button"
      );

    card.type =
      "button";

    card.className =
      "historia-card";


    const capa =
      normalizeAssetPath(
        entry.capa,
        "imagens/capas"
      );


    card.style.backgroundImage =
      capa
        ? `url("${escapeCssUrl(capa)}")`
        : "none";


    const titulo =
      document.createElement(
        "span"
      );

    titulo.className =
      "historia-titulo";

    titulo.textContent =
      entry.titulo;

    card.appendChild(
      titulo
    );
    if(entry.categoria) card.appendChild(categoriaLabel(entry.categoria));


    if (
      historiaTemProgresso(entry)
    ) {

      const badge =
        document.createElement(
          "span"
        );

      badge.className =
        "historia-progresso";

      badge.textContent =
        "Continuar";

      card.appendChild(
        badge
      );

    }


    card.addEventListener(
      "click",
      async () => { if(await pedirSenhaAcesso(entry,"historia")) abrirHistoria(entry); }
    );


    listaHistorias.appendChild(
      card
    );

  }

}


/* =========================================================
   TELA DE CAPÍTULOS
   ========================================================= */

function abrirHistoria(historia) {

  currentParte =
    null;
  categoriaFiltroCapitulo = "";


  /*
    História com partes:
    mostra primeiro as partes (ex.: Ant, JP, Juntos).
  */

  if (
    historia.partes.length > 0
  ) {

    currentHistoria =
      historia;

    menuHistorias.classList.add(
      "hidden"
    );

    menuCapitulos.classList.remove(
      "hidden"
    );

    renderPartes(
      historia
    );

    return;

  }


  /*
    História com somente um capítulo:
    abre diretamente.
  */

  if (
    historia.capitulos.length === 1
  ) {

    openChapter(
      historia,
      historia.capitulos[0]
    );

    return;

  }


  currentHistoria =
    historia;


  menuHistorias.classList.add(
    "hidden"
  );

  menuCapitulos.classList.remove(
    "hidden"
  );


  renderCapitulos(
    historia
  );

}


/* =========================================================
   TELA DE PARTES
   ========================================================= */

function renderPartes(historia) {

  tituloHistoriaAtual.textContent =
    historia.titulo;

  listaCapitulos.innerHTML =
    "";


  for (const parte of historia.partes) {

    const card =
      document.createElement(
        "button"
      );

    card.type =
      "button";

    card.className =
      "historia-card";


    /*
      Capa da parte; se não tiver,
      usa a capa da história.
    */

    const capa =
      normalizeAssetPath(
        parte.capa ||
        historia.capa,
        "imagens/capas"
      );

    card.style.backgroundImage =
      capa
        ? `url("${escapeCssUrl(capa)}")`
        : "none";


    const titulo =
      document.createElement(
        "span"
      );

    titulo.className =
      "historia-titulo";

    titulo.textContent =
      parte.titulo;

    card.appendChild(
      titulo
    );
    if(parte.categoria) card.appendChild(categoriaLabel(parte.categoria));


    if (
      historiaTemProgresso(parte)
    ) {

      const badge =
        document.createElement(
          "span"
        );

      badge.className =
        "historia-progresso";

      badge.textContent =
        "Continuar";

      card.appendChild(
        badge
      );

    }


    card.addEventListener(
      "click",
      async () => { if(await pedirSenhaAcesso(parte,"capitulo")) abrirParte(historia,parte); }
    );


    listaCapitulos.appendChild(
      card
    );

  }

}


function abrirParte(
  historia,
  parte
) {

  currentHistoria =
    historia;

  currentParte =
    parte;

  // Cada seção possui seu próprio filtro inicial; nunca reutiliza categoria de outra história/seção.
  categoriaFiltroCapitulo = "";
  renderCapitulos(
    historia,
    parte
  );

}


/* =========================================================
   RENDERIZAR CAPÍTULOS
   ========================================================= */

let categoriaFiltroCapitulo = "";

async function renderCapitulos(
  historia,
  parte = null
) {
  const fonte = parte || historia;

  tituloHistoriaAtual.textContent = parte
    ? `${historia.titulo} — ${parte.titulo}`
    : historia.titulo;

  listaCapitulos.className = "historias-grid";
  listaCapitulos.innerHTML = "";

  let contador = Number.isFinite(Number(fonte.inicio))
    ? Number(fonte.inicio)
    : 1;

  const capitulosPreparados = fonte.capitulos.map(capitulo => {
    let numeroExibido;

    if (
      capitulo.numero !== null &&
      capitulo.numero !== undefined &&
      capitulo.numero !== ""
    ) {
      numeroExibido = capitulo.numero;

      if (numeroExibido !== -1) {
        const comoNumero = parseFloat(capitulo.numero);
        if (!Number.isNaN(comoNumero)) {
          contador = Math.floor(comoNumero) + 1;
        }
      }
    } else {
      numeroExibido = contador;
      contador += 1;
    }

    const categoria =
      capitulo.categoria ||
      (parte && parte.categoria) ||
      historia.categoria ||
      "";

    return {
      capitulo,
      numeroExibido,
      categoria
    };
  });

  // Mesmo mecanismo de lista/filtro das histórias
  const cats = [
    ...new Set(
      capitulosPreparados
        .map(item => item.categoria)
        .filter(Boolean)
    )
  ];

  const temSemCategoria = capitulosPreparados.some(item => !item.categoria);
  const opcoesCategoria = temSemCategoria ? ["__uncategorized__", ...cats] : cats;

  // Categoria inicial: capítulos sem categoria, quando houver; caso contrário,
  // primeira categoria usada nesta seção. O filtro sempre é local à fonte atual.
  if (opcoesCategoria.length && !opcoesCategoria.includes(categoriaFiltroCapitulo)) {
    categoriaFiltroCapitulo = opcoesCategoria[0];
  }

  if (opcoesCategoria.length > 1) {
    const filter = document.createElement("select");
    filter.className = "categoria-filtro";
    filter.innerHTML = opcoesCategoria.map(c => c === "__uncategorized__"
      ? `<option value="__uncategorized__">Sem categoria</option>`
      : `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    filter.value = categoriaFiltroCapitulo;
    filter.onchange = () => {
      categoriaFiltroCapitulo = filter.value;
      renderCapitulos(historia, parte);
    };
    listaCapitulos.appendChild(filter);
  }


  // Senhas das categorias são armazenadas e consultadas no contexto da seção atual.
  const mapaSenhasCategoria = (fonte && fonte.senhasCategorias) || {};
  const senhaCategoriaAtual = categoriaFiltroCapitulo !== "__uncategorized__" ? (mapaSenhasCategoria[categoriaFiltroCapitulo] || "") : "";
  if (senhaCategoriaAtual && !await pedirSenhaAcesso({id:categoriaFiltroCapitulo,titulo:categoriaFiltroCapitulo,senha:senhaCategoriaAtual}, "categoria")) {
    listaCapitulos.appendChild(Object.assign(document.createElement("p"), {className:"status",textContent:"Categoria protegida. Acesso cancelado."}));
    return;
  }

  const filtered = opcoesCategoria.length
    ? capitulosPreparados.filter(item => categoriaFiltroCapitulo === "__uncategorized__" ? !item.categoria : item.categoria === categoriaFiltroCapitulo)
    : capitulosPreparados;

  for (const { capitulo, numeroExibido, categoria } of filtered) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "historia-card";

    const capa = normalizeAssetPath(
      capitulo.capa ||
        (parte && parte.capa) ||
        historia.capa,
      "imagens/capas"
    );

    card.style.backgroundImage = capa
      ? `url("${escapeCssUrl(capa)}")`
      : "none";

    const titulo = document.createElement("span");
    titulo.className = "historia-titulo";
    titulo.textContent =
      numeroExibido === -1
        ? capitulo.titulo
        : `${numeroExibido}. ${capitulo.titulo}`;

    card.appendChild(titulo);

    if (categoria) {
      card.appendChild(categoriaLabel(categoria));
    }

    const progresso = loadProgress(capitulo);
    if (progresso && progresso.sceneIndex > 0) {
      const badge = document.createElement("span");
      badge.className = "historia-progresso";
      badge.textContent = "Continuar";
      card.appendChild(badge);
    }

    card.addEventListener("click", async () => {
      if (await pedirSenhaAcesso(capitulo, "episodio")) {
        await openChapter(historia, capitulo);
      }
    });

    listaCapitulos.appendChild(card);
  }
}


/* =========================================================
   VOLTAR DOS CAPÍTULOS
   ========================================================= */

if (btnVoltarCapitulos) {

  btnVoltarCapitulos.addEventListener(
    "click",
    () => {

      /*
        Dentro de uma parte:
        volta para a lista de partes.
      */

      if (
        currentParte &&
        currentHistoria
      ) {

        currentParte =
          null;

        renderPartes(
          currentHistoria
        );

        return;

      }


      currentHistoria =
        null;

      currentParte =
        null;


      menuCapitulos.classList.add(
        "hidden"
      );


      menuHistorias.classList.remove(
        "hidden"
      );


      renderMenu(
        catalog
      );

    }
  );

}


/* =========================================================
   VERIFICAR PROGRESSO DA HISTÓRIA
   ========================================================= */

function historiaTemProgresso(
  historia
) {

  return historia.capitulos.some(
    capitulo => {

      const progresso =
        loadProgress(
          capitulo
        );


      return (
        progresso &&
        progresso.sceneIndex > 0
      );

    }
  );

}


/* =========================================================
   CARREGAR CATÁLOGO JSON
   ========================================================= */

async function loadCatalog() {

  try {

    let response =
      await fetch(
        CONFIG.catalogFile,
        {
          cache: "no-cache"
        }
      );

    let usandoDb = true;

    if (!response.ok) {

      usandoDb = false;

      response =
        await fetch(
          CONFIG.legacyCatalogFile,
          {
            cache: "no-cache"
          }
        );

    }


    if (!response.ok) {

      throw new Error(
        `historias.json não encontrado (${response.status}).`
      );

    }


    const text =
      await response.text();


    let data;


    try {

      data =
        JSON.parse(text);

    } catch (error) {

      throw new Error(
        "historias.json contém JSON inválido."
      );

    }


    /*
      Formato esperado:

      {
        "historias": [...]
      }
    */

    if (
      !data ||
      !Array.isArray(
        data.historias
      )
    ) {

      throw new Error(
        'historias.json precisa conter uma propriedade "historias" com uma lista.'
      );

    }


    dbPersonagens =
      usandoDb &&
      data.personagens &&
      typeof data.personagens === "object"
        ? data.personagens
        : null;

    return normalizarCatalogo(
      data.historias
    );

  } catch (error) {

    console.warn(
      "Não foi possível carregar historias.json:",
      error
    );

    throw error;

  }

}


/* =========================================================
   NORMALIZAR CATÁLOGO
   =========================================================

   Garante que os valores esperados
   sempre existam, evitando erros
   quando um campo for omitido.
   ========================================================= */

function normalizarInicio(valor) {

  return Number.isFinite(
    Number(valor)
  )
    ? Number(valor)
    : 1;

}


function normalizarCapitulo(capitulo) {

  return {
    id:
      capitulo.id || "",
    numero:
      capitulo.numero !== undefined
        ? capitulo.numero
        : null,
    titulo:
      capitulo.titulo ||
      capitulo.id ||
      "Capítulo sem título",
    capa:
      capitulo.capa || "",
    categoria: capitulo.categoria || "",
    senha: capitulo.senha || "",
    arquivo:
      capitulo.arquivo ||
      capitulo.id ||
      "",
    texto:
      typeof capitulo.texto === "string"
        ? capitulo.texto
        : ""
  };

}


function normalizarCatalogo(
  historias
) {

  return historias.map(
    historia => {

      /*
        PARTES (opcional).

        Uma história pode ter "partes", cada uma com
        seus próprios capítulos. Sem "partes", a história
        funciona exatamente como antes.
      */

      const partes =
        Array.isArray(historia.partes)
          ? historia.partes.map(
              parte => ({
                id:
                  parte.id || "",
                titulo:
                  parte.titulo ||
                  parte.id ||
                  "Parte sem título",
                capa:
                  parte.capa || "",
                categoria: parte.categoria || "",
                senha: parte.senha || "",
                senhasCategorias: parte.senhasCategorias && typeof parte.senhasCategorias === "object" ? parte.senhasCategorias : {},
                inicio:
                  normalizarInicio(
                    parte.inicio
                  ),
                capitulos:
                  Array.isArray(parte.capitulos)
                    ? parte.capitulos.map(
                        normalizarCapitulo
                      )
                    : []
              })
            )
          : [];


      /*
        Com partes, "capitulos" vira a lista de todos
        os capítulos juntos (usada para progresso, título etc).
      */

      const capitulos =
        partes.length > 0
          ? partes.flatMap(
              parte => parte.capitulos
            )
          : (
              Array.isArray(historia.capitulos)
                ? historia.capitulos.map(
                    normalizarCapitulo
                  )
                : []
            );


      return {
        id:
          historia.id || "",
        titulo:
          historia.titulo ||
          historia.id ||
          "História sem título",
        capa:
          historia.capa || "",
        categoria: historia.categoria || "",
        senha: historia.senha || "",
        senhasCategorias: historia.senhasCategorias && typeof historia.senhasCategorias === "object" ? historia.senhasCategorias : {},
        inicio:
          normalizarInicio(
            historia.inicio
          ),
        partes,
        capitulos
      };

    }
  );

}


/* =========================================================
   ABRIR CAPÍTULO
   ========================================================= */

async function openChapter(
  historia,
  capitulo
) {

  if(!await pedirSenhaAcesso(historia,"historia")) return;
  if(currentParte && !await pedirSenhaAcesso(currentParte,"capitulo")) return;
  if(!await pedirSenhaAcesso(capitulo,"episodio")) return;
  currentHistoria =
    historia;

  currentCapitulo =
    capitulo;


  CONFIG.textFile =
    `texto/${capitulo.arquivo}`;


  document.title =
    historia.capitulos.length > 1
      ? `${historia.titulo} — ${capitulo.titulo}`
      : (
          capitulo.titulo ||
          historia.titulo
        );


  storyContainer.innerHTML =
    '<div id="loading" class="status">Carregando história...</div>';


  menuHistorias.classList.add(
    "hidden"
  );

  menuCapitulos.classList.add(
    "hidden"
  );

  storyContainer.classList.remove(
    "hidden"
  );

  btnVoltar.classList.remove(
    "hidden"
  );

  audioToggle.classList.remove(
    "hidden"
  );


  try {

    await loadStory();

    await resumeProgress(
      capitulo
    );

  } catch (error) {

    showError(
      error
    );

  }

}


/* =========================================================
   FECHAR CAPÍTULO
   ========================================================= */

function closeStory() {

  stopAudio();

  saveProgress();


  storyContainer.classList.add(
    "hidden"
  );

  btnVoltar.classList.add(
    "hidden"
  );

  audioToggle.classList.add(
    "hidden"
  );


  currentSceneIndex =
    -1;

  scenes =
    [];


  const historia =
    currentHistoria;


  currentCapitulo =
    null;


  const temPartes =
    historia &&
    historia.partes.length > 0;

  if (
    historia &&
    (temPartes || historia.capitulos.length > 1)
  ) {

    /*
      História com partes:
      se nenhuma parte estava aberta, volta para as partes;
      senão, volta para os capítulos da parte atual.
    */

    if (temPartes && !currentParte) {

      renderPartes(historia);

    }

    else {

      renderCapitulos(
        historia,
        currentParte
      );

    }

    menuCapitulos.classList.remove(
      "hidden"
    );

  }

  else {

    currentHistoria =
      null;

    currentParte =
      null;

    menuHistorias.classList.remove(
      "hidden"
    );

    renderMenu(
      catalog
    );

  }

}


if (btnVoltar) {

  btnVoltar.addEventListener(
    "click",
    closeStory
  );

}


window.addEventListener(
  "beforeunload",
  saveProgress
);


/* =========================================================
   PROGRESSO
   ========================================================= */

function progressKey(
  entry
) {

  return `progresso:${entry.arquivo}`;

}


function saveProgress() {

  if (!currentCapitulo) {

    return;

  }


  if (
    currentSceneIndex < 0
  ) {

    return;

  }


  try {

    localStorage.setItem(

      progressKey(
        currentCapitulo
      ),

      JSON.stringify({

        sceneIndex:
          currentSceneIndex

      })

    );

  } catch (error) {

    console.warn(
      "Não foi possível salvar o progresso:",
      error
    );

  }

}


function loadProgress(
  entry
) {

  try {

    const raw =
      localStorage.getItem(
        progressKey(entry)
      );


    return raw
      ? JSON.parse(raw)
      : null;

  } catch (error) {

    return null;

  }

}


/* =========================================================
   RETOMAR PROGRESSO
   ========================================================= */

async function resumeProgress(
  entry
) {

  const progress =
    loadProgress(
      entry
    );


  if (
    !progress ||
    typeof progress.sceneIndex !== "number"
  ) {

    return;

  }


  const index =
    clamp(
      progress.sceneIndex,
      0,
      scenes.length - 1
    );


  if (
    index <= 0
  ) {

    return;

  }


  const target =
    scenes[index];


  if (!target) {

    return;

  }


  const previousBehavior =
    document.documentElement.style.scrollBehavior;


  document.documentElement.style.scrollBehavior =
    "auto";


  target.element.scrollIntoView({
    block: "start"
  });


  requestAnimationFrame(
    () => {

      document.documentElement.style.scrollBehavior =
        previousBehavior;

    }
  );


  await finishTransition(
    index
  );

}


/* =========================================================
   CARREGAR HISTÓRIA TXT
   ========================================================= */

async function loadStory() {

  let text;

  /*
    historias.db: o texto do capítulo já vem embutido.
    Formato antigo: busca texto/<arquivo>.txt.
  */

  if (
    currentCapitulo &&
    currentCapitulo.texto
  ) {

    text =
      currentCapitulo.texto;

  }

  else {

    const response =
      await fetch(
        CONFIG.textFile,
        {
          cache: "no-cache"
        }
      );

    if (!response.ok) {
      throw new Error(
        `Não foi possível carregar ${CONFIG.textFile} (${response.status}).`
      );
    }

    text =
      await response.text();

  }


  const defaults =
    await loadDefaults();


  const parsed =
    parseStory(
      text,
      defaults
    );


  if (!parsed.length) {

    throw new Error(
      `${CONFIG.textFile} não contém cenas válidas.`
    );

  }


  renderStory(
    parsed
  );


  createBackgroundStage();

  setupVisibilityObserver();


  currentSceneIndex =
    0;


  await setLayerImage(
    backgroundLayerA,
    scenes[0].image
  );


  backgroundLayerA.style.opacity =
    "1";

  backgroundLayerB.style.opacity =
    "0";


  requestAnimationFrame(
    () => {

      updateBackground(
        true
      );

    }
  );

}


/* =========================================================
   CARREGAR DEFAULT.JSON
   ========================================================= */

async function loadDefaults() {

  if (dbPersonagens) {

    return {
      personagens:
        dbPersonagens
    };

  }

  try {

    const response =
      await fetch(
        CONFIG.defaultsFile,
        {
          cache: "no-cache"
        }
      );


    if (!response.ok) {

      console.warn(
        `default.json não encontrado (${response.status}).`
      );

      return {
        personagens: {}
      };

    }


    const text =
      await response.text();


    let data;


    try {

      data =
        JSON.parse(text);

    } catch (error) {

      throw new Error(
        "default.json contém JSON inválido."
      );

    }


    return {

      personagens:
        data.personagens &&
        typeof data.personagens === "object"
          ? data.personagens
          : {}

    };

  } catch (error) {

    console.warn(
      "Não foi possível carregar default.json:",
      error
    );


    return {
      personagens: {}
    };

  }

}


/* =========================================================
   INTERPRETAR O TXT
   ========================================================= */

function parseStory(
  rawText,
  defaults
) {

  defaults =
    defaults || {};

  const personagens =
    defaults.personagens || {};


  let currentAudio =
    "";

  let currentImage =
    "";

  let currentTitle =
    "";

  let currentSubtitle =
    "";

  let currentTransition =
    "blur";

  let currentCharacter =
    "";


  rawText =
    rawText.replace(
      /^\uFEFF/,
      ""
    );


  const lines =
    rawText.split(
      /\r?\n/
    );


  const blocks =
    [];

  let paragraphLines =
    [];


  /* -------------------------------------------------------
     FINALIZAR PARÁGRAFO
     ------------------------------------------------------- */

  function flushParagraph() {

    const paragraph =
      paragraphLines
        .join(" ")
        .replace(
          /\s+/g,
          " "
        )
        .trim();


    if (!paragraph) {

      paragraphLines =
        [];

      return;

    }


    blocks.push({

      text:
        paragraph,

      image:
        currentImage,

      title:
        currentTitle,

      subtitle:
        currentSubtitle,

      transition:
        currentTransition,

      audio:
        currentAudio,

      character:
        currentCharacter

    });


    /*
      Título e subtítulo pertencem
      somente ao próximo bloco.
    */

    currentTitle =
      "";

    currentSubtitle =
      "";

    paragraphLines =
      [];

  }


  /* -------------------------------------------------------
     PROCESSAR LINHAS
     ------------------------------------------------------- */

  for (
    const line
    of lines
  ) {

    const trimmed =
      line.trim();


    /*
      Linha vazia =
      novo parágrafo.
    */

    if (!trimmed) {

      flushParagraph();

      continue;

    }


    /* -----------------------------------------------------
       IMAGEM
       ----------------------------------------------------- */

    const imageMatch =
      trimmed.match(
        /^\[imagem=(.*?)\]$/i
      );


    if (imageMatch) {

      flushParagraph();

      currentImage =
        imageMatch[1].trim();

      continue;

    }


    /* -----------------------------------------------------
       TÍTULO
       ----------------------------------------------------- */

    const titleMatch =
      trimmed.match(
        /^\[titulo=(.*?)\]$/i
      );


    if (titleMatch) {

      flushParagraph();

      currentTitle =
        titleMatch[1].trim();

      continue;

    }


    /* -----------------------------------------------------
       SUBTÍTULO
       ----------------------------------------------------- */

    const subtitleMatch =
      trimmed.match(
        /^\[subtitulo=(.*?)\]$/i
      );


    if (subtitleMatch) {

      flushParagraph();

      currentSubtitle =
        subtitleMatch[1].trim();

      continue;

    }


    /* -----------------------------------------------------
       TRANSIÇÃO
       ----------------------------------------------------- */

    const transitionMatch =
      trimmed.match(
        /^\[transicao=(.*?)\]$/i
      );


    if (transitionMatch) {

      flushParagraph();

      currentTransition =
        transitionMatch[1]
          .trim()
          .toLowerCase();

      continue;

    }


    /* -----------------------------------------------------
       ÁUDIO
       ----------------------------------------------------- */

    const audioMatch =
      trimmed.match(
        /^\[audio=(.*?)\]$/i
      );


    if (audioMatch) {

      flushParagraph();


      const audioValue =
        audioMatch[1].trim();


      if (
        audioValue.toLowerCase() ===
        "stop"
      ) {

        currentAudio =
          "";

      }

      else {

        currentAudio =
          audioValue;

      }


      continue;

    }


    /* -----------------------------------------------------
       PERSONAGEM
       ----------------------------------------------------- */

    const characterMatch =
      trimmed.match(
        /^\[personagem=(.*?)\]$/i
      );


    if (characterMatch) {

      flushParagraph();


      currentCharacter =
        characterMatch[1].trim();


      const characterDefaults =
        personagens[
          currentCharacter
        ];


      if (
        characterDefaults
      ) {

        if (
          characterDefaults.imagem !==
          undefined
        ) {

          currentImage =
            characterDefaults.imagem;

        }


        if (
          characterDefaults.transicao !==
          undefined
        ) {

          currentTransition =
            characterDefaults.transicao
              .toLowerCase();

        }


        if (
          characterDefaults.audio !==
          undefined
        ) {

          currentAudio =
            characterDefaults.audio
              .toLowerCase() === "stop"
                ? ""
                : characterDefaults.audio;

        }

      }


      continue;

    }


    /* -----------------------------------------------------
       COMENTÁRIO
       ----------------------------------------------------- */

    if (
      /^\[comentario=.*\]$/i.test(
        trimmed
      )
    ) {

      continue;

    }


    /*
      Texto normal.
    */

    paragraphLines.push(
      trimmed
    );

  }


  /*
    Último parágrafo.
  */

  flushParagraph();


  return blocks;

}


/* =========================================================
   RENDERIZAR HISTÓRIA
   ========================================================= */

function renderStory(
  parsedScenes
) {

  const story =
    document.getElementById(
      "story"
    );


  story.innerHTML =
    "";


  scenes =
    parsedScenes.map(
      (
        scene,
        index
      ) => {

        const section =
          document.createElement(
            "section"
          );


        section.className =
          "scene";


        section.dataset.index =
          index;


        const inner =
          document.createElement(
            "div"
          );


        inner.className =
          "scene-inner";


        const box =
          document.createElement(
            "article"
          );


        box.className =
          "text-box";


        /*
          TÍTULO
        */

        if (
          scene.title
        ) {

          const title =
            document.createElement(
              "h1"
            );


          title.className =
            "chapter-title";


          title.textContent =
            scene.title;


          box.appendChild(
            title
          );

        }


        /*
          SUBTÍTULO
        */

        if (
          scene.subtitle
        ) {

          const subtitle =
            document.createElement(
              "div"
            );


          subtitle.className =
            "chapter-subtitle";


          subtitle.textContent =
            scene.subtitle;


          box.appendChild(
            subtitle
          );

        }


        /*
          TEXTO
        */

        const paragraph =
          document.createElement(
            "p"
          );


        paragraph.textContent =
          scene.text;


        box.appendChild(
          paragraph
        );


        inner.appendChild(
          box
        );


        section.appendChild(
          inner
        );


        story.appendChild(
          section
        );


        return {

          ...scene,

          element:
            section,

          image:
            normalizeImagePath(
              scene.image
            ),

          transition:
            scene.transition ||
            "blur"

        };

      }
    );

}


/* =========================================================
   NORMALIZAR IMAGEM
   ========================================================= */

function normalizeImagePath(
  image
) {

  return normalizeAssetPath(
    image,
    "imagens"
  );

}


function normalizeAssetPath(
  path,
  folder
) {

  if (!path) {

    return "";

  }


  if (

    path.startsWith(
      "http://"
    ) ||

    path.startsWith(
      "https://"
    ) ||

    path.startsWith(
      "/"
    ) ||

    path.startsWith(
      "data:"
    )

  ) {

    return path;

  }


  if (
    path.startsWith(
      `${folder}/`
    )
  ) {

    return path;

  }


  return `${folder}/${path}`;

}


/* =========================================================
   BACKGROUND
   ========================================================= */

function createBackgroundStage() {

  if (
    backgroundStage
  ) {

    layers[0].style.backgroundImage =
      "none";

    layers[1].style.backgroundImage =
      "none";

    layers[0].style.filter =
      "blur(0px)";

    layers[1].style.filter =
      "blur(0px)";

    layers[0].style.opacity =
      "1";

    layers[1].style.opacity =
      "0";

    activeLayerIndex =
      0;

    return;

  }


  backgroundStage =
    document.createElement(
      "div"
    );


  backgroundStage.id =
    "background-stage";


  backgroundLayerA =
    document.createElement(
      "div"
    );


  backgroundLayerA.className =
    "background-layer";


  backgroundLayerA.dataset.image =
    "";


  backgroundLayerB =
    document.createElement(
      "div"
    );


  backgroundLayerB.className =
    "background-layer";


  backgroundLayerB.dataset.image =
    "";


  backgroundStage.appendChild(
    backgroundLayerA
  );


  backgroundStage.appendChild(
    backgroundLayerB
  );


  document.body.prepend(
    backgroundStage
  );


  layers = [

    backgroundLayerA,

    backgroundLayerB

  ];


  activeLayerIndex =
    0;


  backgroundLayerA.style.opacity =
    "1";

  backgroundLayerB.style.opacity =
    "0";

}


/* =========================================================
   OBSERVER
   ========================================================= */

function setupVisibilityObserver() {

  if (
    visibilityObserver
  ) {

    visibilityObserver.disconnect();

  }


  const observer =
    new IntersectionObserver(

      entries => {

        for (
          const entry
          of entries
        ) {

          if (
            entry.isIntersecting
          ) {

            entry.target.classList.add(
              "is-visible"
            );

          }

        }

      },

      {
        threshold: 0.15
      }

    );


  for (
    const scene
    of scenes
  ) {

    observer.observe(
      scene.element
    );

  }


  visibilityObserver =
    observer;

}


/* =========================================================
   SCROLL
   ========================================================= */

window.addEventListener(

  "scroll",

  () => {

    if (
      scrollQueued
    ) {

      return;

    }


    scrollQueued =
      true;


    requestAnimationFrame(
      () => {

        updateBackground(
          false
        );


        scrollQueued =
          false;

      }
    );

  },

  {
    passive: true
  }

);


/* =========================================================
   RESIZE
   ========================================================= */

window.addEventListener(
  "resize",
  () => {
    updateBackground(false);
  }
);


/* =========================================================
   BACKGROUND / TRANSIÇÕES
   ========================================================= */

function updateBackground() {

  if (
    !scenes.length ||
    !layers.length
  ) {

    return;

  }


  const viewportHeight =
    window.innerHeight;


  /*
    DESCENDO
  */

  const nextIndex =
    currentSceneIndex + 1;


  if (
    nextIndex <
    scenes.length
  ) {

    const nextScene =
      scenes[nextIndex];


    const nextRect =
      nextScene.element
        .getBoundingClientRect();


    const startY =
      viewportHeight *
      CONFIG.transitionStart;


    const endY =
      viewportHeight *
      CONFIG.transitionEnd;


    if (

      nextRect.top <= startY &&

      nextRect.top >= endY

    ) {

      const progress =
        clamp(

          (startY - nextRect.top) /
          (startY - endY),

          0,
          1

        );


      applyTransition(

        currentSceneIndex,

        nextIndex,

        progress

      );


      return;

    }


    if (
      nextRect.top <
      endY
    ) {

      finishTransition(
        nextIndex
      );


      return;

    }

  }


  /*
    SUBINDO
  */

  const previousIndex =
    currentSceneIndex - 1;


  if (
    previousIndex >= 0
  ) {

    const previousScene =
      scenes[previousIndex];


    const previousRect =
      previousScene.element
        .getBoundingClientRect();


    const startY =
      viewportHeight *
      CONFIG.transitionEnd;


    const endY =
      viewportHeight *
      CONFIG.transitionStart;


    if (

      previousRect.top >= startY &&

      previousRect.top <= endY

    ) {

      const progress =
        clamp(

          (previousRect.top - startY) /
          (endY - startY),

          0,
          1

        );


      applyTransition(

        currentSceneIndex,

        previousIndex,

        progress

      );


      return;

    }


    if (
      previousRect.top >
      endY
    ) {

      finishTransition(
        previousIndex
      );


      return;

    }

  }


  if (
    currentSceneIndex === 0
  ) {

    layers[
      1 - activeLayerIndex
    ].style.opacity =
      "0";

  }

}


/* =========================================================
   APLICAR TRANSIÇÃO
   ========================================================= */

async function applyTransition(
  fromIndex,
  toIndex,
  progress
) {

  const fromScene =
    scenes[fromIndex];


  const toScene =
    scenes[toIndex];


  if (
    !fromScene ||
    !toScene
  ) {

    return;

  }


  const fromLayer =
    layers[
      activeLayerIndex
    ];


  const nextLayerIndex =
    1 - activeLayerIndex;


  const toLayer =
    layers[
      nextLayerIndex
    ];


  await setLayerImage(
    toLayer,
    toScene.image
  );


  toLayer.style.opacity =
    String(progress);


  fromLayer.style.opacity =
    String(1 - progress);


  if (
    toScene.transition ===
    "blur"
  ) {

    const blur =
      CONFIG.maxBlur *
      (1 - progress);


    toLayer.style.filter =
      `blur(${blur}px)`;

  }

  else {

    toLayer.style.filter =
      "blur(0px)";

  }

}


/* =========================================================
   FINALIZAR TRANSIÇÃO
   ========================================================= */

async function finishTransition(
  targetIndex
) {

  if (

    targetIndex < 0 ||

    targetIndex >= scenes.length

  ) {

    return;

  }


  const targetScene =
    scenes[targetIndex];


  const targetLayerIndex =
    1 - activeLayerIndex;


  const targetLayer =
    layers[
      targetLayerIndex
    ];


  await setLayerImage(
    targetLayer,
    targetScene.image
  );


  targetLayer.style.opacity =
    "1";


  targetLayer.style.filter =
    "blur(0px)";


  const oldLayer =
    layers[
      activeLayerIndex
    ];


  oldLayer.style.opacity =
    "0";


  oldLayer.style.filter =
    "blur(0px)";


  activeLayerIndex =
    targetLayerIndex;


  currentSceneIndex =
    targetIndex;


  saveProgress();


  if (
      audioEnabled &&
      targetScene.audio
    ) {
    
      playAudio(
        targetScene.audio
      );
    
    }
    
    else if (
      !audioEnabled ||
      !targetScene.audio
    ) {
    
      stopAudio();
    
    }
    
}


/* =========================================================
   IMAGEM
   ========================================================= */

function setLayerImage(
  layer,
  image
) {

  return new Promise(
    resolve => {

      if (!image) {

        layer.style.backgroundImage =
          "none";

        resolve();

        return;

      }


      const img =
        new Image();


      img.onload =
        () => {

          layer.style.backgroundImage =
            `url("${escapeCssUrl(image)}")`;

          resolve();

        };


      img.onerror =
        () => {

          console.warn(
            `Imagem não encontrada: ${image}`
          );


          layer.style.backgroundImage =
            "none";


          resolve();

        };


      img.src =
        image;

    }
  );

}


/* =========================================================
   UTILITÁRIOS
   ========================================================= */

function escapeCssUrl(
  value
) {

  return value.replace(
    /"/g,
    '\\"'
  );

}


function clamp(
  value,
  min,
  max
) {

  return Math.min(
    Math.max(
      value,
      min
    ),
    max
  );

}


/* =========================================================
   ERRO
   ========================================================= */

function showError(
  error,
  container
) {

  console.error(
    error
  );


  const target =
    container ||
    storyContainer;


  target.innerHTML =
    "";


  const message =
    document.createElement(
      "div"
    );


  message.className =
    "status error";


  message.innerHTML = `

    <div>

      <h1>
        Não foi possível carregar a história.
      </h1>

      <p>
        Verifique se
        <strong>
          ${escapeHtml(CONFIG.textFile)}
        </strong>
        existe.
      </p>

      <p>
        O site precisa ser aberto
        por um servidor HTTP.
      </p>

      <p>
        Detalhe:
        ${escapeHtml(error.message)}
      </p>

    </div>

  `;


  target.appendChild(
    message
  );

}


/* =========================================================
   ESCAPAR HTML
   ========================================================= */

function escapeHtml(
  text
) {

  return String(text)

    .replaceAll(
      "&",
      "&amp;"
    )

    .replaceAll(
      "<",
      "&lt;"
    )

    .replaceAll(
      ">",
      "&gt;"
    )

    .replaceAll(
      '"',
      "&quot;"
    )

    .replaceAll(
      "'",
      "&#039;"
    );

}


/* =========================================================
   ÁUDIO
   ========================================================= */

function playAudio(
  src
) {

  if (!src) {

    return;

  }


  if (audioPlayer) {

    audioPlayer.pause();

    audioPlayer.currentTime =
      0;

    audioPlayer =
      null;

  }


  const player =
    new Audio(
      `audio/${src}`
    );


  player.loop =
    true;


  audioPlayer =
    player;


  player.play()

    .then(
      () => {

      }
    )

    .catch(
      error => {

        console.warn(
          "Não foi possível iniciar o áudio:",
          error
        );

      }
    );

}


/* =========================================================
   PARAR ÁUDIO
   ========================================================= */

function stopAudio() {

  if (!audioPlayer) {

    return;

  }


  audioPlayer.pause();

  audioPlayer.currentTime =
    0;

  audioPlayer =
    null;

}


/* =========================================================
   BOTÃO DE ÁUDIO
   ========================================================= */

if (audioToggle) {

  audioToggle.addEventListener(
    "click",
    () => {

      audioEnabled =
        !audioEnabled;

      localStorage.setItem(
        "audioEnabled",
        String(audioEnabled)
      );

      updateAudioButton();


      /*
        🔇 DESLIGADO
      */

      if (!audioEnabled) {

        stopAudio();

        return;

      }


      /*
        🔊 LIGADO

        O clique do usuário serve como
        interação que pode liberar
        a reprodução de áudio.
      */


      const scene =
        scenes[
          currentSceneIndex
        ];


      if (
        scene &&
        scene.audio &&
        audioEnabled
      ) {

        playAudio(
          scene.audio
        );

      }

    }
  );

}

function updateAudioButton() {

  if (!audioToggle) {
    return;
  }

  audioToggle.textContent =
    audioEnabled
      ? "🔊"
      : "🔇";

  audioToggle.setAttribute(
    "aria-label",
    audioEnabled
      ? "Desativar áudio"
      : "Ativar áudio"
  );

  audioToggle.setAttribute(
    "title",
    audioEnabled
      ? "Desativar áudio"
      : "Ativar áudio"
  );

}