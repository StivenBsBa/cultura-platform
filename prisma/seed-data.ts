import { slugify } from "../lib/utils/slug";

export type SeedCategoryScope = "EVENT" | "PLACE" | "BOTH";

export type SeedCategory = {
  name: string;
  slug: string;
  description: string;
  scope: SeedCategoryScope;
};

export type SeedPlaceDemo = {
  name: string;
  slug: string;
  summary: string;
  address: string;
  lat: number;
  lng: number;
  categorySlugs: string[];
};

export type SeedEventDemo = {
  name: string;
  slug: string;
  summary: string;
  price: number;
  capacity?: number;
  placeSlug: string;
  categorySlugs: string[];
  occurrences: { startsAt: string; endsAt: string; timezone?: string }[];
};

function defineCategory(name: string, scope: SeedCategoryScope, description: string): SeedCategory {
  return {
    name,
    slug: slugify(name),
    description,
    scope,
  };
}

export const LEGACY_CATEGORY_SLUGS: Record<string, string> = {
  música: "musica",
  gastronomía: "gastronomia",
};

export const SEED_CATEGORIES: SeedCategory[] = [
  // 8 categorías base actualizadas con descripciones completas y slugs canónicos
  defineCategory(
    "Museos",
    "BOTH",
    "Museos, colecciones permanentes y exposiciones temporales dedicadas a conservar, investigar y compartir arte, ciencia, historia y memoria.",
  ),
  defineCategory(
    "Arte",
    "BOTH",
    "Artes visuales y plásticas contemporáneas y tradicionales, incluyendo pintura, escultura, grabado, instalaciones, muralismo y exposiciones.",
  ),
  defineCategory(
    "Música",
    "BOTH",
    "Conciertos, recitales, sesiones en vivo, conservatorios y espacios dedicados a la música tradicional, clásica, popular, urbana y electrónica.",
  ),
  defineCategory(
    "Teatro",
    "BOTH",
    "Obras dramáticas, artes escénicas, circo contemporáneo, títeres, lectura dramatizada, improvisación y salas dedicadas a la escena.",
  ),
  defineCategory(
    "Historia",
    "BOTH",
    "Memoria colectiva, historia local y regional, archivos históricos, recorridos patrimoniales, personajes y hechos que explican el territorio.",
  ),
  defineCategory(
    "Naturaleza",
    "BOTH",
    "Parques ecológicos, jardines botánicos, reservas naturales, avistamiento de fauna y experiencias al aire libre para descubrir la biodiversidad.",
  ),
  defineCategory(
    "Gastronomía",
    "BOTH",
    "Cocina tradicional y de autor, plazas de mercado, cafés culturales, talleres culinarios, catas, rutas gastronómicas y saberes de la mesa.",
  ),
  defineCategory(
    "Festivales",
    "EVENT",
    "Festivales, carnavales, encuentros periódicos y grandes celebraciones que reúnen múltiples expresiones artísticas, culturales o comunitarias.",
  ),

  // Categorías temáticas ampliadas (eventos y lugares)
  defineCategory(
    "Arquitectura",
    "BOTH",
    "Edificaciones icónicas, diseño urbano, arquitectura patrimonial y contemporánea, visitas comentadas y espacios de valor histórico o creativo.",
  ),
  defineCategory(
    "Patrimonio",
    "BOTH",
    "Bienes materiales e inmateriales, sitios declarados de interés cultural, oficios ancestrales, lenguas, tradiciones y prácticas de identidad.",
  ),
  defineCategory(
    "Danza",
    "BOTH",
    "Danza folclórica, contemporánea, ballet, bailes populares y urbanos; presentaciones escénicas, academias, laboratorios y encuentros.",
  ),
  defineCategory(
    "Cine",
    "BOTH",
    "Cinematecas, salas independientes, proyecciones al aire libre, documentales, cortometrajes, animación, cineforos y muestras audiovisuales.",
  ),
  defineCategory(
    "Literatura",
    "BOTH",
    "Lectura, escritura creativa, poesía, narrativa, librerías independientes, clubes de lectura, cuentería, editoriales y encuentros con autores.",
  ),
  defineCategory(
    "Fotografía",
    "BOTH",
    "Exposiciones fotográficas, archivo visual, fotorreportaje, fotografía documental y artística, laboratorios análogos, talleres y recorridos.",
  ),
  defineCategory(
    "Artesanías",
    "BOTH",
    "Oficios manuales, técnicas ancestrales y contemporáneas, cerámica, tejido, talla, joyería artesanal y diseño hecho a mano con identidad local.",
  ),
  defineCategory(
    "Diseño y moda",
    "BOTH",
    "Diseño gráfico, industrial y textil, moda de autor, ilustración, mobiliario creativo, pasarelas independientes y estudios de diseño local.",
  ),
  defineCategory(
    "Ciencia y tecnología",
    "BOTH",
    "Divulgación científica, planetarios, astronomía, robótica, cultura maker, innovación abierta, arte digital y experiencias de conocimiento.",
  ),
  defineCategory(
    "Cultura urbana",
    "BOTH",
    "Arte callejero, graffiti, muralismo, hip hop, skate, colectivos juveniles y expresiones contemporáneas que transforman el espacio público.",
  ),
  defineCategory(
    "Cultura digital y videojuegos",
    "BOTH",
    "Videojuegos independientes, arte generativo, realidad extendida, narrativas interactivas, torneos creativos y comunidades de creación digital.",
  ),
  defineCategory(
    "Deportes y bienestar",
    "BOTH",
    "Actividad física comunitaria, yoga, ciclopaseos, recreación activa, meditación, salud integral y encuentros que fomentan el bienestar.",
  ),
  defineCategory(
    "Cultura comunitaria",
    "BOTH",
    "Procesos barriales y rurales liderados por colectivos y organizaciones locales para compartir saberes, fortalecer redes y transformar territorios.",
  ),
  defineCategory(
    "Educación",
    "BOTH",
    "Formación continua, cursos, seminarios, semilleros creativos y espacios abiertos de aprendizaje en áreas artísticas, científicas y ciudadanas.",
  ),
  defineCategory(
    "Diversidad e inclusión",
    "BOTH",
    "Iniciativas culturales que celebran la diversidad étnica, sexual, generacional y funcional, promoviendo accesibilidad, respeto y equidad.",
  ),
  defineCategory(
    "Memoria y derechos",
    "BOTH",
    "Espacios y procesos de memoria histórica, derechos humanos, paz, reconciliación, verdad y reflexión crítica sobre la convivencia social.",
  ),
  defineCategory(
    "Espiritualidad",
    "BOTH",
    "Manifestaciones religiosas, tradiciones sagradas, rituales ancestrales, templos históricos, peregrinaciones y prácticas contemplativas.",
  ),
  defineCategory(
    "Mercados y ferias",
    "BOTH",
    "Ferias culturales, mercados campesinos y agroecológicos, bazares de diseño independiente y encuentros con productores y creadores locales.",
  ),
  defineCategory(
    "Aventura y aire libre",
    "BOTH",
    "Senderismo interpretativo, caminatas ecológicas, escalada, deportes de aventura y experiencias al aire libre en paisajes urbanos y rurales.",
  ),
  defineCategory(
    "Turismo cultural",
    "BOTH",
    "Rutas temáticas, circuitos patrimoniales, pueblos con encanto, experiencias de inmersión local y propuestas para conocer cada destino.",
  ),
  defineCategory(
    "Infancia y juventud",
    "BOTH",
    "Espacios lúdicos, ludotecas, laboratorios creativos, programación juvenil y experiencias diseñadas para despertar la curiosidad y el juego.",
  ),

  // Categorías exclusivas de eventos (agenda temporal)
  defineCategory(
    "Familia",
    "EVENT",
    "Programación intergeneracional pensada para niñas, niños y adultos, con espectáculos, actividades lúdicas, artísticas y educativas compartidas.",
  ),
  defineCategory(
    "Talleres y laboratorios",
    "EVENT",
    "Sesiones prácticas y participativas de creación artística, oficios, escritura, cocina, tecnología o experimentación guiadas por especialistas.",
  ),
  defineCategory(
    "Charlas y conferencias",
    "EVENT",
    "Conversatorios, paneles, cátedras abiertas, lanzamientos de libros, simposios y encuentros de diálogo sobre cultura, ciencia y sociedad.",
  ),
  defineCategory(
    "Recorridos guiados",
    "EVENT",
    "Caminatas históricas, visitas comentadas, rutas fotográficas, paseos botánicos y recorridos patrimoniales conducidos por guías locales.",
  ),
  defineCategory(
    "Comedia y stand-up",
    "EVENT",
    "Funciones de humor en vivo, stand-up comedy, improvisación cómica, cuentería humorística y noches de micrófono abierto.",
  ),

  // Categorías exclusivas de lugares (espacios y recintos permanentes)
  defineCategory(
    "Bibliotecas y archivos",
    "PLACE",
    "Bibliotecas públicas y comunitarias, hemerotecas, centros de documentación y archivos abiertos a la lectura, el estudio y la investigación.",
  ),
  defineCategory(
    "Centros culturales",
    "PLACE",
    "Casas de la cultura, parques biblioteca y complejos multidisciplinarios que albergan talleres, exposiciones, formación y vida comunitaria.",
  ),
  defineCategory(
    "Galerías y salas de exposición",
    "PLACE",
    "Galerías de arte, salas independientes, espacios alternativos y vitrinas curatoriales dedicados a la exhibición de artes visuales y fotografía.",
  ),
  defineCategory(
    "Parques y plazas",
    "PLACE",
    "Plazas históricas, parques urbanos, paseos peatonales y espacios públicos emblemáticos donde confluyen el encuentro ciudadano y la cultura.",
  ),
  defineCategory(
    "Monumentos y sitios históricos",
    "PLACE",
    "Monumentos, esculturas urbanas, inmuebles patrimoniales, ruinas y hitos conmemorativos de valor histórico y simbólico para la ciudad.",
  ),
  defineCategory(
    "Miradores y reservas",
    "PLACE",
    "Miradores panorámicos, cerros tutelares, humedales, santuarios de flora y fauna y áreas protegidas ideales para contemplar el paisaje.",
  ),
];

