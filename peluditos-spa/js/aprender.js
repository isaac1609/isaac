const STORAGE_KEY = "peluditos_spa_academy_course";

const courseData = {
  curso: "caritas",
  nombre: "Caritas Coreanas",
  academia: "Peluditos Spa Academy",
  lecciones: [
    {
      id: 1,
      titulo: "Lección 1 · Introducción",
      subtitulo: "Introducción",
      duracion: "3 min",
      image: "https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=1200&q=80",
      texto: "Las caritas coreanas son una técnica de peluquería canina que resalta la expresión del rostro para lograr una apariencia más tierna, redondeada y armoniosa. La idea es trabajar el volumen facial y la simetría antes de definir el corte final.",
      video: "https://www.youtube.com/embed/3iUD7OZs1Pg?si=W1R4D65hdZwXomPq",
      demo: "https://www.youtube.com/watch?v=3iUD7OZs1Pg",
      audio: "Las caritas coreanas ayudan a mostrar el rostro antes del corte. Se trata de resaltar una expresión más tierna y equilibrada con proporciones suaves."
    },
    {
      id: 2,
      titulo: "Lección 2 · Diagnóstico del pelaje",
      subtitulo: "Diagnóstico del pelaje",
      duracion: "4 min",
      image: "https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=1200&q=80",
      texto: "El diagnóstico del pelaje es clave para elegir el corte correcto. Un pelaje en buen estado se peina sin fuerza, el moderado necesita control, y el severo requiere atención por rotura, enredos o pérdida de textura.",
      video: "https://www.youtube.com/embed/3iUD7OZs1Pg?si=W1R4D65hdZwXomPq",
      demo: "https://www.youtube.com/watch?v=3iUD7OZs1Pg",
      audio: "El estado del pelaje puede ser bueno, moderado o severo. Esto define cuánto trabajo necesita el animal para alcanzar una silueta armoniosa y saludable."
    },
    {
      id: 3,
      titulo: "Lección 3 · Maltés",
      subtitulo: "Estilos del Maltés",
      duracion: "5 min",
      image: "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=1200&q=80",
      texto: "En el Maltés, la cara puede trabajarse con varias expresiones. Los estilos más populares son Cara Redonda, Bonobono, Bebé, Butterfly y Mariposa, cada uno con un efecto distinto según la forma del rostro y la densidad del pelaje.",
      video: "https://www.youtube.com/embed/0M8oY8IY0is?si=Be2kTjvLJ5t0sRta",
      demo: "https://www.youtube.com/watch?v=0M8oY8IY0is",
      audio: "El Maltés se puede trabajar con diferentes expresiones faciales. La clave es elegir la forma que acompañe mejor a la cabeza y al pelaje del perro."
    },
    {
      id: 4,
      titulo: "Lección 4 · Pomerania",
      subtitulo: "Estilos del Pomerania",
      duracion: "5 min",
      image: "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=1200&q=80",
      texto: "El Pomerania se caracteriza por su cara expresiva. La cara de oso se ve redonda y suave, la cara de zorro es más alargada y elegante, mientras que una limpieza de orejas y una forma plush logran un efecto más tierno y esponjado.",
      video: "https://www.youtube.com/embed/0M8oY8IY0is?si=Be2kTjvLJ5t0sRta",
      demo: "https://www.youtube.com/watch?v=0M8oY8IY0is",
      audio: "La expresión del Pomerania depende mucho de la forma facial y la textura del pelaje. Cada estilo debe reforzar esa mirada dulce y redondeada."
    },
    {
      id: 5,
      titulo: "Lección 5 · Bichón y Poodle",
      subtitulo: "Comparación de estilos",
      duracion: "6 min",
      image: "https://images.unsplash.com/photo-1537151625747-768eb6cf92b2?auto=format&fit=crop&w=1200&q=80",
      texto: "Bichón y Poodle comparten una estética delicada, pero se trabajan de forma diferente. En el Bichón se prioriza la redondez y la expresión, mientras que el Poodle exige más definición y control del volumen a la hora de maquillar la cara.",
      video: "https://www.youtube.com/embed/3iUD7OZs1Pg?si=W1R4D65hdZwXomPq",
      demo: "https://www.youtube.com/watch?v=3iUD7OZs1Pg",
      audio: "En Bichón y Poodle, la solución se basa en la diferencia de volumen y textura. La clave está en equilibrar la cara con una línea limpia y expresiva."
    }
  ],
  examen: [
    {
      pregunta: "¿Qué estilo produce una expresión más tierna?",
      opciones: ["Butterfly", "Cara Redonda", "Mariposa"],
      correcta: 1
    },
    {
      pregunta: "Si el peine no pasa desde la raíz, el pelaje es…",
      opciones: ["Bueno", "Moderado", "Severo"],
      correcta: 2
    },
    {
      pregunta: "¿Cuál de estos estilos se asocia a una cara redondeada y muy dulce?",
      opciones: ["Cara de zorro", "Bebé", "Cara de oso"],
      correcta: 1
    },
    {
      pregunta: "¿Qué elemento aporta más simetría al rostro canino?",
      opciones: ["Pelaje sucio", "Limpieza de orejas", "Un corte asimétrico"],
      correcta: 1
    },
    {
      pregunta: "En un Maltés, ¿qué estilo busca una expresión más alargada y elegante?",
      opciones: ["Bonobono", "Cara de zorro", "Butterfly"],
      correcta: 1
    },
    {
      pregunta: "¿Qué es lo más importante antes de definir un corte?",
      opciones: ["Comprar más productos", "Diagnosticar el pelaje", "Cortarlo sin mirar"],
      correcta: 1
    },
    {
      pregunta: "¿Cuál de estas condiciones requiere más atención en el tratamiento?",
      opciones: ["Buen estado", "Moderado", "Severo"],
      correcta: 2
    },
    {
      pregunta: "¿Qué estilo se asocia a mejillas redondas y expresión de cachorro?",
      opciones: ["Bonobono", "Cara de oso", "Mariposa"],
      correcta: 0
    },
    {
      pregunta: "¿Qué ayuda a reconocer la estructura facial correcta?",
      opciones: ["La textura y la forma", "La marca del shampoo", "La tardanza del dueño"],
      correcta: 0
    },
    {
      pregunta: "¿Cuál es la mejor actitud al terminar una lección?",
      opciones: ["No revisar el resultado", "Comparar y corregir detalles", "Cambiar de mascota"],
      correcta: 1
    }
  ]
};

