import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import Badge from '../components/Badge'

// ── Palette de couleurs par chef de bord ─────────────────────────────────────
// On attribue une couleur automatiquement selon l'index du chef dans la liste
const PALETTE = [
  { bg: 'bg-blue-100',   border: 'border-blue-300',   text: 'text-blue-800',   dot: 'bg-blue-500'   },
  { bg: 'bg-purple-100', border: 'border-purple-300', text: 'text-purple-800', dot: 'bg-purple-500' },
  { bg: 'bg-green-100',  border: 'border-green-300',  text: 'text-green-800',  dot: 'bg-green-500'  },
  { bg: 'bg-orange-100', border: 'border-orange-300', text: 'text-orange-800', dot: 'bg-orange-500' },
  { bg: 'bg-pink-100',   border: 'border-pink-300',   text: 'text-pink-800',   dot: 'bg-pink-500'   },
  { bg: 'bg-teal-100',   border: 'border-teal-300',   text: 'text-teal-800',   dot: 'bg-teal-500'   },
  { bg: 'bg-red-100',    border: 'border-red-300',    text: 'text-red-800',    dot: 'bg-red-500'    },
]

// Génère les 7 jours de la semaine à partir d'un lundi donné
function joursDeLaSemaine(lundi) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(lundi)
    d.setDate(d.getDate() + i)
    return d
  })
}

