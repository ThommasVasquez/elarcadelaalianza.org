'use client';

import { useEffect, useState } from 'react';

/**
 * Portal público conectado directamente a Powermail Drive
 * (carpeta "Cena bajo las estrellas — Fotos" en powermail.energysoftmedia.com).
 */
const PHOTOS_DRIVE_URL =
  process.env.NEXT_PUBLIC_CENA_DRIVE_PHOTOS_URL ||
  'https://cena-estrellas-drive.energysoftmedia.workers.dev';

const PHOTOS_PUBLIC_GALLERY_URL =
  process.env.NEXT_PUBLIC_CENA_DRIVE_GALLERY_URL ||
  'https://powermail.energysoftmedia.com/d/hW9RQvf79scC5ujuanbNGhBATUFvM5fj';

const PHOTOS_API_BASE = PHOTOS_DRIVE_URL.replace(/\/$/, '');
const FORM_SUBMIT_ENDPOINT =
  process.env.NEXT_PUBLIC_CENA_FORM_ENDPOINT ||
  `${PHOTOS_API_BASE}/api/registro`;
const UPLOAD_CHUNK_BYTES = 8 * 1024 * 1024; // 8 MB por fragmento para videos grandes
const WOMPI_DONATE_URL = 'https://checkout.wompi.co/l/VPOS_zoXzgj';

const INITIAL_FORM = {
  fullName: '',
  phone: '',
  email: '',
  city: '',
  participationTypes: [],
  participationOther: '',
  companyName: '',
  companyRole: '',
  companySupports: [],
  companySupportOther: '',
  volunteerAreas: [],
  volunteerAreaOther: '',
  participateAgain: '',
  contactPreference: 'WhatsApp',
  comments: '',
  dataConsent: false,
  photoConsent: false,
};

const PARTICIPATION_OPTIONS = [
  {
    id: 'empresa',
    label: 'En representación de una empresa u organización',
    sub: 'Patrocinio, donación en especie o apoyo corporativo',
  },
  {
    id: 'voluntario',
    label: 'Como voluntario(a) individual',
    sub: 'Apoyaste con tu tiempo y manos en el evento',
  },
  {
    id: 'invitado',
    label: 'Como invitado(a) o asistente',
    sub: 'Nos acompañaste durante la noche',
  },
  {
    id: 'otro',
    label: 'Otro',
    sub: 'Otra forma de vinculación o apoyo',
  },
];

const COMPANY_SUPPORT_OPTIONS = [
  'Patrocinio',
  'Donación en especie',
  'Voluntariado',
  'Logística',
  'Otro',
];

const VOLUNTEER_AREA_OPTIONS = [
  'Montaje',
  'Cocina y servicio',
  'Logística',
  'Registro',
  'Fotografía',
  'Donación en especie',
  'Aporte económico',
  'Otro',
];

const SECTION_TITLES = {
  1: 'Tus datos',
  2: 'Tu participación',
  3: 'Datos de tu empresa',
  4: 'Tu labor como voluntario(a)',
  5: 'Próximas ediciones',
  6: '¡Comparte tus fotos!',
};

function getFlowSections(participationTypes) {
  const sections = [1, 2];
  if (participationTypes.includes('empresa')) sections.push(3);
  if (participationTypes.includes('voluntario')) sections.push(4);
  sections.push(5, 6);
  return sections;
}

function getParticipationLabel(form) {
  const map = {
    empresa: 'En representación de una empresa u organización',
    voluntario: 'Como voluntario(a) individual',
    invitado: 'Como invitado(a) o asistente',
    otro: form.participationOther.trim()
      ? `Otro (${form.participationOther.trim()})`
      : 'Otro',
  };
  return form.participationTypes.map((id) => map[id] || id).join(', ');
}