const homeScreen = document.getElementById("screen-home");
const courseScreen = document.getElementById("screen-course");
const examScreen = document.getElementById("screen-exam");
const resultScreen = document.getElementById("screen-result");

const overallProgressText = document.getElementById("overallProgressText");
const overallProgressBar = document.getElementById("overallProgressBar");
const continueCourseBtn = document.getElementById("continueCourseBtn");
const nextLessonBtn = document.getElementById("nextLessonBtn");
const prevLessonBtn = document.getElementById("prevLessonBtn");
const volverBtn = document.getElementById("volverBtn");
const lessonTitle = document.getElementById("lessonTitle");
const lessonDuration = document.getElementById("lessonDuration");
const lessonHeading = document.getElementById("lessonHeading");
const lessonText = document.getElementById("lessonText");
const lessonImage = document.getElementById("lessonImage");
const lessonVideo = document.getElementById("lessonVideo");
const watchDemoBtn = document.getElementById("watchDemoBtn");
const audioBtn = document.getElementById("audioBtn");
const examContainer = document.getElementById("examContainer");
const submitExamBtn = document.getElementById("submitExamBtn");
const resultTitle = document.getElementById("resultTitle");
const resultText = document.getElementById("resultText");
const scoreValue = document.getElementById("scoreValue");
const levelBox = document.getElementById("levelBox");
const downloadCertificateBtn = document.getElementById("downloadCertificateBtn");
const restartCourseBtn = document.getElementById("restartCourseBtn");

let currentLesson = 0;
let progreso = loadProgress();
let examAnswers = [];

function loadProgress() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) return JSON.parse(saved);
  return {
    curso: "caritas",
    leccion: 1,
    porcentaje: 20,
    aprobado: false,
    puntaje: 0
  };
}

function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progreso));
}

function showScreen(screen) {
  [homeScreen, courseScreen, examScreen, resultScreen].forEach((el) => el.classList.remove("active"));
  screen.classList.add("active");
}

function updateProgressUI() {
  const porcentaje = Math.min(100, progreso.porcentaje || 20);
  overallProgressText.textContent = `${porcentaje}%`;
  overallProgressBar.style.width = `${porcentaje}%`;
}

function renderLesson() {
  const leccion = courseData.lecciones[currentLesson];
  if (!leccion) return;

  lessonTitle.textContent = leccion.titulo;
  lessonDuration.textContent = leccion.duracion;
  lessonHeading.textContent = leccion.subtitulo;
  lessonText.textContent = leccion.texto;
  lessonImage.src = leccion.image;
  lessonVideo.src = leccion.video;
  watchDemoBtn.textContent = "Ver demostración";
  watchDemoBtn.onclick = () => window.open(leccion.demo, "_blank");

  audioBtn.onclick = () => {
    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(leccion.audio || leccion.texto);
    utterance.lang = "es-ES";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  prevLessonBtn.disabled = currentLesson === 0;
  nextLessonBtn.textContent = currentLesson === courseData.lecciones.length - 1 ? "Finalizar curso" : "Siguiente";

  showScreen(courseScreen);
}

function goToNextLesson() {
  const lastIndex = courseData.lecciones.length - 1;
  if (currentLesson < lastIndex) {
    currentLesson += 1;
    progreso.leccion = currentLesson + 1;
    progreso.porcentaje = Math.min(100, (progreso.leccion) * 20);
    saveProgress();
    updateProgressUI();
    renderLesson();
    return;
  }

  showExam();
}

function showExam() {
  examAnswers = Array(courseData.examen.length).fill(null);
  examContainer.innerHTML = "";

  courseData.examen.forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "question-card";

    const title = document.createElement("h4");
    title.textContent = `${index + 1}. ${item.pregunta}`;
    card.appendChild(title);

    const list = document.createElement("div");
    list.className = "options-list";

    item.opciones.forEach((option, optionIndex) => {
      const label = document.createElement("label");
      label.className = "option-item";
      label.innerHTML = `
        <input type="radio" name="pregunta-${index}" value="${optionIndex}" />
        <span>${option}</span>
      `;

      label.querySelector("input").addEventListener("change", () => {
        examAnswers[index] = optionIndex;
      });

      list.appendChild(label);
    });

    card.appendChild(list);
    examContainer.appendChild(card);
  });

  showScreen(examScreen);
}

