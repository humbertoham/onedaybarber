const services = [
  ["clasico", "Corte clásico", "Cortes", 200, "Corte de diario con contornos limpios y un largo fácil de peinar.", "Acordamos el largo de arriba y de los lados. Combinamos tijera y máquina según tu cabello, limpiamos patillas y nuca, y terminamos con un peinado sencillo.", "style-classic", "Corte clásico con el cabello peinado hacia atrás"],
  ["fade", "Fade / Degradado", "Cortes", 250, "Transición gradual en laterales y nuca, a la altura que prefieras.", "Pide un degradado bajo, medio o alto y elige si quieres verlo al ras o dejar un poco de largo. Conservamos la forma de arriba y revisamos el resultado de perfil.", "style-fade", "Detalle de un degradado trabajado con máquina"],
  ["tijera", "Corte con tijera", "Cortes", 250, "Realza la textura y conserva movimiento en el cabello.", "Trabajamos sección por sección para quitar peso o emparejar puntas. Es buena opción para cabello ondulado, largo medio o un peinado que quieras acomodar con los dedos.", "service-scissor-cut", "Detalle de las tijeras y el peine durante un corte"],
  ["barba", "Arreglo de barba", "Barba", 150, "Recorte de barba y bigote con líneas definidas en mejillas y cuello.", "Revisamos qué largo quieres conservar y dónde debe caer la línea del cuello. Emparejamos volumen, limpiamos los contornos y damos forma al bigote.", "experience", "Perfilado del contorno de una barba"],
  ["corte-y-barba", "Corte y barba", "Paquetes", 350, "Corte de cabello y perfilado de barba en la misma visita.", "Elegimos un corte que haga juego con tu barba. Ajustamos patillas y contornos para conectar los dos largos, revisamos el bigote y terminamos con un peinado.", "service-cut-and-beard", "Barbero cortando el lateral del cabello de un cliente con barba"],
  ["infantil", "Corte infantil", "Cortes", 180, "Corte para niñas y niños, con tiempo para que se acomoden.", "Antes de empezar acordamos el corte con la persona que acompaña. Podemos trabajar con tijera o con máquina y tomar pausas si el ruido o la sensación les incomoda.", "kids", "Niño con capa en el sillón durante un corte"],
  ["diseno", "Diseño y líneas", "Adicionales", 280, "Líneas y detalles marcados en los laterales o la nuca.", "Trae una referencia o escoge una línea sencilla con el barbero. Definimos la posición y la forma antes de usar la perfiladora, tomando en cuenta el largo y el remolino.", "lines", "Diseño rasurado en la parte posterior de un corte corto"],
  ["afeitado", "Afeitado clásico", "Barba", 180, "Afeitado al ras con toalla tibia, espuma y navaja.", "Preparamos la piel con una toalla tibia, afeitamos siguiendo el crecimiento del vello y aplicamos un producto calmante. Si tienes piel sensible, coméntalo al empezar.", "gallery-shave", "Perfilado con navaja recta"],
];

function media(asset, photoAlt) {
  return { referencePhoto: asset + ".webp", photoAlt };
}

export const demoServices = services.map(([key, name, category, price, description, details, asset, alt], index) => ({
  id: "demo-servicio-" + key, name, category, priceCents: price * 100, description, details,
  displayOrder: (index + 1) * 10, durationMinutes: 60, isActive: true, isBookable: true, isDemo: true, ...media(asset, alt),
}));

