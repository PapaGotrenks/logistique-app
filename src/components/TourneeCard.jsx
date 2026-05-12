import { useState } from 'react'
import { supabase } from '../supabaseClient'
import Badge from './Badge'

// Les étapes du workflow dans l'ordre
const WORKFLOW = ['en_attente', 'charge', 'en_cours', 'livre', 'retour']
const WORKFLOW_LABELS = {
  en_attente: 'En attente',
  charge:     'Chargé',
  en_cours:   'En cours',
  livre:      'Livré',
  retour:     'Retour',
}

// Génère les initiales d'un nom (ex: "Martin Dupont" → "MD")
function initiales(nom) {
  if (!nom) return '?'
  return nom.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
}

export default function TourneeCard({ tournee, onUpdate }) {
  const [loading, setLoading] = useState(false)

  // Passe la tournée à l'étape suivante du workflow
  async function avancerStatut() {
    const idx = WORKFLOW.indexOf(tournee.statut)
    if (idx === -1 || idx === WORKFLOW.length - 1) return // déjà à la fin

    const nouveauStatut = WORKFLOW[idx + 1]
    setLoading(true)

    const { error } = await supabase
      .from('tournees')
      .update({ statut: nouveauStatut })
      .eq('id', tournee.id)

    setLoading(false)

    if (error) {
      alert('Erreur lors de la mise à jour : ' + error.message)
    } else {
      onUpdate() // recharge la liste depuis Supabase
    }
  }

  // Calcul du pourcentage de livraison
  const pct = tournee.total_colis > 0
    ? Math.round((tournee.colis_livres / tournee.total_colis) * 100)
    : 0

  const idxStatut = WORKFLOW.indexOf(tournee.statut)
  const peutAvancer = idxStatut < WORKFLOW.length - 1

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 hover:border-gray-300 transition-colors">

      {/* En-tête : camion + statut */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-xl">
            🚚
          </div>
          <div>
            <p className="font-medium text-gray-900">{tournee.immatriculation}</p>
            <p className="text-xs text-gray-500">{tournee.capacite_kg / 1000}t de capacité</p>
          </div>
        </div>
        <Badge statut={tournee.statut} />
      </div>

      {/* Lieu de livraison */}
      <p className="text-sm text-gray-500 mb-3 flex items-center gap-1">
        📍 {tournee.nom_site} — {tournee.ville}
      </p>

      {/* Équipe */}
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {/* Chef de bord en bleu */}
        <div
          title={`${tournee.chef_bord_nom} (Chef de bord)`}
          className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center text-xs font-medium border-2 border-white ring-1 ring-blue-200"
        >
          {initiales(tournee.chef_bord_nom)}
        </div>

        {/* Équipiers en gris */}
        {(tournee.equipiers ?? []).map((eq, i) => (
          <div
            key={i}
            title={eq}
            className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center text-xs font-medium border-2 border-white"
          >
            {initiales(eq)}
          </div>
        ))}
      </div>

      {/* Barre de progression (visible si des colis sont enregistrés) */}
      {tournee.total_colis > 0 && (
        <div className="mb-3">
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>Colis livrés</span>
            <span>{tournee.colis_livres} / {tournee.total_colis}</span>
          </div>
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 rounded-full transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {/* Bouton avancer dans le workflow */}
      {peutAvancer && (
        <button
          onClick={avancerStatut}
          disabled={loading}
          className="w-full mt-1 py-1.5 px-3 text-sm bg-gray-50 hover:bg-blue-50 hover:text-blue-700 text-gray-600 rounded-lg border border-gray-200 hover:border-blue-200 transition-colors disabled:opacity-50"
        >
          {loading ? 'Mise à jour...' : `→ Passer à "${WORKFLOW_LABELS[WORKFLOW[idxStatut + 1]]}"`}
        </button>
      )}

    </div>
  )
}