export const DEMO_PLACES: SeedPlaceDemo[] = [
  {
    name: "Museo de Antioquia",
    slug: "museo-de-antioquia",
    summary:
      "Museo emblemático en el centro de Medellín con colecciones de arte precolombino, moderno, contemporáneo y obras de Fernando Botero.",
    address: "Cra. 52 #52-43, Medellín",
    lat: 6.2518,
    lng: -75.5684,
    categorySlugs: [
      "museos",
      "arte",
      "historia",
      "patrimonio",
      "arquitectura",
      "galerias-y-salas-de-exposicion",
    ],
  },
  {
    name: "Jardín Botánico de Medellín",
    slug: "jardin-botanico-medellin",
    summary:
      "Espacio vivo de conservación botánica, investigación ambiental y encuentro cultural alrededor del Orquideorama y sus senderos.",
    address: "Cl. 73 #51D-14, Medellín",
    lat: 6.2707,
    lng: -75.5654,
    categorySlugs: [
      "naturaleza",
      "ciencia-y-tecnologia",
      "educacion",
      "parques-y-plazas",
      "turismo-cultural",
    ],
  },
  {
    name: "Plaza Botero",
    slug: "plaza-botero",
    summary:
      "Parque escultórico al aire libre en el centro histórico que reúne 23 esculturas monumentales y conecta el patrimonio urbano.",
    address: "Cra. 52 con Cl. 52, Medellín",
    lat: 6.2512,
    lng: -75.5687,
    categorySlugs: [
      "arte",
      "patrimonio",
      "parques-y-plazas",
      "monumentos-y-sitios-historicos",
      "turismo-cultural",
    ],
  },
  {
    name: "Parque Arví",
    slug: "parque-arvi",
    summary:
      "Reserva natural y arqueológica en Santa Elena con senderos ecológicos, mercados campesinos, avistamiento de aves y paisaje de montaña.",
    address: "Santa Elena, Medellín",
    lat: 6.2876,
    lng: -75.5037,
    categorySlugs: [
      "naturaleza",
      "aventura-y-aire-libre",
      "deportes-y-bienestar",
      "miradores-y-reservas",
      "gastronomia",
    ],
  },
  {
    name: "Teatro Pablo Tobón Uribe",
    slug: "teatro-pablo-tobon-uribe",
    summary:
      "Escenario histórico de las artes escénicas en Medellín con programación constante de teatro, música en vivo, danza y encuentros ciudadanos.",
    address: "Cra. 40 #51-24, Medellín",
    lat: 6.2471,
    lng: -75.5587,
    categorySlugs: ["teatro", "musica", "danza", "centros-culturales", "arquitectura"],
  },
  {
    name: "Museo Casa de la Memoria",
    slug: "museo-casa-de-la-memoria",
    summary:
      "Espacio dedicado a la memoria histórica, el diálogo ciudadano, los derechos humanos y la construcción de paz desde las narrativas locales.",
    address: "Cl. 51 #36-66, Parque Bicentenario, Medellín",
    lat: 6.2454,
    lng: -75.5559,
    categorySlugs: [
      "museos",
      "memoria-y-derechos",
      "historia",
      "diversidad-e-inclusion",
      "educacion",
    ],
  },
  {
    name: "Biblioteca Pública Piloto",
    slug: "biblioteca-publica-piloto",
    summary:
      "Biblioteca pública con colecciones patrimoniales, archivo fotográfico histórico, clubes de lectura y programación literaria abierta.",
    address: "Cra. 64 #50-32, Carlos E. Restrepo, Medellín",
    lat: 6.2569,
    lng: -75.5797,
    categorySlugs: [
      "literatura",
      "fotografia",
      "bibliotecas-y-archivos",
      "educacion",
      "infancia-y-juventud",
    ],
  },
  {
    name: "Parque Explora",
    slug: "parque-explora",
    summary:
      "Museo interactivo de ciencia, tecnología, acuario y experimentación creativa orientado a niñas, niños, jóvenes y familias.",
    address: "Cra. 52 #73-75, Medellín",
    lat: 6.2706,
    lng: -75.5658,
    categorySlugs: [
      "ciencia-y-tecnologia",
      "museos",
      "educacion",
      "infancia-y-juventud",
      "cultura-digital-y-videojuegos",
    ],
  },
  {
    name: "Museo de Arte Moderno de Medellín",
    slug: "museo-de-arte-moderno-medellin",
    summary:
      "Centro de arte contemporáneo, cine independiente, diseño y laboratorios experimentales ubicado en Ciudad del Río.",
    address: "Cra. 44 #19A-100, Medellín",
    lat: 6.2241,
    lng: -75.5746,
    categorySlugs: ["museos", "arte", "cine", "diseno-y-moda", "galerias-y-salas-de-exposicion"],
  },
  {
    name: "Casa de la Cultura El Poblado",
    slug: "casa-de-la-cultura-el-poblado",
    summary:
      "Centro cultural comunitario abierto a procesos barriales, talleres de oficios artesanales, ensayos musicales y colectivos urbanos.",
    address: "Cl. 10 #43C-20, Medellín",
    lat: 6.2102,
    lng: -75.5715,
    categorySlugs: [
      "cultura-comunitaria",
      "centros-culturales",
      "artesanias",
      "cultura-urbana",
      "musica",
    ],
  },
  {
    name: "Plaza Minorista José María Villa",
    slug: "plaza-minorista-jose-maria-villa",
    summary:
      "Tradicional plaza de mercado y encuentro popular reconocida por su gastronomía típica, productos campesinos y oficios locales.",
    address: "Cl. 55 #57-80, Medellín",
    lat: 6.2564,
    lng: -75.5718,
    categorySlugs: [
      "gastronomia",
      "mercados-y-ferias",
      "artesanias",
      "cultura-comunitaria",
      "patrimonio",
    ],
  },
  {
    name: "Cerro Nutibara y Pueblito Paisa",
    slug: "cerro-nutibara-pueblito-paisa",
    summary:
      "Cerro tutelar con vista panorámica del valle, arquitectura tradicional antioqueña, esculturas, capilla y cocina típica.",
    address: "Cl. 30A #55-64, Medellín",
    lat: 6.2361,
    lng: -75.5806,
    categorySlugs: [
      "miradores-y-reservas",
      "monumentos-y-sitios-historicos",
      "espiritualidad",
      "turismo-cultural",
      "gastronomia",
    ],
  },
];

