import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import Badge from '../components/Badge'

const ETATS = ['disponible', 'charge', 'en_route', 'maintenance']
const ETAT_LABELS = {
  disponible:  'Disponible',
  charge:      'Chargé',
  en_route:    'En route',
  maintenance: 'Maintenance',
}

export default function Flotte() {
  const [camions,  setCamions]  = useState([])
  const [loading,  setLoading]  = useState(true)
  const [erreur,   setErreur]   = useState(null)

  async function chargerCamions() {
    setLoading(true)
    const { data, error } = await supabase
      .from('camions')
      .select('*')
      .order('immatriculation')

    if (error) setErreur(error.message)
    else setCamions(data ?? [])
    setLoading(false)
  }

  useEffect(() => { chargerCamions() }, [])

  // Change l'état d'un camion directement depuis la liste
  async function changerEtat(id, nouvelEtat) {
    await supabase
      .from('camions')
      .update({ etat: nouvelEtat })
      .eq('id', id)
    chargerCamions()
  }

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement...</div>
  if (erreur)  return <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">Erreur : {erreur}</div>

  // Stats rapides
  const dispo       = camions.filter(c => c.etat === 'disponible').length
  const enRoute     = camions.filter(c => c.etat === 'en_route').length
  const maintenance = camions.filter(c => c.etat === 'maintenance').length

  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-800 mb-4">Flotte ({camions.length} véhicules)</h2>

      {/* Stats rapides */}
      <div className="flex gap-3 mb-6 flex-wrap">
        <div className="bg-green-50 text-green-700 text-sm px-3 py-1.5 rounded-lg">
          {dispo} disponible{dispo > 1 ? 's' : ''}
        </div>
        <div className="bg-indigo-50 text-indigo-700 text-sm px-3 py-1.5 rounded-lg">
          {enRoute} en route
        </div>
        <div className="bg-red-50 text-red-700 text-sm px-3 py-1.5 rounded-lg">
          {maintenance} en maintenance
        </div>
      </div>

      {/* Liste des camions */}
      <div className="flex flex-col gap-3">
        {camions.map(c => (
          <div key={c.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4">
            <span className="text-2xl">🚛</span>
            <div className="flex-1">
              <p className="font-medium text-gray-900">{c.immatriculation}</p>
              <p className="text-xs text-gray-500">
                {c.marque} {c.modele} · {c.capacite_kg / 1000}t
                {c.annee && ` · ${c.annee}`}
              </p>
              {c.notes && (
                <p className="text-xs text-amber-600 mt-0.5">⚠️ {c.notes}</p>
              )}
            </div>

            {/* Menu déroulant pour changer l'état directement */}
            <select
              value={c.etat}
              onChange={e => changerEtat(c.id, e.target.value)}
              className="text-sm border border-gray-200 rounded-lg px-2 py-1"
            >
              {ETATS.map(e => (
                <option key={e} value={e}>{ETAT_LABELS[e]}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  )
}