// Retourne le lundi de la semaine d'une date
function getLundi(date) {
  const d   = new Date(date)
  const day = d.getDay()                     // 0=dim, 1=lun...
  const diff = day === 0 ? -6 : 1 - day      // décalage vers lundi
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

function formatDate(date) {
  return date.toISOString().slice(0, 10)     // "2025-05-19"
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

export default function Planning() {
  const [tournees,     setTournees]     = useState([])
  const [loading,      setLoading]      = useState(true)
  const [erreur,       setErreur]       = useState(null)
  const [lundi,        setLundi]        = useState(getLundi(new Date()))
  const [deplacement,  setDeplacement]  = useState(null)  // id tournée en cours de déplacement
  const [chefsIndex,   setChefsIndex]   = useState({})    // { chef_bord_id: index } pour les couleurs

  const jours = joursDeLaSemaine(lundi)

  // ── Chargement ──────────────────────────────────────────────────────────────
  async function chargerTournees() {
    setLoading(true)
    // On charge 3 semaines autour de la semaine affichée pour avoir de la marge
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

    // Construit l'index des couleurs par chef (stable pendant la session)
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

  // ── Navigation semaine ──────────────────────────────────────────────────────
  function semainePrecedente() {
    const d = new Date(lundi)
    d.setDate(d.getDate() - 7)
    setLundi(d)
  }

  function semaineSuivante() {
    const d = new Date(lundi)
    d.setDate(d.getDate() + 7)
    setLundi(d)
  }

  function semaineCourante() {
    setLundi(getLundi(new Date()))
  }

  // ── Déplacer une tournée vers un autre jour ──────────────────────────────────
  async function deplacerVers(tourneeId, nouvelleDate) {
    const tournee = tournees.find(t => t.id === tourneeId)
    if (!tournee || formatDate(new Date(tournee.date_tournee)) === nouvelleDate) return

    // Vérification : les camions de cette tournée sont-ils libres ce jour-là ?
    const { data: cams } = await supabase
      .from('tournee_camions')
      .select('camion_id')
      .eq('tournee_id', tourneeId)

    const camionIds = (cams ?? []).map(c => c.camion_id)
    const conflits  = []

    for (const camionId of camionIds) {
      const { data } = await supabase
        .from('tournee_camions')
        .select('tournee_id, tournees!inner(date_tournee, statut)')
        .eq('camion_id', camionId)
        .eq('tournees.date_tournee', nouvelleDate)
        .neq('tournees.statut', 'retour')
        .neq('tournee_id', tourneeId)

      if ((data ?? []).length > 0) conflits.push(camionId)
    }

    if (conflits.length > 0) {
      alert(`🚫 Un ou plusieurs camions de cette tournée sont déjà réservés le ${nouvelleDate}.\nDéplacement annulé.`)
      setDeplacement(null)
      return
    }

    // Mise à jour dans Supabase
    const { error } = await supabase
      .from('tournees')
      .update({ date_tournee: nouvelleDate })
      .eq('id', tourneeId)

    if (error) alert('Erreur déplacement : ' + error.message)
    else {
      setDeplacement(null)
      chargerTournees()
    }
  }

  // ── Couleur d'une tournée selon son chef ────────────────────────────────────
  function couleur(tournee) {
    const idx = chefsIndex[tournee.chef_bord_id] ?? 0
    return PALETTE[idx % PALETTE.length]
  }

  // ── Tournées d'un jour donné ─────────────────────────────────────────────────
  function tourneesduJour(date) {
    const key = formatDate(date)
    return tournees.filter(t => t.date_tournee === key)
  }

  // Stats de la semaine
  const totalSemaine   = tournees.length
  const livreesSemaine = tournees.filter(t => t.statut === 'livre').length

  return (
    <div>
      {/* ── En-tête ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">Planning de la semaine</h2>
          <p className="text-sm text-gray-400">
            {totalSemaine} tournée{totalSemaine > 1 ? 's' : ''} · {livreesSemaine} livrée{livreesSemaine > 1 ? 's' : ''}
          </p>
        </div>

        {/* Navigation */}
        <div className="flex items-center gap-2">
          <button onClick={semainePrecedente} className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">← Préc.</button>
          <button onClick={semaineCourante}   className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">Aujourd'hui</button>
          <button onClick={semaineSuivante}   className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">Suiv. →</button>
        </div>
      </div>

      {/* ── Légende des chefs ─────────────────────────────────────────────────── */}
      {Object.keys(chefsIndex).length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {tournees
            .filter((t, i, arr) => arr.findIndex(x => x.chef_bord_id === t.chef_bord_id) === i)
            .map(t => {
              const c = couleur(t)
              return (
                <div key={t.chef_bord_id} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${c.bg} ${c.text} border ${c.border}`}>
                  <span className={`w-2 h-2 rounded-full ${c.dot}`} />
                  {t.chef_bord_nom}
                </div>
              )
            })
          }
        </div>
      )}

      {/* ── Message déplacement actif ─────────────────────────────────────────── */}
      {deplacement && (
        <div className="bg-amber-50 border border-amber-300 text-amber-800 text-sm rounded-xl px-4 py-3 mb-4 flex items-center justify-between">
          <span>📅 Clique sur un jour pour y déplacer la tournée sélectionnée.</span>
          <button onClick={() => setDeplacement(null)} className="text-amber-600 hover:text-amber-800 font-medium">Annuler</button>
        </div>
      )}

      {loading ? (
        <div className="text-center py-16 text-gray-400">Chargement...</div>
      ) : erreur ? (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">Erreur : {erreur}</div>
      ) : (
        /* ── Grille calendrier ────────────────────────────────────────────────── */
        <div className="grid grid-cols-7 gap-2">

          {/* En-têtes des jours */}
          {jours.map((jour, i) => (
            <div
              key={i}
              onClick={() => deplacement && deplacerVers(deplacement, formatDate(jour))}
              className={`text-center text-xs font-medium py-2 px-1 rounded-lg transition-colors
                ${estAujourdhui(jour) ? 'bg-blue-600 text-white' : 'text-gray-500 bg-gray-100'}
                ${deplacement ? 'cursor-pointer hover:bg-blue-100 hover:text-blue-700 ring-2 ring-blue-200' : ''}
              `}
            >
              <div className="capitalize">{formatJour(jour)}</div>
            </div>
          ))}

          {/* Colonnes des tournées */}
          {jours.map((jour, i) => {
            const liste = tourneesduJour(jour)
            const estCible = !!deplacement

            return (
              <div
                key={i}
                onClick={() => estCible && deplacerVers(deplacement, formatDate(jour))}
                className={`min-h-32 rounded-xl border transition-colors p-1.5 flex flex-col gap-1.5
                  ${estAujourdhui(jour) ? 'border-blue-200 bg-blue-50/40' : 'border-gray-200 bg-white'}
                  ${estCible ? 'cursor-pointer hover:border-blue-400 hover:bg-blue-50' : ''}
                `}
              >
                {liste.length === 0 && (
                  <p className="text-xs text-gray-300 text-center mt-4">—</p>
                )}

                {liste.map(t => {
                  const c          = couleur(t)
                  const estSelec   = deplacement === t.id

                  return (
                    <div
                      key={t.id}
                      className={`rounded-lg border p-2 text-xs transition-all
                        ${c.bg} ${c.border} ${c.text}
                        ${estSelec ? 'ring-2 ring-offset-1 ring-blue-400 scale-[0.97]' : ''}
                      `}
                    >
                      {/* Camions */}
                      <p className="font-semibold truncate leading-tight">{t.tous_les_camions ?? t.immatriculation}</p>

                      {/* Lieu */}
                      <p className="truncate opacity-75 mt-0.5">{t.nom_site}</p>

                      {/* Chef + statut */}
                      <div className="flex items-center justify-between mt-1.5 gap-1">
                        <div className="flex items-center gap-1">
                          <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${c.dot} text-white`}>
                            {initiales(t.chef_bord_nom)}
                          </div>
                          <span className="truncate opacity-80" style={{ maxWidth: '60px' }}>{t.chef_bord_nom?.split(' ')[0]}</span>
                        </div>
                        <Badge statut={t.statut} />
                      </div>

                      {/* Bouton déplacer */}
                      <button
                        onClick={e => { e.stopPropagation(); setDeplacement(estSelec ? null : t.id) }}
                        className={`mt-1.5 w-full text-center text-[10px] py-0.5 rounded border transition-colors
                          ${estSelec
                            ? 'bg-blue-500 text-white border-blue-500'
                            : 'bg-white/60 border-current opacity-60 hover:opacity-100'
                          }`}
                      >
                        {estSelec ? '✓ Sélectionnée' : '📅 Déplacer'}
                      </button>
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