const styles = [
  ["low-fade", "Low Fade", "Un degradado discreto que empieza cerca de la oreja.", "Conserva peso en los costados y se difumina en la parte baja de la nuca.", "fade", "model-low", "Referencia de un corte con transición cerca de la oreja"],
  ["mid-fade", "Mid Fade", "La transición queda aproximadamente a la mitad del lateral.", "Da contraste sin quitar todo el peso sobre la sien. Se puede combinar con textura arriba.", "fade", "model-mid", "Vista lateral de un degradado con textura arriba"],
  ["high-fade", "High Fade", "Laterales muy cortos con el degradado a la altura de la sien.", "Separa bien el largo superior de los lados. Pide que te muestren dónde empezará el cambio.", "fade", "model-high", "Vista posterior de un degradado que sube hasta la sien"],
  ["taper-fade", "Taper Fade", "Desvanecido localizado en las patillas y la nuca.", "Mantiene el largo en buena parte del lateral. Funciona si buscas perfilar el contorno y conservar volumen.", "fade", "model-taper", "Referencia de perfil con la patilla desvanecida"],
  ["buzz-cut", "Buzz Cut", "Cabello corto y parejo, trabajado principalmente con máquina.", "El número de peine define cuánto cuero cabelludo se ve. Se puede dejar un poco más de largo arriba.", "clasico", "model-buzz", "Retrato con el cabello corto de largo uniforme"],
  ["french-crop", "French Crop", "Corte corto con la parte superior peinada hacia el frente.", "Fleco corto con un borde claro y laterales rebajados. Queda cerca de la frente y requiere poco peinado.", "tijera", "model-crop", "Referencia de un corte corto con fleco hacia el frente"],
  ["textured-crop", "Textured Crop", "Capas cortas arriba para separar mechones y darle movimiento al cabello.", "Se puede acomodar con los dedos y un poco de pasta mate. El fleco puede quedar irregular.", "tijera", "style-texture", "Textura y movimiento en la parte superior de un corte corto"],
  ["slick-back", "Slick Back", "Cabello peinado hacia atrás con el frente despejado.", "Requiere suficiente largo arriba para que se acomode sin levantarse. Una pomada ligera ayuda a fijar.", "tijera", "style-classic", "Vista de perfil de un peinado hacia atrás"],
  ["mullet", "Mullet", "Corto de frente y a los lados, con largo visible en la nuca.", "La parte de atrás puede quedar suave o muy marcada. Las capas mantienen movimiento entre el frente y la nuca.", "tijera", "model-mullet", "Perfil de un mullet con los laterales cortos y la nuca larga"],
  ["pompadour", "Pompadour", "Volumen alto al frente que se peina hacia atrás.", "Funciona con largo suficiente en el copete. Una secadora ayuda a levantar la raíz antes de fijarlo.", "tijera", "model-pompadour", "Peinado pompadour con volumen en la parte frontal"],
  ["burst-fade", "Burst Fade", "Degradado curvo que abraza la oreja y deja más largo hacia la nuca.", "La curva se puede marcar o suavizar. Se lleva bien con textura arriba y con un perfil tipo mullet.", "fade", "model-burst", "Detalle del degradado en curva alrededor de la oreja"],
  ["clasico", "Corte clásico", "Laterales controlados y largo arriba para peinar de lado.", "Se puede llevar con raya suave, patillas definidas y un contorno de nuca limpio.", "clasico", "book-visit", "Corte clásico de perfil en el sillón de barbería"],
];

export const demoHaircuts = styles.map(([key, name, description, characteristics, service, asset, alt], index) => ({
  id: "demo-corte-" + key, name, description, characteristics, serviceId: "demo-servicio-" + service,
  displayOrder: (index + 1) * 10, isVisible: true, isDemo: true, ...media(asset, alt),
}));

function hours(days, start, end) {
  return days.map((day) => ({ day, start, end }));
}

export const demoHours = [...hours([1, 2, 3, 4, 5, 6], "10:00", "20:00"), ...hours([0], "11:00", "17:00")];

export const demoBarbers = [
  {
    id: "demo-barbero-01", name: "Barbero 01", specialties: ["Cortes clásicos", "Tijera", "Corte infantil"],
    bio: "Empieza por revisar cómo se acomoda tu cabello a diario. Se enfoca en el largo, la forma y los contornos de cortes que se puedan peinar sin complicarse.",
    serviceIds: ["clasico", "tijera", "infantil"],
    weeklyHours: hours([1, 2, 3, 4, 5, 6], "10:00", "17:00"),
  },
  {
    id: "demo-barbero-02", name: "Barbero 02", specialties: ["Fades", "Textura", "Diseño y líneas"],
    bio: "Trabaja degradados a la altura que elijas, líneas con perfiladora y cortes con textura. Una foto de referencia ayuda a acordar la transición y el acabado.",
    serviceIds: ["clasico", "fade", "tijera", "diseno"],
    weeklyHours: [...hours([2, 3, 4, 5, 6], "12:00", "20:00"), ...hours([0], "11:00", "17:00")],
  },
  {
    id: "demo-barbero-03", name: "Barbero 03", specialties: ["Corte y barba", "Perfilado", "Afeitado"],
    bio: "Ajusta el corte a la forma de tu barba y se fija en la conexión de las patillas. También puedes pedir sólo el arreglo de barba o un afeitado tradicional.",
    serviceIds: ["clasico", "fade", "barba", "corte-y-barba", "afeitado"],
    weeklyHours: [...hours([1, 2, 4, 5, 6], "11:00", "20:00"), ...hours([0], "11:00", "17:00")],
  },
].map((barber, index) => ({
  ...barber, serviceIds: barber.serviceIds.map((key) => "demo-servicio-" + key),
  displayOrder: (index + 1) * 10, isDemo: true, isActive: true, isBookable: true, restrictServices: true,
}));

export const demoPhotoSlots = [
  "hero", "services", "story", "calendar", "style-fade", "style-texture", "style-classic", "experience",
  "gallery-chair", "gallery-tools", "gallery-shave", "book-visit", "booking-cta",
];
