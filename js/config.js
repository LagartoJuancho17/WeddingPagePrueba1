/* =====================================================================
   Configuration & content for the Clara & Daniel journey site.
   Edit the couple, cities, dates and copy here.
   ===================================================================== */
(function (root) {
  "use strict";

  // --- The 9 stops of the journey. Positions (side/x/top) place the HTML
  //     label on screen; lat/lon place the 3D marker on the globe. ---
  const locations = [
    { name: "New Jersey",    name_es: "Nueva Jersey",      subname: "Branch Brook Park", subname_es: "Branch Brook Park", lat: 40.0583, lon: -74.4057, side: "left",  x: "4%",  top: "16%", video: "video/branch-brook-park.mp4",   iso: "USA" },
    { name: "Brooklyn",      name_es: "Brooklyn",          subname: "Botanic Garden",    subname_es: "Jardín Botánico",  lat: 40.6782, lon: -73.9442, side: "left",  x: "12%", top: "44%", video: "video/botanical-garden.mp4",    iso: "USA" },
    { name: "Manhattan",     name_es: "Manhattan",         subname: "City Skyline",      subname_es: "Skyline",          lat: 40.7831, lon: -73.9712, side: "left",  x: "2%",  top: "36%", video: "video/genesis-exhibit.mp4",     iso: "USA" },
    { name: "Montreal",      name_es: "Montreal",          subname: "Mont-Royal",        subname_es: "Mont-Royal",       lat: 45.5089, lon: -73.5541, side: "right", x: "12%", top: "54%", video: "video/mount-royal.mp4",         iso: "CAN" },
    { name: "Quebec",        name_es: "Quebec",            subname: "Vieux-Québec",      subname_es: "Vieux-Québec",     lat: 46.8139, lon: -71.2080, side: "right", x: "6%",  top: "43%", video: "video/quebec.mp4",              iso: "CAN" },
    { name: "Seoul",         name_es: "Seúl",              subname: "Dongdaemun",        subname_es: "Dongdaemun",       lat: 37.5665, lon: 126.9780, side: "right", x: "8%",  top: "25%", video: "video/dongdaemun.mp4",          iso: "KOR" },
    { name: "Hudson Valley", name_es: "Valle del Hudson",  subname: "Bear Mountain",     subname_es: "Bear Mountain",    lat: 40.7128, lon: -74.0060, side: "left",  x: "8%",  top: "28%", video: "video/bear-mountain.mp4",       iso: "USA" },
    { name: "San Francisco", name_es: "San Francisco",     subname: "Golden Gate",       subname_es: "Golden Gate",      lat: 37.7749, lon: -122.4194,side: "left",  x: "5%",  top: "56%", video: "video/golden-gate-bridge.mp4",  iso: "USA" },
    { name: "Key West",      name_es: "Key West",          subname: "Sunset Key",        subname_es: "Sunset Key",       lat: 24.5551, lon: -81.7800, side: "left",  x: "10%", top: "65%", video: "video/sunset-key-cottages.mp4", iso: "USA" }
  ];

  // --- Local gallery photos (full + square thumb) ---
  const gallery = [];
  for (let i = 1; i <= 12; i++) gallery.push({ full: `images/gallery/g${i}.jpg`, thumb: `images/gallery/g${i}_thumb.jpg` });

  const translations = {
    en: {
      journeySub: "A journey of love",
      introLine1: "A journey of love,", introLine2: "captured in every moment.",
      explore: "Explore",
      spinLine1: "Spin the globe to find our hidden moments.", spinLine2: "Select a city to start.",
      adventureLine1: "And now,", adventureLine2: "Our new adventure begins.",
      weddingDate: "OCTOBER 9TH 2027",
      months: "Months", days: "Days", hours: "Hours", mins: "Mins", secs: "Secs",
      ceremony: "Our Wedding", at: "AT",
      address: "THE AURORA PAVILION<br>1 HARBOR VIEW, BROOKLYN, NY",
      navIntro: "INTRO", navJourney: "JOURNEY", navWedding: "WEDDING",
      selectCity: "SELECT A CITY TO START",
      rsvpBtn: "RSVP",
      weddingSchedule: "Doors open at 5:00 PM. Please arrive by 5:30 PM. Ceremony begins at 6:00 PM sharp.<br><br>Reception to follow.",
      galleryShareBtn: "Share Photos",
      preloaderSkip: "Skip",
      rsvpTitle: "RSVP", rsvpSubtitle: "We'd love to hear from you",
      rsvpName: "Your Full Name", rsvpContact: "Email Address",
      rsvpAttending: "Will you be attending?", rsvpYes: "Accept", rsvpNo: "Decline",
      rsvpGuests: "Plus One", rsvpPlusName: "Guest's Full Name",
      rsvpDietary: "Dietary Restrictions", rsvpMessage: "Message (optional)",
      rsvpSubmit: "Submit RSVP", rsvpSending: "Sending...",
      rsvpThankYou: "Thank You!", rsvpConfirm: "Your response has been recorded.<br>We look forward to celebrating with you!",
      rsvpDone: "Done", rsvpError: "Something went wrong. Please try again.",
      rsvpPrivacy: "Your information will only be used for our wedding planning and will never be shared.",
      galleryTitle: "GALLERY", gallerySubtitle: "Share your moments with us",
      galleryUpload: "Upload Photos", galleryCamera: "Take Photo",
      galleryLoading: "Loading photos...", galleryEmpty: "No photos yet.<br>Be the first to share!",
      galleryDownload: "Download",
      tabDetail: "DETAIL", tabTimeline: "TIMELINE", tabFaq: "FAQ",
      tlDoors: "Doors Open", tlCeremony: "Ceremony", tlCocktail: "Cocktail Hour", tlReception: "Reception Dinner", tlSendOff: "Send Off",
      scrollDown: "Scroll", videoSkip: "SKIP",
      faqQ1: "1. Where are the ceremony and reception?",
      faqA1: "Both the ceremony and reception will be held at <em>The Aurora Pavilion</em>. The ceremony begins promptly at 6:00 PM. A cocktail hour will follow, and then we will gather for a family-style dinner. The evening is expected to conclude around 10:00 PM.",
      faqQ2: "2. Is there parking available?",
      faqA2: "There are several paid parking garages near the venue, and some limited street parking. If you are taking public transit, the nearest subway station is a short five-minute walk away. We highly recommend carpooling with family or friends!",
      faqQ3: "3. How early should I arrive?",
      faqA3: "The doors open at 5:00 PM, one hour before the ceremony. To ensure you have time to settle in and find your seat, we kindly recommend arriving at least 30 minutes before the ceremony begins.",
      faqQ4: "4. What is the dress code?",
      faqA4: "The dress code is formal / cocktail attire. We would love to see you dressed up to celebrate with us! As the evening may include some time outdoors, we suggest bringing a light layer just in case.",
      faqQ5: "5. Are children welcome?",
      faqA5: "We love your little ones dearly! However, due to space restrictions, we are only able to welcome the children named on your invitation. We hope this gives you a chance to enjoy a relaxing evening out.",
      faqQ6: "6. Can I take photos during the celebration?",
      faqA6: "Absolutely! We would be thrilled for you to capture all the special moments. Please share any photos you take on our gallery page. We only ask that you be mindful of our professional photography team so they can get the best shots.",
      faqQ7: "7. What is on the menu?",
      faqA7: "Hors d'oeuvres will be served during the cocktail hour, followed by a sit-down, family-style dinner. Vegetarian, vegan, gluten-free and nut-free options will be available. Please let us know about any dietary needs in your RSVP.",
      faqQ8: "8. Do you have a registry?",
      faqA8: "Your presence and warm wishes mean the absolute world to us, and that is truly the only gift we ask for. If you would still like to honor us with something, a contribution toward our honeymoon would be lovingly appreciated.",
      faqQ9: "9. Who should I contact with questions?",
      faqA9: "If you have any other questions or need further details, please feel free to reach out to us anytime via email at <em>hello@claraydaniel.example</em>. We can't wait to celebrate with you!"
    },
    es: {
      journeySub: "Un viaje de amor",
      introLine1: "Un viaje de amor,", introLine2: "capturado en cada momento.",
      explore: "Explorar",
      spinLine1: "Gira el globo para encontrar nuestros momentos.", spinLine2: "Elige una ciudad para empezar.",
      adventureLine1: "Y ahora,", adventureLine2: "comienza nuestra nueva aventura.",
      weddingDate: "9 DE OCTUBRE 2027",
      months: "Meses", days: "Días", hours: "Horas", mins: "Min", secs: "Seg",
      ceremony: "Nuestra Boda", at: "EN",
      address: "THE AURORA PAVILION<br>1 HARBOR VIEW, BROOKLYN, NY",
      navIntro: "INICIO", navJourney: "EL VIAJE", navWedding: "LA BODA",
      selectCity: "ELIGE UNA CIUDAD PARA EMPEZAR",
      rsvpBtn: "CONFIRMAR",
      weddingSchedule: "Las puertas abren a las 17:00. Por favor llega antes de las 17:30. La ceremonia empieza a las 18:00 en punto.<br><br>A continuación, la recepción.",
      galleryShareBtn: "Compartir Fotos",
      preloaderSkip: "Saltar",
      rsvpTitle: "ASISTENCIA", rsvpSubtitle: "Nos encantaría saber de ti",
      rsvpName: "Tu Nombre Completo", rsvpContact: "Correo Electrónico",
      rsvpAttending: "¿Vas a asistir?", rsvpYes: "Sí, asistiré", rsvpNo: "No podré",
      rsvpGuests: "Acompañante", rsvpPlusName: "Nombre del acompañante",
      rsvpDietary: "Restricciones alimentarias", rsvpMessage: "Mensaje (opcional)",
      rsvpSubmit: "Enviar", rsvpSending: "Enviando...",
      rsvpThankYou: "¡Gracias!", rsvpConfirm: "Tu respuesta ha sido registrada.<br>¡Esperamos celebrar contigo!",
      rsvpDone: "Listo", rsvpError: "Algo salió mal. Inténtalo de nuevo.",
      rsvpPrivacy: "Tu información solo se usará para planificar nuestra boda y nunca será compartida.",
      galleryTitle: "GALERÍA", gallerySubtitle: "Comparte tus momentos con nosotros",
      galleryUpload: "Subir Fotos", galleryCamera: "Tomar Foto",
      galleryLoading: "Cargando fotos...", galleryEmpty: "Aún no hay fotos.<br>¡Sé el primero en compartir!",
      galleryDownload: "Descargar",
      tabDetail: "DETALLE", tabTimeline: "AGENDA", tabFaq: "FAQ",
      tlDoors: "Apertura", tlCeremony: "Ceremonia", tlCocktail: "Cóctel", tlReception: "Cena & Recepción", tlSendOff: "Despedida",
      scrollDown: "Desliza", videoSkip: "SALTAR",
      faqQ1: "1. ¿Dónde son la ceremonia y la recepción?",
      faqA1: "Tanto la ceremonia como la recepción se celebrarán en <em>The Aurora Pavilion</em>. La ceremonia comienza puntualmente a las 18:00. Seguirá un cóctel y luego una cena familiar. La velada concluirá alrededor de las 22:00.",
      faqQ2: "2. ¿Hay estacionamiento disponible?",
      faqA2: "Hay varios estacionamientos de pago cerca del lugar y algo de estacionamiento limitado en la calle. Si usas transporte público, la estación de metro más cercana está a cinco minutos a pie. ¡Recomendamos compartir auto con familiares o amigos!",
      faqQ3: "3. ¿Con cuánta anticipación debo llegar?",
      faqA3: "Las puertas abren a las 17:00, una hora antes de la ceremonia. Para que tengas tiempo de acomodarte y encontrar tu lugar, te recomendamos llegar al menos 30 minutos antes de que comience la ceremonia.",
      faqQ4: "4. ¿Cuál es el código de vestimenta?",
      faqA4: "El código de vestimenta es formal / cóctel. ¡Nos encantaría verte elegante para celebrar con nosotros! Como la velada puede incluir momentos al aire libre, sugerimos traer una prenda ligera por si acaso.",
      faqQ5: "5. ¿Los niños son bienvenidos?",
      faqA5: "¡Adoramos a los más pequeños! Sin embargo, por limitaciones de espacio, solo podemos recibir a los niños indicados en tu invitación. Esperamos que sea una oportunidad para disfrutar de una velada relajada.",
      faqQ6: "6. ¿Puedo tomar fotos durante la celebración?",
      faqA6: "¡Por supuesto! Nos encantaría que capturaras todos los momentos especiales. Comparte las fotos que tomes en nuestra página de galería. Solo te pedimos que tengas en cuenta a nuestro equipo de fotografía para que logren las mejores tomas.",
      faqQ7: "7. ¿Qué hay en el menú?",
      faqA7: "Durante el cóctel se servirán aperitivos, seguidos de una cena familiar sentados. Habrá opciones vegetarianas, veganas, sin gluten y sin frutos secos. Por favor, cuéntanos cualquier necesidad alimentaria en tu confirmación.",
      faqQ8: "8. ¿Tienen lista de regalos?",
      faqA8: "Tu presencia y tus buenos deseos significan el mundo entero para nosotros, y ese es realmente el único regalo que pedimos. Si aún así quieres tener un detalle, una contribución para nuestra luna de miel será recibida con mucho cariño.",
      faqQ9: "9. ¿A quién contacto si tengo preguntas?",
      faqA9: "Si tienes cualquier otra pregunta o necesitas más detalles, no dudes en escribirnos en cualquier momento a <em>hola@claraydaniel.example</em>. ¡No podemos esperar a celebrar contigo!"
    }
  };

  root.WeddingApp = root.WeddingApp || {};
  root.WeddingApp.config = {
    couple: { name1: "Clara", name2: "Daniel" },
    translations,
    locations,
    gallery,
    GLOBE_RADIUS: 12,
    targetDate: new Date("October 9, 2027 18:00:00")
  };
})(window);
