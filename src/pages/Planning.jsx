import { useEffect, useState, useRef } from 'react'
import { supabase } from '../supabaseClient'
import Badge from '../components/Badge'

// ── Constantes ────────────────────────────────────────────────────────────────
const HEURE_DEBUT  = 6    // première heure affichée
const HEURE_FIN    = 20   // dernière heure affichée
const HEURES       = Array.from({ length: HEURE_FIN - HEURE_DEBUT }, (_, i) => HEURE_DEBUT + i)
const HAUTEUR_CASE = 64   // px par heure

const PALETTE = [
  { bg: 'bg-blue-100',   border: 'border-blue-300',   text: 'text-blue-800',   dot: 'bg-blue-500'   },
  { bg: 'bg-purple-100', border: 'border-purple-300', text: 'text-purple-800', dot: 'bg-purple-500' },
  { bg: 'bg-green-100',  border: 'border-green-300',  text: 'text-green-800',  dot: 'bg-green-500'  },
  { bg: 'bg-orange-100', border: 'border-orange-300', text: 'text-orange-800', dot: 'bg-orange-500' },
  { bg: 'bg-pink-100',   border: 'border-pink-300',   text: 'text-pink-800',   dot: 'bg-pink-500'   },
  { bg: 'bg-teal-100',   border: 'border-teal-300',   text: 'text-teal-800',   dot: 'bg-teal-500'   },
  { bg: 'bg-red-100',    border: 'border-red-300',    text: 'text-red-800',    dot: 'bg-red-500'    },
]

// ── Utilitaires dates ──────────────────────────────────────────────────────────
function getLundi(date) {
  const d   = new Date(date)
  const day = d.getDay()
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day))
  d.setHours(0, 0, 0, 0)
  return d
}

function joursDeLaSemaine(lundi) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(lundi)
    d.setDate(d.getDate() + i)
    return d
  })
}

function formatDate(date) {
  return date instanceof Date
    ? date.toISOString().slice(0, 10)
    : String(date).slice(0, 10)
}

function formatJour(date) {
  return date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
}

function estAujourdhui(date) {
  return formatDate(date) === formatDate(new Date())
}

function initiales(nom) {
  if (!nom) return '?'
  return nom.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
}

// Extrait l'heure décimale depuis un timestamp ISO (ex: "2025-05-19T09:30:00" → 9.5)
function heureDecimale(isoStr) {
  if (!isoStr) return 8
  const d = new Date(isoStr)
  return d.getHours() + d.getMinutes() / 60
}

// Formate l'heure pour l'affichage (ex: 9.5 → "9h30")
function formatHeure(decimal) {
  const h = Math.floor(decimal)
  const m = Math.round((decimal - h) * 60)
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`
}

// Construit un timestamp ISO pour une date + heure décimale
function buildTimestamp(dateStr, heureDecim) {
  const h = Math.floor(heureDecim)
  const m = Math.round((heureDecim - h) * 60)
  return `${dateStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`
}

// ── Composant carte de tournée dans la grille ──────────────────────────────────
function CartePlanning({ tournee, couleur, largeur, offsetLeft, onDragStart, isDragging }) {
  const label = tournee.modeles_camions || tournee.tous_les_camions || '—'

  return (
    <div
      draggable
      onDragStart={e => onDragStart(e, tournee.id)}
      style={{
        position:  'absolute',
        top:       0,
        left:      `${offsetLeft * 100}%`,
        width:     `${largeur * 100}%`,
        opacity:   isDragging ? 0.4 : 1,
        cursor:    'grab',
        zIndex:    isDragging ? 0 : 1,
      }}
      className={`rounded-lg border p-1.5 text-xs select-none transition-opacity
        ${couleur.bg} ${couleur.border} ${couleur.text}`}
    >
      {/* Modèle camion */}
      <p className="font-semibold truncate leading-tight">{label}</p>
      {/* Lieu */}
      <p className="truncate opacity-75">{tournee.nom_site}</p>
      {/* Chef */}
      <div className="flex items-center gap-1 mt-1">
        <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold ${couleur.dot} text-white shrink-0`}>
          {initiales(tournee.chef_bord_nom)}
        </div>
        <span className="truncate opacity-80">{tournee.chef_bord_nom?.split(' ')[0]}</span>
      </div>
      {/* Statut */}
      <div className="mt-1">
        <Badge statut={tournee.statut} />
      </div>
    </div>
  )
}