function calcularResultado() {
  const total = courseData.examen.length;
  let aciertos = 0;

  courseData.examen.forEach((item, index) => {
    if (examAnswers[index] === item.correcta) aciertos += 1;
  });

  const puntaje = Math.round((aciertos / total) * 100);
  return { aciertos, puntaje, total };
}

function obtenerNivel(puntaje) {
  if (puntaje >= 95) return { nivel: "Excelente", label: "Excelente" };
  if (puntaje >= 85) return { nivel: "Muy Bueno", label: "Muy Bueno" };
  if (puntaje >= 70) return { nivel: "Aprobado", label: "Aprobado" };
  return { nivel: "Reprobado", label: "Reprobado" };
}

function renderResult() {
  const { puntaje } = calcularResultado();
  const nivelInfo = obtenerNivel(puntaje);
  const aprobado = puntaje >= 70;

  progreso.aprobado = aprobado;
  progreso.puntaje = puntaje;
  saveProgress();

  resultTitle.textContent = aprobado ? "¡Curso aprobado!" : "Curso no aprobado";
  resultText.textContent = aprobado
    ? "Has completado con éxito el curso de Caritas Coreanas. Tu trabajo refleja comprensión de diagnostico, proporciones y expresión facial."
    : "Sigue practicando. Revisa las lecciones y repite el examen para mejorar tu puntaje.";

  scoreValue.textContent = `${puntaje}/100`;
  levelBox.textContent = `Nivel: ${nivelInfo.nivel}`;
  levelBox.style.background = aprobado ? "#dcfce7" : "#fee2e2";
  levelBox.style.color = aprobado ? "#166534" : "#991b1b";

  downloadCertificateBtn.classList.toggle("hidden", !aprobado);

  if (aprobado) {
    const certificate = document.getElementById("certificateTemplate").content.cloneNode(true);
    const certName = certificate.getElementById("certName");
    const certScore = certificate.getElementById("certScore");
    const certLevel = certificate.getElementById("certLevel");
    const certDate = certificate.getElementById("certDate");
    const certCode = certificate.getElementById("certCode");

    certName.textContent = "Peludito Spa Team";
    certScore.textContent = `${puntaje}/100`;
    certLevel.textContent = nivelInfo.nivel;
    certDate.textContent = new Date().toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" });
    certCode.textContent = `N° PSA-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`;

    const oldCert = document.querySelector(".certificate");
    if (oldCert) oldCert.remove();
    resultScreen.querySelector(".result-card").appendChild(certificate);
  }

  showScreen(resultScreen);
}

submitExamBtn.addEventListener("click", () => {
  const answeredAll = examAnswers.every(answer => answer !== null && answer !== undefined);
  if (!answeredAll) {
    alert("Debes responder todas las preguntas antes de enviar el examen.");
    return;
  }

  renderResult();
});

downloadCertificateBtn.addEventListener("click", () => {
  const certificate = document.querySelector(".certificate");
  if (!certificate) return;

  const printWindow = window.open('', '_blank');
  printWindow.document.write(`<!doctype html><html><head><title>Certificado</title><style>body{margin:0;background:#fff;display:grid;place-items:center;padding:30px;font-family:Arial,sans-serif} img{max-width:100%}</style></head><body>${certificate.outerHTML}</body></html>`);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
});

continueCourseBtn.addEventListener("click", () => {
  currentLesson = Math.max(0, progreso.leccion - 1);
  renderLesson();
});

nextLessonBtn.addEventListener("click", goToNextLesson);
prevLessonBtn.addEventListener("click", () => {
  if (currentLesson > 0) {
    currentLesson -= 1;
    progreso.leccion = currentLesson + 1;
    progreso.porcentaje = Math.min(100, (progreso.leccion) * 20);
    saveProgress();
    updateProgressUI();
    renderLesson();
  }
});

volverBtn.addEventListener("click", () => {
  showScreen(homeScreen);
});

restartCourseBtn.addEventListener("click", () => {
  currentLesson = 0;
  progreso = { curso: "caritas", leccion: 1, porcentaje: 20, aprobado: false, puntaje: 0 };
  saveProgress();
  updateProgressUI();
  renderLesson();
});

function init() {
  updateProgressUI();
  currentLesson = Math.max(0, Math.min(courseData.lecciones.length - 1, (progreso.leccion || 1) - 1));
  showScreen(homeScreen);
}

init();
