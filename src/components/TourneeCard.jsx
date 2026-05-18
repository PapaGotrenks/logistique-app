import { useState } from 'react'
import { supabase } from '../supabaseClient'
import Badge from './Badge'

const WORKFLOW = ['en_attente', 'charge', 'en_cours', 'livre', 'retour']
const WORKFLOW_LABELS = {
  en_attente: 'En attente',
  charge:     'Chargé',
  en_cours:   'En cours',
  livre:      'Livré',
  retour:     'Retour',
}

function initiales(nom) {
  if (!nom) return '?'
  return nom.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
}

export default function TourneeCard({ tournee, onUpdate, onModifier }) {
  const [loading, setLoading] = useState(false)

  async function avancerStatut() {
    const idx = WORKFLOW.indexOf(tournee.statut)
    if (idx === -1 || idx === WORKFLOW.length - 1) return
    setLoading(true)
    const { error } = await supabase
      .from('tournees')
      .update({ statut: WORKFLOW[idx + 1] })
      .eq('id', tournee.id)
    setLoading(false)
    if (error) alert('Erreur : ' + error.message)
    else onUpdate()
  }

  async function supprimerTournee() {
    if (!confirm(`Supprimer la tournée vers ${tournee.nom_site} ?`)) return
    await supabase.from('equipiers_tournee').delete().eq('tournee_id', tournee.id)
    await supabase.from('tournee_camions').delete().eq('tournee_id', tournee.id)
    const { error } = await supabase.from('tournees').delete().eq('id', tournee.id)
    if (error) alert('Erreur suppression : ' + error.message)
    else onUpdate()
  }

  const pct         = tournee.total_colis > 0 ? Math.round((tournee.colis_livres / tournee.total_colis) * 100) : 0
  const idxStatut   = WORKFLOW.indexOf(tournee.statut)
  const peutAvancer = idxStatut < WORKFLOW.length - 1

  // Liste des camions : on utilise tous_les_camions si dispo, sinon immatriculation
  const camionsList = tournee.tous_les_camions ?? tournee.immatriculation ?? '—'
  const nbCamions   = tournee.nb_camions ?? 1

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 hover:border-gray-300 transition-colors">

      {/* En-tête */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-xl">
            🚚
          </div>
          <div>
            {/* Affiche tous les camions */}
            <p className="font-medium text-gray-900 text-sm leading-tight">{camionsList}</p>
            <p className="text-xs text-gray-400">
              {nbCamions} camion{nbCamions > 1 ? 's' : ''} · {tournee.date_tournee}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge statut={tournee.statut} />
          <button onClick={() => onModifier(tournee)} title="Modifier" className="text-gray-400 hover:text-blue-600 transition-colors text-lg">📝</button>
          <button onClick={supprimerTournee} title="Supprimer" className="text-gray-400 hover:text-red-500 transition-colors text-lg">🗑️</button>
        </div>
      </div>

      {/* Lieu */}
      <p className="text-sm text-gray-500 mb-3">📍 {tournee.nom_site} — {tournee.ville}</p>

      {/* Équipe */}
      <div className="flex items-center gap-2 mb-1 flex-wrap">
        <div title={`${tournee.chef_bord_nom} (Chef de bord)`} className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center text-xs font-medium ring-1 ring-blue-200">
          {initiales(tournee.chef_bord_nom)}
        </div>
        {(tournee.equipiers ?? []).map((eq, i) => (
          <div key={i} title={`${eq} (Équipier)`} className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center text-xs font-medium">
            {initiales(eq)}
          </div>
        ))}
      </div>
      <p className="text-xs text-gray-400 mb-3">
        Chef : {tournee.chef_bord_nom} · {(tournee.equipiers ?? []).length} équipier{(tournee.equipiers ?? []).length > 1 ? 's' : ''}
      </p>

      {/* Barre de progression */}
      {tournee.total_colis > 0 && (
        <div className="mb-3">
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>Colis livrés</span><span>{tournee.colis_livres} / {tournee.total_colis}</span>
          </div>
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {/* Workflow */}
      {peutAvancer && (
        <button onClick={avancerStatut} disabled={loading} className="w-full mt-1 py-1.5 px-3 text-sm bg-gray-50 hover:bg-blue-50 hover:text-blue-700 text-gray-600 rounded-lg border border-gray-200 hover:border-blue-200 transition-colors disabled:opacity-50">
          {loading ? 'Mise à jour...' : `→ Passer à "${WORKFLOW_LABELS[WORKFLOW[idxStatut + 1]]}"`}
        </button>
      )}
    </div>
  )
}