export const DEMO_EVENTS: SeedEventDemo[] = [
  {
    name: "[DEMO] Taller de historia local",
    slug: "demo-taller-de-historia-local",
    summary:
      "Sesión participativa sobre memoria barrial, archivos ciudadanos y relatos históricos del Valle de Aburrá.",
    price: 25000,
    capacity: 40,
    placeSlug: "museo-de-antioquia",
    categorySlugs: ["historia", "talleres-y-laboratorios", "educacion", "patrimonio"],
    occurrences: [
      {
        startsAt: "2027-01-23T15:00:00-05:00",
        endsAt: "2027-01-23T17:00:00-05:00",
      },
      {
        startsAt: "2027-01-30T15:00:00-05:00",
        endsAt: "2027-01-30T17:00:00-05:00",
      },
    ],
  },
  {
    name: "[DEMO] Festival de Música y Culturas del Valle",
    slug: "demo-festival-musica-culturas-valle",
    summary:
      "Encuentro de agrupaciones locales, danza tradicional y contemporánea y procesos culturales comunitarios en vivo.",
    price: 0,
    capacity: 600,
    placeSlug: "teatro-pablo-tobon-uribe",
    categorySlugs: [
      "festivales",
      "musica",
      "danza",
      "cultura-comunitaria",
      "diversidad-e-inclusion",
    ],
    occurrences: [
      {
        startsAt: "2027-02-06T16:00:00-05:00",
        endsAt: "2027-02-06T21:00:00-05:00",
      },
    ],
  },
  {
    name: "[DEMO] Jornada Familiar de Ciencia y Juego",
    slug: "demo-jornada-familiar-ciencia-juego",
    summary:
      "Laboratorios lúdicos de robótica, astronomía y creación de videojuegos independientes pensados para toda la familia.",
    price: 18000,
    capacity: 120,
    placeSlug: "parque-explora",
    categorySlugs: [
      "familia",
      "ciencia-y-tecnologia",
      "infancia-y-juventud",
      "cultura-digital-y-videojuegos",
    ],
    occurrences: [
      {
        startsAt: "2027-02-13T10:00:00-05:00",
        endsAt: "2027-02-13T14:00:00-05:00",
      },
    ],
  },
  {
    name: "[DEMO] Recorrido Fotográfico y Arquitectónico por el Centro",
    slug: "demo-recorrido-fotografico-arquitectonico",
    summary:
      "Caminata guiada por edificios patrimoniales, murales urbanos y plazas emblemáticas con ejercicios prácticos de fotografía.",
    price: 15000,
    capacity: 30,
    placeSlug: "plaza-botero",
    categorySlugs: [
      "recorridos-guiados",
      "fotografia",
      "arquitectura",
      "turismo-cultural",
      "cultura-urbana",
    ],
    occurrences: [
      {
        startsAt: "2027-02-20T09:00:00-05:00",
        endsAt: "2027-02-20T12:00:00-05:00",
      },
    ],
  },
  {
    name: "[DEMO] Conversatorio de Memoria, Literatura y Derechos",
    slug: "demo-conversatorio-memoria-literatura-derechos",
    summary:
      "Diálogo abierto con escritores, investigadores y líderes comunitarios sobre crónica urbana, memoria histórica y convivencia.",
    price: 0,
    capacity: 150,
    placeSlug: "museo-casa-de-la-memoria",
    categorySlugs: ["charlas-y-conferencias", "memoria-y-derechos", "literatura", "historia"],
    occurrences: [
      {
        startsAt: "2027-02-25T18:00:00-05:00",
        endsAt: "2027-02-25T20:00:00-05:00",
      },
    ],
  },
  {
    name: "[DEMO] Noche de Stand-up y Teatro Breve",
    slug: "demo-noche-standup-teatro-breve",
    summary:
      "Función nocturna que combina monólogos de comedia local, improvisación escénica y piezas cortas de teatro contemporáneo.",
    price: 35000,
    capacity: 220,
    placeSlug: "teatro-pablo-tobon-uribe",
    categorySlugs: ["comedia-y-stand-up", "teatro", "arte"],
    occurrences: [
      {
        startsAt: "2027-02-27T19:30:00-05:00",
        endsAt: "2027-02-27T21:30:00-05:00",
      },
    ],
  },
  {
    name: "[DEMO] Mercado de Diseño, Artesanías y Cocina Local",
    slug: "demo-mercado-diseno-artesanias-cocina",
    summary:
      "Feria al aire libre con creadores textiles, ceramistas, editoriales independientes y muestras de gastronomía regional.",
    price: 0,
    capacity: 500,
    placeSlug: "jardin-botanico-medellin",
    categorySlugs: [
      "mercados-y-ferias",
      "artesanias",
      "diseno-y-moda",
      "gastronomia",
      "naturaleza",
    ],
    occurrences: [
      {
        startsAt: "2027-03-06T10:00:00-05:00",
        endsAt: "2027-03-06T18:00:00-05:00",
      },
    ],
  },
  {
    name: "[DEMO] Ciclo de Cine Independiente al Aire Libre",
    slug: "demo-ciclo-cine-independiente",
    summary:
      "Proyección de cortometrajes latinoamericanos y conversación con realizadores en la plazoleta del museo.",
    price: 12000,
    capacity: 180,
    placeSlug: "museo-de-arte-moderno-medellin",
    categorySlugs: ["cine", "arte", "cultura-urbana"],
    occurrences: [
      {
        startsAt: "2027-03-12T18:30:00-05:00",
        endsAt: "2027-03-12T21:00:00-05:00",
      },
    ],
  },
  {
    name: "[DEMO] Caminata Ecológica y Bienestar en el Bosque",
    slug: "demo-caminata-ecologica-bienestar",
    summary:
      "Jornada matutina de senderismo interpretativo, respiración consciente y contemplación en los senderos de Santa Elena.",
    price: 20000,
    capacity: 35,
    placeSlug: "parque-arvi",
    categorySlugs: [
      "aventura-y-aire-libre",
      "deportes-y-bienestar",
      "naturaleza",
      "espiritualidad",
    ],
    occurrences: [
      {
        startsAt: "2027-03-14T08:00:00-05:00",
        endsAt: "2027-03-14T11:30:00-05:00",
      },
    ],
  },
];