// ── Page Planning ──────────────────────────────────────────────────────────────
export default function Planning() {
  const [tournees,   setTournees]   = useState([])
  const [loading,    setLoading]    = useState(true)
  const [erreur,     setErreur]     = useState(null)
  const [lundi,      setLundi]      = useState(getLundi(new Date()))
  const [chefsIndex, setChefsIndex] = useState({})
  const [dragging,   setDragging]   = useState(null)  // { id, originalDate }
  const [dragOver,   setDragOver]   = useState(null)  // { dateStr, heure }
  const [saving,     setSaving]     = useState(false)
  const gridRef = useRef(null)

  const jours = joursDeLaSemaine(lundi)

  // ── Chargement ───────────────────────────────────────────────────────────────
  async function chargerTournees() {
    setLoading(true)
    const debut = formatDate(jours[0])
    const fin   = formatDate(jours[6])

    const { data, error } = await supabase
      .from('vue_tournees_completes')
      .select('*')
      .gte('date_tournee', debut)
      .lte('date_tournee', fin)

    if (error) { setErreur(error.message); setLoading(false); return }

    const liste = data ?? []
    setTournees(liste)

    setChefsIndex(prev => {
      const next = { ...prev }
      liste.forEach(t => {
        if (t.chef_bord_id && !(t.chef_bord_id in next)) {
          next[t.chef_bord_id] = Object.keys(next).length % PALETTE.length
        }
      })
      return next
    })
    setLoading(false)
  }

  useEffect(() => { chargerTournees() }, [lundi])

  // ── Navigation ───────────────────────────────────────────────────────────────
  const allerA = delta => {
    const d = new Date(lundi)
    d.setDate(d.getDate() + delta * 7)
    setLundi(d)
  }

  // ── Couleur chef ─────────────────────────────────────────────────────────────
  function couleur(tournee) {
    return PALETTE[(chefsIndex[tournee.chef_bord_id] ?? 0) % PALETTE.length]
  }

  // ── Tournées d'un jour ────────────────────────────────────────────────────────
  function tourneesJour(date) {
    return tournees.filter(t => t.date_tournee === formatDate(date))
  }

  // ── Calcul position Y dans la grille depuis un événement souris ───────────────
  function heureDepuisY(y, columnEl) {
    const rect   = columnEl.getBoundingClientRect()
    const relY   = y - rect.top
    const heure  = HEURE_DEBUT + relY / HAUTEUR_CASE
    // Arrondi au quart d'heure le plus proche
    return Math.min(HEURE_FIN - 0.5, Math.max(HEURE_DEBUT, Math.round(heure * 4) / 4))
  }

  // ── Drag & Drop handlers ─────────────────────────────────────────────────────
  function handleDragStart(e, tourneeId) {
    const t = tournees.find(x => x.id === tourneeId)
    setDragging({ id: tourneeId, originalDate: t?.date_tournee })
    e.dataTransfer.effectAllowed = 'move'
  }

  function handleDragOver(e, dateStr, columnEl) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    const heure = heureDepuisY(e.clientY, columnEl)
    setDragOver({ dateStr, heure })
  }

  function handleDragLeave() {
    setDragOver(null)
  }

  async function handleDrop(e, dateStr, columnEl) {
    e.preventDefault()
    if (!dragging) return

    const heure = heureDepuisY(e.clientY, columnEl)
    setDragOver(null)

    // Vérification conflit camions
    const { data: cams } = await supabase
      .from('tournee_camions')
      .select('camion_id')
      .eq('tournee_id', dragging.id)

    const camionIds = (cams ?? []).map(c => c.camion_id)
    const conflits  = []

    for (const camionId of camionIds) {
      const { data } = await supabase
        .from('tournee_camions')
        .select('tournee_id, tournees!inner(date_tournee, statut)')
        .eq('camion_id', camionId)
        .eq('tournees.date_tournee', dateStr)
        .neq('tournees.statut', 'retour')
        .neq('tournee_id', dragging.id)
      if ((data ?? []).length > 0) conflits.push(camionId)
    }

    if (conflits.length > 0) {
      alert(`🚫 Un ou plusieurs camions sont déjà réservés le ${dateStr}.\nDéplacement annulé.`)
      setDragging(null)
      return
    }

    // Mise à jour Supabase
    setSaving(true)
    const newTimestamp = buildTimestamp(dateStr, heure)

    const { error } = await supabase
      .from('tournees')
      .update({
        date_tournee: dateStr,
        heure_debut:  newTimestamp,
      })
      .eq('id', dragging.id)

    setSaving(false)
    setDragging(null)

    if (error) alert('Erreur déplacement : ' + error.message)
    else chargerTournees()
  }

  function handleDragEnd() {
    setDragging(null)
    setDragOver(null)
  }

  // ── Rendu d'une colonne jour avec grille horaire ──────────────────────────────
  function ColonneJour({ jour }) {
    const colRef        = useRef(null)
    const dateStr       = formatDate(jour)
    const listeTournees = tourneesJour(jour)
    const auj           = estAujourdhui(jour)

    // Regroupement par créneau horaire arrondi à l'heure
    // Pour l'affichage côte à côte quand deux tournées sont à la même heure
    const parHeure = {}
    listeTournees.forEach(t => {
      const h = Math.floor(heureDecimale(t.heure_debut))
      if (!parHeure[h]) parHeure[h] = []
      parHeure[h].push(t)
    })

    // Indicateur de survol drag
    const survol = dragOver?.dateStr === dateStr

    return (
      <div
        ref={colRef}
        onDragOver={e => handleDragOver(e, dateStr, colRef.current)}
        onDragLeave={handleDragLeave}
        onDrop={e => handleDrop(e, dateStr, colRef.current)}
        className={`relative border-l border-gray-100 transition-colors
          ${survol ? 'bg-blue-50' : auj ? 'bg-blue-50/30' : ''}`}
        style={{ height: HAUTEUR_CASE * (HEURE_FIN - HEURE_DEBUT) }}
      >
        {/* Lignes horaires de fond */}
        {HEURES.map(h => (
          <div
            key={h}
            className="absolute left-0 right-0 border-t border-gray-100"
            style={{ top: (h - HEURE_DEBUT) * HAUTEUR_CASE }}
          />
        ))}

        {/* Indicateur de position au survol */}
        {survol && dragOver && (
          <div
            className="absolute left-0 right-0 border-t-2 border-blue-400 z-10 pointer-events-none"
            style={{ top: (dragOver.heure - HEURE_DEBUT) * HAUTEUR_CASE }}
          >
            <span className="absolute -top-3 left-1 text-[10px] text-blue-600 font-medium bg-blue-50 px-1 rounded">
              {formatHeure(dragOver.heure)}
            </span>
          </div>
        )}

        {/* Cartes des tournées */}
        {listeTournees.map(t => {
          const h       = Math.floor(heureDecimale(t.heure_debut))
          const groupe  = parHeure[h] ?? [t]
          const idx     = groupe.indexOf(t)
          const largeur = 1 / groupe.length        // partage la largeur si conflit horaire
          const offset  = idx * largeur

          const topPx   = (heureDecimale(t.heure_debut) - HEURE_DEBUT) * HAUTEUR_CASE

          return (
            <div
              key={t.id}
              style={{
                position: 'absolute',
                top:      topPx,
                left:     `${offset * 100}%`,
                width:    `${largeur * 100}%`,
                minHeight: HAUTEUR_CASE - 4,
                padding:  '2px',
              }}
            >
              <CartePlanning
                tournee={t}
                couleur={couleur(t)}
                largeur={1}
                offsetLeft={0}
                onDragStart={handleDragStart}
                isDragging={dragging?.id === t.id}
              />
            </div>
          )
        })}
      </div>
    )
  }

  // ── Heure actuelle (ligne rouge) ──────────────────────────────────────────────
  const maintenant     = new Date()
  const heureActuelle  = maintenant.getHours() + maintenant.getMinutes() / 60
  const afficherLigne  = heureActuelle >= HEURE_DEBUT && heureActuelle <= HEURE_FIN
  const topLigneActu   = (heureActuelle - HEURE_DEBUT) * HAUTEUR_CASE

  return (
    <div>
      {/* ── En-tête ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">Planning horaire</h2>
          <p className="text-sm text-gray-400">
            {jours[0].toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
            {' — '}
            {jours[6].toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {saving && <span className="text-xs text-blue-500 animate-pulse">Sauvegarde...</span>}
          <button onClick={() => allerA(-1)} className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50">← Préc.</button>
          <button onClick={() => setLundi(getLundi(new Date()))} className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50">Aujourd'hui</button>
          <button onClick={() => allerA(1)}  className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50">Suiv. →</button>
        </div>
      </div>

      {/* ── Légende chefs ────────────────────────────────────────────────────── */}
      {Object.keys(chefsIndex).length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {tournees
            .filter((t, i, arr) => arr.findIndex(x => x.chef_bord_id === t.chef_bord_id) === i)
            .map(t => {
              const c = couleur(t)
              return (
                <div key={t.chef_bord_id} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${c.bg} ${c.text} ${c.border}`}>
                  <span className={`w-2 h-2 rounded-full ${c.dot}`} />
                  {t.chef_bord_nom}
                </div>
              )
            })}
        </div>
      )}

      {/* ── Message drag actif ───────────────────────────────────────────────── */}
      {dragging && (
        <div className="bg-amber-50 border border-amber-300 text-amber-800 text-sm rounded-xl px-4 py-2 mb-3">
          📅 Glisse la tournée vers un autre créneau ou un autre jour.
        </div>
      )}

      {loading ? (
        <div className="text-center py-16 text-gray-400">Chargement...</div>
      ) : erreur ? (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">Erreur : {erreur}</div>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[700px]">

            {/* ── En-têtes colonnes ─────────────────────────────────────────── */}
            <div className="flex">
              {/* Colonne heures (gutter gauche) */}
              <div className="w-12 shrink-0" />
              {jours.map((jour, i) => (
                <div
                  key={i}
                  className={`flex-1 text-center text-xs font-medium py-2 px-1 rounded-t-lg
                    ${estAujourdhui(jour) ? 'bg-blue-600 text-white' : 'text-gray-500 bg-gray-100'}`}
                >
                  <span className="capitalize">{formatJour(jour)}</span>
                </div>
              ))}
            </div>

            {/* ── Grille horaire ────────────────────────────────────────────── */}
            <div
              ref={gridRef}
              className="flex relative border border-gray-200 rounded-b-lg overflow-hidden bg-white"
            >
              {/* Gutter gauche : étiquettes heures */}
              <div className="w-12 shrink-0 relative" style={{ height: HAUTEUR_CASE * (HEURE_FIN - HEURE_DEBUT) }}>
                {HEURES.map(h => (
                  <div
                    key={h}
                    className="absolute right-2 text-[10px] text-gray-400 leading-none"
                    style={{ top: (h - HEURE_DEBUT) * HAUTEUR_CASE - 6 }}
                  >
                    {h}h
                  </div>
                ))}
              </div>

              {/* Colonnes jours */}
              {jours.map((jour, i) => (
                <div key={i} className="flex-1 relative">
                  <ColonneJour jour={jour} />
                </div>
              ))}

              {/* Ligne heure actuelle (rouge) */}
              {afficherLigne && estAujourdhui(jours.find(j => estAujourdhui(j)) ?? new Date(-1)) && (
                <div
                  className="absolute left-12 right-0 border-t-2 border-red-400 z-20 pointer-events-none"
                  style={{ top: topLigneActu }}
                >
                  <div className="absolute -top-1.5 -left-1.5 w-3 h-3 rounded-full bg-red-400" />
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* ── Aide ──────────────────────────────────────────────────────────────── */}
      <p className="text-xs text-gray-400 mt-3 text-center">
        Glisse une tournée pour la déplacer · Deux tournées au même créneau s'affichent côte à côte
      </p>
    </div>
  )
}
