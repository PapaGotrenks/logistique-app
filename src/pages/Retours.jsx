import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

const MOTIF_LABELS = {
  absence_client:  'Absence client',
  colis_endommage: 'Colis endommagé',
  erreur_adresse:  'Erreur adresse',
  refus_client:    'Refus client',
  acces_impossible:'Accès impossible',
  autre:           'Autre',
}

const MOTIF_COLORS = {
  absence_client:  'bg-yellow-100 text-yellow-800',
  colis_endommage: 'bg-red-100    text-red-800',
  erreur_adresse:  'bg-orange-100 text-orange-800',
  refus_client:    'bg-red-100    text-red-800',
  acces_impossible:'bg-purple-100 text-purple-800',
  autre:           'bg-gray-100   text-gray-800',
}

export default function Retours() {
  const [retours,  setRetours]  = useState([])
  const [loading,  setLoading]  = useState(true)
  const [erreur,   setErreur]   = useState(null)
  // Filtre par motif ('' = tous)
  const [filtre,   setFiltre]   = useState('')

  async function chargerRetours() {
    setLoading(true)

    const { data, error } = await supabase
      .from('retours')
      .select(`
        *,
        colis (reference, destinataire_nom, destinataire_adresse),
        tournees (
          immatriculation:camions(immatriculation),
          nom_site:lieux(nom_site)
        )
      `)
      .order('created_at', { ascending: false })

    if (error) {
      setErreur(error.message)
    } else {
      setRetours(data ?? [])
    }
    setLoading(false)
  }

  useEffect(() => { chargerRetours() }, [])

  // Marque un retour comme re-planifié
  async function marquerReplanifie(id) {
    await supabase
      .from('retours')
      .update({ replanifie: true })
      .eq('id', id)
    chargerRetours()
  }

  const retoursFiltres = filtre
    ? retours.filter(r => r.motif === filtre)
    : retours

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement...</div>
  if (erreur)  return <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">Erreur : {erreur}</div>

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-800">
          Retours
          {retours.length > 0 && (
            <span className="ml-2 text-sm font-normal text-red-500">
              {retours.filter(r => !r.replanifie).length} en attente
            </span>
          )}
        </h2>

        {/* Filtre par motif */}
        <select
          value={filtre}
          onChange={e => setFiltre(e.target.value)}
          className="text-sm border border-gray-200 rounded-lg px-3 py-1.5"
        >
          <option value="">Tous les motifs</option>
          {Object.entries(MOTIF_LABELS).map(([val, label]) => (
            <option key={val} value={val}>{label}</option>
          ))}
        </select>
      </div>

      {retoursFiltres.length === 0 ? (
        <p className="text-gray-400 text-sm py-12 text-center">
          {filtre ? 'Aucun retour pour ce motif.' : 'Aucun retour enregistré. Bonne nouvelle !'}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {retoursFiltres.map(r => (
            <div
              key={r.id}
              className={`bg-white rounded-xl border p-4 flex items-start gap-4 ${
                r.replanifie ? 'border-green-200 opacity-60' : 'border-gray-200'
              }`}
            >
              <span className="text-2xl mt-0.5">📦</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <p className="font-medium text-gray-900">{r.colis?.reference}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${MOTIF_COLORS[r.motif] ?? 'bg-gray-100 text-gray-800'}`}>
                    {MOTIF_LABELS[r.motif] ?? r.motif}
                  </span>
                  {r.replanifie && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                      Re-planifié ✓
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-600 truncate">{r.colis?.destinataire_nom}</p>
                <p className="text-xs text-gray-400 truncate">{r.colis?.destinataire_adresse}</p>
                {r.note && (
                  <p className="text-xs text-gray-500 mt-1 italic">"{r.note}"</p>
                )}
              </div>
              {!r.replanifie && (
                <button
                  onClick={() => marquerReplanifie(r.id)}
                  className="text-xs text-blue-600 hover:text-blue-800 border border-blue-200 hover:border-blue-400 px-2 py-1 rounded-lg whitespace-nowrap transition-colors"
                >
                  Re-planifier
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
