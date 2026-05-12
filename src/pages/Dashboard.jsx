import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import StatCard from '../components/StatCard'
import Badge from '../components/Badge'

export default function Dashboard() {
  const [tournees, setTournees] = useState([])
  const [loading, setLoading]   = useState(true)
  const [erreur, setErreur]     = useState(null)

  // Charge les tournées du jour depuis Supabase
  async function chargerDonnees() {
    setLoading(true)

    // On récupère toutes les tournées via la vue qu'on a créée en SQL
    const { data, error } = await supabase
      .from('vue_tournees_completes')
      .select('*')

    if (error) {
      setErreur(error.message)
    } else {
      setTournees(data ?? [])
    }

    setLoading(false)
  }

  // useEffect = se lance automatiquement quand la page s'affiche
  useEffect(() => {
    chargerDonnees()
  }, [])

  // Calcul des stats depuis les données reçues
  const stats = {
    en_attente: tournees.filter(t => t.statut === 'en_attente').length,
    en_cours:   tournees.filter(t => t.statut === 'en_cours').length,
    livre:      tournees.filter(t => t.statut === 'livre').length,
    retour:     tournees.filter(t => t.statut === 'retour').length,
  }

  if (loading) return (
    <div className="flex items-center justify-center py-20 text-gray-400">
      Chargement...
    </div>
  )

  if (erreur) return (
    <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">
      Erreur de connexion à Supabase : {erreur}
    </div>
  )

  return (
    <div>
      <h2 className="text-lg font-semibold text-gray-800 mb-4">Vue d'ensemble</h2>

      {/* Chiffres clés */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <StatCard label="En attente" valeur={stats.en_attente} couleur="yellow" />
        <StatCard label="En cours"   valeur={stats.en_cours}   couleur="blue"   />
        <StatCard label="Livrés"     valeur={stats.livre}      couleur="green"  />
        <StatCard label="Retours"    valeur={stats.retour}     couleur="red"    />
      </div>

      {/* Liste de toutes les tournées */}
      <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-3">
        Toutes les tournées
      </h3>

      {tournees.length === 0 ? (
        <p className="text-gray-400 text-sm py-8 text-center">
          Aucune tournée pour le moment.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {tournees.map(t => (
            <div
              key={t.id}
              className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4"
            >
              <span className="text-xl">🚚</span>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 truncate">
                  {t.immatriculation} → {t.nom_site}
                </p>
                <p className="text-xs text-gray-500">
                  Chef : {t.chef_bord_nom}
                  {t.total_colis > 0 && ` · ${t.colis_livres}/${t.total_colis} colis`}
                </p>
              </div>
              <Badge statut={t.statut} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