export default function CenaVoluntariosSection() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [currentSection, setCurrentSection] = useState(1);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [uploads, setUploads] = useState([]);

  const flowSections = getFlowSections(form.participationTypes);
  const currentStepIdx = Math.max(0, flowSections.indexOf(currentSection));
  const totalSteps = flowSections.length;

  // Permite abrir directamente el formulario con ?registro-cena=1 (por ejemplo desde Pazionart)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('registro-cena') === '1') {
      setIsModalOpen(true);
    }
  }, []);

  // Bloquear scroll del documento y cerrar con Escape cuando el modal está abierto
  useEffect(() => {
    if (!isModalOpen) return;

    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    if (window.__lenis && typeof window.__lenis.stop === 'function') {
      window.__lenis.stop();
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.documentElement.style.overflow = prevOverflow;
      if (window.__lenis && typeof window.__lenis.start === 'function') {
        window.__lenis.start();
      }
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isModalOpen]);

  const handleClose = () => {
    setError(null);
    setIsModalOpen(false);
  };

  const handleResetAndClose = () => {
    setForm(INITIAL_FORM);
    setCurrentSection(1);
    setError(null);
    setSubmitted(false);
    setUploads([]);
    setIsModalOpen(false);
  };

  const toggleParticipationType = (id) => {
    setForm((prev) => {
      const exists = prev.participationTypes.includes(id);
      return {
        ...prev,
        participationTypes: exists
          ? prev.participationTypes.filter((item) => item !== id)
          : [...prev.participationTypes, id],
      };
    });
    setError(null);
  };

  const toggleCompanySupport = (type) => {
    setForm((prev) => {
      const exists = prev.companySupports.includes(type);
      return {
        ...prev,
        companySupports: exists
          ? prev.companySupports.filter((item) => item !== type)
          : [...prev.companySupports, type],
      };
    });
  };

  const toggleVolunteerArea = (area) => {
    setForm((prev) => {
      const exists = prev.volunteerAreas.includes(area);
      return {
        ...prev,
        volunteerAreas: exists
          ? prev.volunteerAreas.filter((a) => a !== area)
          : [...prev.volunteerAreas, area],
      };
    });
  };

  const validateCurrentSection = () => {
    if (currentSection === 1) {
      if (!form.fullName.trim()) {
        return 'Por favor ingresa tu nombre completo.';
      }
      const digitsOnly = form.phone.trim();
      if (!digitsOnly) {
        return 'Por favor ingresa tu número de celular / WhatsApp.';
      }
      if (!/^\d{7,15}$/.test(digitsOnly)) {
        return 'El celular / WhatsApp debe ser un número válido (solo dígitos, entre 7 y 15 números).';
      }
      if (!form.email.trim()) {
        return 'Por favor ingresa tu correo electrónico.';
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        return 'Por favor ingresa un correo electrónico válido.';
      }
      return null;
    }

    if (currentSection === 2) {
      if (form.participationTypes.length === 0) {
        return 'Por favor selecciona al menos una forma en la que participaste en la Cena bajo las estrellas.';
      }
      return null;
    }

    if (currentSection === 3) {
      if (!form.companyName.trim()) {
        return 'Por favor ingresa el nombre de la empresa u organización.';
      }
      return null;
    }

    if (currentSection === 5) {
      if (!form.participateAgain) {
        return 'Por favor indícanos si te gustaría participar de nuevo.';
      }
      if (!form.dataConsent) {
        return 'Debes autorizar el tratamiento de datos personales según la Ley 1581 de 2012 para continuar.';
      }
      return null;
    }

    return null;
  };

  const handleNext = () => {
    const validationError = validateCurrentSection();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);

    const nextFlow = getFlowSections(form.participationTypes);
    const idx = nextFlow.indexOf(currentSection);
    if (idx >= 0 && idx < nextFlow.length - 1) {
      setCurrentSection(nextFlow[idx + 1]);
    }
  };

  const handleBack = () => {
    setError(null);
    const idx = flowSections.indexOf(currentSection);
    if (idx > 0) {
      setCurrentSection(flowSections[idx - 1]);
    }
  };

  const uploadFileToDrive = async (file, uploaderName, onProgress) => {
    if (file.size <= 15 * 1024 * 1024) {
      onProgress('Subiendo...');
      const res = await fetch(`${PHOTOS_API_BASE}/api/upload-raw`, {
        method: 'PUT',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          'X-File-Name': encodeURIComponent(file.name),
          'X-File-Type': file.type || '',
          'X-Uploader-Name': encodeURIComponent(uploaderName || ''),
        },
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Error HTTP ${res.status}`);
      }
      return data;
    }

    onProgress('Preparando...');
    const startRes = await fetch(`${PHOTOS_API_BASE}/api/multipart/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: file.name,
        fileType: file.type || '',
        fileSize: file.size,
        uploaderName: uploaderName || '',
      }),
    });
    const startData = await startRes.json().catch(() => ({}));
    if (!startRes.ok || !startData.ok) {
      throw new Error(startData.error || 'No se pudo iniciar la subida');
    }

    const { uploadId, itemId, finalName, contentType } = startData;
    const totalParts = Math.ceil(file.size / UPLOAD_CHUNK_BYTES);
    const parts = [];

    for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
      const start = (partNumber - 1) * UPLOAD_CHUNK_BYTES;
      const end = Math.min(start + UPLOAD_CHUNK_BYTES, file.size);
      const chunk = file.slice(start, end);
      const pct = Math.round(((partNumber - 1) / totalParts) * 100);
      onProgress(`Subiendo ${pct}%...`);

      const partRes = await fetch(
        `${PHOTOS_API_BASE}/api/multipart/part?uploadId=${encodeURIComponent(
          uploadId
        )}&itemId=${encodeURIComponent(itemId)}&partNumber=${partNumber}`,
        { method: 'PUT', body: chunk }
      );
      const partData = await partRes.json().catch(() => ({}));
      if (!partRes.ok || !partData.ok) {
        throw new Error(partData.error || `Error en parte ${partNumber}`);
      }
      parts.push({ partNumber, etag: partData.etag });
    }

    onProgress('Finalizando...');
    const completeRes = await fetch(
      `${PHOTOS_API_BASE}/api/multipart/complete`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uploadId,
          itemId,
          finalName,
          contentType,
          size: file.size,
          parts,
        }),
      }
    );
    const completeData = await completeRes.json().catch(() => ({}));
    if (!completeRes.ok || !completeData.ok) {
      throw new Error(completeData.error || 'No se pudo completar la subida');
    }
    return completeData;
  };

  const handleDirectUpload = async (fileList) => {
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    const uploaderName = form.fullName.trim();

    for (const file of files) {
      const tempId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setUploads((prev) => [
        {
          id: tempId,
          name: file.name,
          status: 'uploading',
          progressLabel: 'Subiendo...',
        },
        ...prev,
      ]);

      try {
        await uploadFileToDrive(file, uploaderName, (label) => {
          setUploads((prev) =>
            prev.map((item) =>
              item.id === tempId ? { ...item, progressLabel: label } : item
            )
          );
        });
        setUploads((prev) =>
          prev.map((item) =>
            item.id === tempId ? { ...item, status: 'done' } : item
          )
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Error al subir el archivo';
        setUploads((prev) =>
          prev.map((item) =>
            item.id === tempId
              ? { ...item, status: 'error', error: msg }
              : item
          )
        );
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validateCurrentSection();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSubmitting(true);

    const payload = {
      ...form,
      participationLabel: getParticipationLabel(form),
      submittedAt: new Date().toISOString(),
      source: 'elarcadelaalianza.org',
    };

    try {
      const res = await fetch(FORM_SUBMIT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(
          data.error || 'No se pudo guardar tu registro. Intenta nuevamente.'
        );
      }
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar tu registro. Verifica tu conexión e intenta nuevamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* SECCIÓN OPCIÓN A: VOLUNTARIOS · CENA BAJO LAS ESTRELLAS */}
      <section
        id="voluntarios-cena"
        aria-labelledby="cena-voluntarios-heading"
        className="section cena-voluntarios-section"
      >
        <div className="cena-vol-container">
          <div className="cena-vol-card">
            <div className="cena-vol-grid">
              {/* Columna izquierda */}
              <div className="cena-vol-left">
                <div className="cena-vol-badge-row">
                  <div className="cena-vol-emblem-box">
                    <img
                      src="/cena-modal/emblem.png"
                      alt="Emblema Cena bajo las estrellas"
                      className="cena-vol-emblem-img"
                    />
                  </div>
                  <span className="cena-vol-eyebrow">
                    ✦ PROGRAMA SOCIAL · MEDELLÍN
                  </span>
                </div>

                <h2 id="cena-voluntarios-heading" className="cena-vol-title">
                  Voluntarios ·{' '}
                  <span className="cena-vol-title-accent">
                    Cena bajo las estrellas
                  </span>
                </h2>

                <p className="cena-vol-desc">
                  Llevamos comida caliente, dignidad y compañía a personas en
                  situación de calle en Medellín. Registra tu participación,
                  súmate a las próximas ediciones y comparte tus fotos del
                  evento.
                </p>

                <div className="cena-vol-chips">
                  <span className="cena-vol-chip">
                    <span className="cena-vol-star">✦</span> Cocina y empaque
                  </span>
                  <span className="cena-vol-chip">
                    <span className="cena-vol-star">✦</span> Servicio en mesa
                  </span>
                  <span className="cena-vol-chip">
                    <span className="cena-vol-star">✦</span> Donación de
                    alimentos
                  </span>
                </div>
              </div>

              {/* Columna derecha: CTAs */}
              <div className="cena-vol-right">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="cena-vol-cta-primary"
                >
                  <span>Inscribirme como voluntario</span>
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </button>

                <a
                  href={WOMPI_DONATE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cena-vol-cta-secondary"
                >
                  <span>Donar con Wompi</span>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M7 17L17 7" />
                    <path d="M7 7h10v10" />
                  </svg>
                </a>

                <p className="cena-vol-note">
                  Registro de participantes y voluntarios · Aportes con tarjeta,
                  PSE o Nequi.
                </p>
              </div>
            </div>

            <div className="cena-vol-footer">
              <span>
                Un programa social de <strong>Pazionart</strong> y{' '}
                <strong>Fundación El Arca de la Alianza</strong>
              </span>
              <span className="cena-vol-status">
                <span className="cena-vol-dot" />
                Registro de participantes abierto
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* MODAL CONDICIONAL DE REGISTRO (6 SECCIONES + POWERMAIL DRIVE) */}
      {isModalOpen && (
        <div
          id="cena-registro-modal"
          className="cena-reg-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cena-registro-title"
          onClick={(e) => {
            if (e.target.id === 'cena-registro-modal') handleClose();
          }}
        >
          <div className="cena-reg-dialog">
            {/* Header sticky */}
            <div className="cena-reg-header">
              <button
                type="button"
                onClick={handleClose}
                aria-label="Cerrar registro"
                className="cena-reg-close"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>

              <div className="cena-reg-brand">
                <div className="cena-reg-emblem">
                  <img
                    src="/cena-modal/emblem.png"
                    alt="Cena bajo las estrellas"
                  />
                </div>
                <div>
                  <span className="cena-reg-eyebrow">
                    ✦ PAZIONART × FUNDACIÓN ARCA DE LA ALIANZA
                  </span>
                  <h3 id="cena-registro-title" className="cena-reg-title">
                    Cena bajo las estrellas: Registro de participantes
                  </h3>
                </div>
              </div>

              {!submitted && (
                <div className="cena-reg-progress-wrap">
                  <div className="cena-reg-progress-meta">
                    <span className="cena-reg-step-label">
                      Sección {currentStepIdx + 1} de {totalSteps} ·{' '}
                      {SECTION_TITLES[currentSection]}
                    </span>
                    <span className="cena-reg-step-pct">
                      {Math.round(((currentStepIdx + 1) / totalSteps) * 100)}%
                    </span>
                  </div>
                  <div className="cena-reg-progress-track">
                    <div
                      className="cena-reg-progress-bar"
                      style={{
                        width: `${((currentStepIdx + 1) / totalSteps) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Body */}
            <div className="cena-reg-body">
              {submitted ? (
                <div className="cena-reg-success">
                  <div className="cena-reg-success-icon">✓</div>
                  <h4 className="cena-reg-success-title">
                    ¡Gracias, {form.fullName.trim().split(' ')[0]}!
                  </h4>
                  <p className="cena-reg-success-text">
                    Tu registro para la <strong>Cena bajo las estrellas</strong>{' '}
                    quedó guardado con éxito. Nos mantendremos en contacto
                    contigo para las próximas ediciones.
                  </p>

                  <div className="cena-reg-summary">
                    <div>
                      <span>Participación:</span>{' '}
                      <strong>{getParticipationLabel(form)}</strong>
                    </div>
                    {form.participationTypes.includes('empresa') &&
                      form.companyName && (
                        <div>
                          <span>Empresa:</span>{' '}
                          <strong>{form.companyName}</strong>
                        </div>
                      )}
                    {form.participationTypes.includes('empresa') &&
                      form.companySupports.length > 0 && (
                        <div>
                          <span>Tipo de apoyo:</span>{' '}
                          <strong>{form.companySupports.join(', ')}</strong>
                        </div>
                      )}
                    {form.participationTypes.includes('voluntario') &&
                      form.volunteerAreas.length > 0 && (
                        <div>
                          <span>Área / tipo de apoyo:</span>{' '}
                          <strong>{form.volunteerAreas.join(', ')}</strong>
                        </div>
                      )}
                    <div>
                      <span>Próximas ediciones:</span>{' '}
                      <strong style={{ color: '#F2B544' }}>
                        {form.participateAgain}
                      </strong>{' '}
                      ({form.contactPreference || 'Sin preferencia'})
                    </div>
                  </div>

                  <div className="cena-reg-success-actions">
                    <a
                      href={PHOTOS_PUBLIC_GALLERY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cena-vol-cta-primary"
                    >
                      Ver carpeta de fotos ↗
                    </a>
                    <a
                      href={PHOTOS_DRIVE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cena-vol-cta-secondary"
                    >
                      Subir más fotos ↗
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetAndClose}
                    className="cena-reg-text-btn"
                  >
                    Cerrar ventana
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="cena-reg-form"
                >
                  {currentSection === 1 && (
                    <p className="cena-reg-intro">
                      ¡Gracias por ser parte de la{' '}
                      <strong>Cena bajo las estrellas</strong>! Queremos
                      mantenernos en contacto contigo para las próximas
                      ediciones.
                    </p>
                  )}

                  {/* SECCIÓN 1: TUS DATOS */}
                  {currentSection === 1 && (
                    <div className="cena-reg-fields">
                      <div className="cena-reg-field">
                        <label htmlFor="arca-cena-fullname">
                          Nombre completo <span className="req">*</span>
                        </label>
                        <input
                          id="arca-cena-fullname"
                          type="text"
                          required
                          value={form.fullName}
                          onChange={(e) =>
                            setForm({ ...form, fullName: e.target.value })
                          }
                          placeholder="Ej. María Camila Restrepo"
                        />
                      </div>

                      <div className="cena-reg-row-2">
                        <div className="cena-reg-field">
                          <label htmlFor="arca-cena-phone">
                            Celular / WhatsApp <span className="req">*</span>
                          </label>
                          <input
                            id="arca-cena-phone"
                            type="tel"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            required
                            value={form.phone}
                            onChange={(e) => {
                              const onlyDigits = e.target.value.replace(
                                /\D/g,
                                ''
                              );
                              setForm({ ...form, phone: onlyDigits });
                            }}
                            placeholder="Solo números (ej. 3001234567)"
                          />
                          <small>
                            Solo caracteres numéricos, sin espacios ni símbolos.
                          </small>
                        </div>

                        <div className="cena-reg-field">
                          <label htmlFor="arca-cena-email">
                            Correo electrónico <span className="req">*</span>
                          </label>
                          <input
                            id="arca-cena-email"
                            type="email"
                            required
                            value={form.email}
                            onChange={(e) =>
                              setForm({ ...form, email: e.target.value })
                            }
                            placeholder="tucorreo@ejemplo.com"
                          />
                        </div>
                      </div>

                      <div className="cena-reg-field">
                        <label htmlFor="arca-cena-city">
                          Ciudad <span className="opt">(opcional)</span>
                        </label>
                        <input
                          id="arca-cena-city"
                          type="text"
                          value={form.city}
                          onChange={(e) =>
                            setForm({ ...form, city: e.target.value })
                          }
                          placeholder="Ej. Medellín"
                        />
                      </div>
                    </div>
                  )}

                  {/* SECCIÓN 2: TU PARTICIPACIÓN */}
                  {currentSection === 2 && (
                    <div className="cena-reg-fields">
                      <div>
                        <p className="cena-reg-q-title">
                          ¿Cómo participaste? <span className="req">*</span>
                        </p>
                        <p className="cena-reg-q-sub">
                          Puedes elegir una o varias opciones para mostrarte
                          únicamente las preguntas que corresponden a tu
                          participación.
                        </p>
                      </div>

                      <div className="cena-reg-radio-list">
                        {PARTICIPATION_OPTIONS.map((opt) => {
                          const selected = form.participationTypes.includes(
                            opt.id
                          );
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => toggleParticipationType(opt.id)}
                              className={`cena-reg-radio-card ${
                                selected ? 'selected' : ''
                              }`}
                            >
                              <div className="cena-reg-radio-copy">
                                <strong>{opt.label}</strong>
                                <span>{opt.sub}</span>
                              </div>
                              <span
                                className={`cena-reg-radio-dot ${
                                  selected ? 'selected' : ''
                                }`}
                              >
                                {selected ? '✓' : ''}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {form.participationTypes.includes('otro') && (
                        <div className="cena-reg-field">
                          <label htmlFor="arca-cena-part-other">
                            ¿Cómo participaste?{' '}
                            <span className="opt">(opcional)</span>
                          </label>
                          <input
                            id="arca-cena-part-other"
                            type="text"
                            value={form.participationOther}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                participationOther: e.target.value,
                              })
                            }
                            placeholder="Cuéntanos brevemente..."
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* SECCIÓN 3: SI VINO POR UNA EMPRESA */}
                  {currentSection === 3 && (
                    <div className="cena-reg-fields">
                      <div className="cena-reg-row-2">
                        <div className="cena-reg-field">
                          <label htmlFor="arca-cena-company">
                            Nombre de la empresa <span className="req">*</span>
                          </label>
                          <input
                            id="arca-cena-company"
                            type="text"
                            required
                            value={form.companyName}
                            onChange={(e) =>
                              setForm({ ...form, companyName: e.target.value })
                            }
                            placeholder="Nombre de la empresa u organización"
                          />
                        </div>

                        <div className="cena-reg-field">
                          <label htmlFor="arca-cena-role">
                            Cargo <span className="opt">(opcional)</span>
                          </label>
                          <input
                            id="arca-cena-role"
                            type="text"
                            value={form.companyRole}
                            onChange={(e) =>
                              setForm({ ...form, companyRole: e.target.value })
                            }
                            placeholder="Ej. Coordinador de RSE"
                          />
                        </div>
                      </div>

                      <div className="cena-reg-field">
                        <span className="cena-reg-label-span">
                          Tipo de apoyo{' '}
                          <span className="opt">
                            (puedes elegir uno o varios)
                          </span>
                        </span>
                        <div className="cena-reg-pill-grid cols-2">
                          {COMPANY_SUPPORT_OPTIONS.map((type) => {
                            const selected =
                              form.companySupports.includes(type);
                            return (
                              <button
                                key={type}
                                type="button"
                                onClick={() => toggleCompanySupport(type)}
                                className={`cena-reg-pill-btn ${
                                  selected ? 'selected' : ''
                                }`}
                              >
                                <span>{type}</span>
                                {selected && <span>✓</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {form.companySupports.includes('Otro') && (
                        <div className="cena-reg-field">
                          <label htmlFor="arca-cena-support-other">
                            Especifica el tipo de apoyo
                          </label>
                          <input
                            id="arca-cena-support-other"
                            type="text"
                            value={form.companySupportOther}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                companySupportOther: e.target.value,
                              })
                            }
                            placeholder="Ej. Transporte, sonido, difusión..."
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* SECCIÓN 4: SI FUE VOLUNTARIO(A) */}
                  {currentSection === 4 && (
                    <div className="cena-reg-fields">
                      <div>
                        <p className="cena-reg-q-title">
                          ¿En qué área o tipo de apoyo participaste?
                        </p>
                        <p className="cena-reg-q-sub">
                          Puedes seleccionar una o varias opciones (por ejemplo,
                          si fuiste voluntario y también donaste).
                        </p>
                      </div>

                      <div className="cena-reg-pill-grid cols-3">
                        {VOLUNTEER_AREA_OPTIONS.map((area) => {
                          const selected = form.volunteerAreas.includes(area);
                          return (
                            <button
                              key={area}
                              type="button"
                              onClick={() => toggleVolunteerArea(area)}
                              className={`cena-reg-pill-btn ${
                                selected ? 'selected' : ''
                              }`}
                            >
                              <span>{area}</span>
                              {selected && <span>✓</span>}
                            </button>
                          );
                        })}
                      </div>

                      {form.volunteerAreas.includes('Otro') && (
                        <div className="cena-reg-field">
                          <label htmlFor="arca-cena-vol-other">
                            ¿En qué otra área apoyaste?
                          </label>
                          <input
                            id="arca-cena-vol-other"
                            type="text"
                            value={form.volunteerAreaOther}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                volunteerAreaOther: e.target.value,
                              })
                            }
                            placeholder="Ej. Música, animación, bienestar..."
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* SECCIÓN 5: PRÓXIMAS EDICIONES */}
                  {currentSection === 5 && (
                    <div className="cena-reg-fields">
                      <div className="cena-reg-field">
                        <span className="cena-reg-label-span">
                          ¿Te gustaría participar de nuevo?{' '}
                          <span className="req">*</span>
                        </span>
                        <div className="cena-reg-pill-grid cols-3">
                          {['Sí', 'Tal vez', 'No'].map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => {
                                setForm({ ...form, participateAgain: option });
                                setError(null);
                              }}
                              className={`cena-reg-pill-btn ${
                                form.participateAgain === option
                                  ? 'selected'
                                  : ''
                              }`}
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="cena-reg-field">
                        <span className="cena-reg-label-span">
                          ¿Cómo prefieres que te contactemos?
                        </span>
                        <div className="cena-reg-pill-grid cols-3">
                          {['WhatsApp', 'Llamada', 'Correo'].map((pref) => (
                            <button
                              key={pref}
                              type="button"
                              onClick={() =>
                                setForm({ ...form, contactPreference: pref })
                              }
                              className={`cena-reg-pill-btn ${
                                form.contactPreference === pref
                                  ? 'selected'
                                  : ''
                              }`}
                            >
                              {pref}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="cena-reg-field">
                        <label htmlFor="arca-cena-comments">
                          Comentarios o sugerencias{' '}
                          <span className="opt">(opcional)</span>
                        </label>
                        <textarea
                          id="arca-cena-comments"
                          rows={3}
                          value={form.comments}
                          onChange={(e) =>
                            setForm({ ...form, comments: e.target.value })
                          }
                          placeholder="Cuéntanos tu experiencia o ideas para próximas ediciones..."
                        />
                      </div>

                      <label className="cena-reg-check-box required">
                        <input
                          type="checkbox"
                          checked={form.dataConsent}
                          onChange={(e) => {
                            setForm({ ...form, dataConsent: e.target.checked });
                            setError(null);
                          }}
                        />
                        <span>
                          Autorizo a la{' '}
                          <strong>Fundación Arca de la Alianza</strong> a tratar
                          mis datos personales según la{' '}
                          <strong>Ley 1581 de 2012</strong>.{' '}
                          <span className="req">*</span>
                        </span>
                      </label>
                    </div>
                  )}

                  {/* SECCIÓN 6: ¡COMPARTE TUS FOTOS! 📸 */}
                  {currentSection === 6 && (
                    <div className="cena-reg-fields">
                      <div className="cena-reg-drive-box">
                        <h4 className="cena-reg-drive-title">
                          ¡Comparte tus fotos! 📸
                        </h4>
                        <p className="cena-reg-drive-desc">
                          Sube aquí todas tus fotos y videos del evento sin
                          iniciar sesión. Se guardan directamente en nuestra
                          carpeta oficial de Powermail Drive:{' '}
                          <a
                            href={PHOTOS_DRIVE_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {PHOTOS_DRIVE_URL}
                          </a>
                        </p>

                        <div className="cena-reg-drive-actions">
                          <label className="cena-reg-upload-btn">
                            <span>Subir fotos o videos aquí</span>
                            <input
                              type="file"
                              accept="image/*,video/*"
                              multiple
                              hidden
                              onChange={(e) => {
                                void handleDirectUpload(e.target.files);
                                e.target.value = '';
                              }}
                            />
                          </label>

                          <a
                            href={PHOTOS_PUBLIC_GALLERY_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cena-vol-cta-secondary"
                          >
                            Ver carpeta de fotos ↗
                          </a>

                          <a
                            href={PHOTOS_DRIVE_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cena-vol-cta-secondary"
                          >
                            Abrir portal de subida ↗
                          </a>
                        </div>

                        {uploads.some((u) => u.status === 'done') && (
                          <div className="cena-reg-upload-item">
                            <span className="status-ok">
                              ✓ Fotos guardadas en Powermail Drive
                            </span>
                            <a
                              href={PHOTOS_PUBLIC_GALLERY_URL}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                color: '#F2B544',
                                fontWeight: 700,
                                textDecoration: 'underline',
                                flexShrink: 0,
                              }}
                            >
                              Ver en el Drive ↗
                            </a>
                          </div>
                        )}

                        {uploads.length > 0 && (
                          <div className="cena-reg-upload-list">
                            {uploads.map((item) => (
                              <div
                                key={item.id}
                                className="cena-reg-upload-item"
                              >
                                <span className="cena-reg-upload-name">
                                  {item.name}
                                </span>
                                {item.status === 'uploading' && (
                                  <span className="status-wait">
                                    {item.progressLabel || 'Subiendo...'}
                                  </span>
                                )}
                                {item.status === 'done' && (
                                  <span className="status-ok">
                                    ✓ Guardado en Drive
                                  </span>
                                )}
                                {item.status === 'error' && (
                                  <span className="status-err">
                                    {item.error || 'Error'}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <label className="cena-reg-check-box">
                        <input
                          type="checkbox"
                          checked={form.photoConsent}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              photoConsent: e.target.checked,
                            })
                          }
                        />
                        <span>
                          Autorizo a la fundación a usar las fotos que comparta
                          en sus redes y comunicaciones.
                        </span>
                      </label>
                    </div>
                  )}

                  {error && (
                    <div role="alert" className="cena-reg-error">
                      {error}
                    </div>
                  )}

                  <div className="cena-reg-nav">
                    {currentStepIdx > 0 ? (
                      <button
                        type="button"
                        onClick={handleBack}
                        className="cena-reg-back-btn"
                      >
                        ← Anterior
                      </button>
                    ) : (
                      <span className="cena-reg-req-hint">
                        <span className="req">*</span> Campos obligatorios
                      </span>
                    )}

                    {currentSection !== 6 ? (
                      <button
                        type="button"
                        onClick={handleNext}
                        className="cena-reg-next-btn"
                      >
                        Siguiente →
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={submitting}
                        className="cena-reg-next-btn"
                      >
                        {submitting ? 'Enviando...' : 'Finalizar registro ✓'}
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
