import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import TourneeCard from '../components/TourneeCard'

export default function Assignations() {
  const [tournees,     setTournees]     = useState([])
  const [lieux,        setLieux]        = useState([])
  const [camions,      setCamions]      = useState([])
  const [utilisateurs, setUtilisateurs] = useState([])
  const [loading,      setLoading]      = useState(true)
  const [erreur,       setErreur]       = useState(null)
  const [modalOuvert,  setModalOuvert]  = useState(false)

  // Champs du formulaire de création
  const [form, setForm] = useState({
    lieu_id:      '',
    camion_id:    '',
    chef_bord_id: '',
    date_tournee: new Date().toISOString().slice(0, 10), // aujourd'hui
    equipiers:    [], // tableau des IDs des équipiers sélectionnés
  })

  // Charge toutes les données nécessaires
  async function chargerDonnees() {
    setLoading(true)

    // On lance 4 requêtes en parallèle pour aller plus vite
    const [resTournees, resLieux, resCamions, resUtilisateurs] = await Promise.all([
      supabase.from('vue_tournees_completes').select('*'),
      supabase.from('lieux').select('*').eq('statut', 'actif'),
      supabase.from('camions').select('*').neq('etat', 'maintenance'),
      supabase.from('utilisateurs').select('*').eq('actif', true),
    ])

    if (resTournees.error) { setErreur(resTournees.error.message); setLoading(false); return }

    setTournees(resTournees.data ?? [])
    setLieux(resLieux.data ?? [])
    setCamions(resCamions.data ?? [])
    setUtilisateurs(resUtilisateurs.data ?? [])
    setLoading(false)
  }

  useEffect(() => { chargerDonnees() }, [])

  // Gère la sélection/désélection des équipiers dans le formulaire
  function toggleEquipier(id) {
    setForm(f => ({
      ...f,
      equipiers: f.equipiers.includes(id)
        ? f.equipiers.filter(e => e !== id)
        : [...f.equipiers, id]
    }))
  }

  // Crée une nouvelle tournée dans Supabase
  async function creerTournee() {
    if (!form.lieu_id || !form.camion_id || !form.chef_bord_id || !form.date_tournee) {
      alert('Remplis tous les champs obligatoires.')
      return
    }

    // 1. Insère la tournée principale
    const { data: nouvelleTournee, error: errTournee } = await supabase
      .from('tournees')
      .insert({
        lieu_id:      form.lieu_id,
        camion_id:    form.camion_id,
        chef_bord_id: form.chef_bord_id,
        date_tournee: form.date_tournee,
        statut:       'en_attente',
      })
      .select()
      .single() // on veut un seul objet en retour

    if (errTournee) { alert('Erreur : ' + errTournee.message); return }

    // 2. Si des équipiers sont sélectionnés, on les insère dans la table de liaison
    if (form.equipiers.length > 0) {
      const lignes = form.equipiers.map(uid => ({
        tournee_id:     nouvelleTournee.id,
        utilisateur_id: uid,
      }))

      const { error: errEq } = await supabase
        .from('equipiers_tournee')
        .insert(lignes)

      if (errEq) { alert('Tournée créée mais erreur équipiers : ' + errEq.message) }
    }

    // 3. Ferme le modal, reset le formulaire, recharge
    setModalOuvert(false)
    setForm({ lieu_id:'', camion_id:'', chef_bord_id:'', date_tournee: new Date().toISOString().slice(0,10), equipiers:[] })
    chargerDonnees()
  }

  const chefs    = utilisateurs.filter(u => u.role === 'chef_bord')
  const equipiers = utilisateurs.filter(u => u.role === 'equipier')

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement...</div>
  if (erreur)  return <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">Erreur : {erreur}</div>

  return (
    <div>
      {/* En-tête */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-800">Assignations</h2>
        <button
          onClick={() => setModalOuvert(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
        >
          + Nouvelle tournée
        </button>
      </div>

      {/* Grille de cartes */}
      {tournees.length === 0 ? (
        <p className="text-gray-400 text-sm py-12 text-center">
          Aucune tournée. Crée-en une avec le bouton ci-dessus !
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {tournees.map(t => (
            <TourneeCard key={t.id} tournee={t} onUpdate={chargerDonnees} />
          ))}
        </div>
      )}

      {/* Modal de création */}
      {modalOuvert && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <h3 className="text-base font-semibold text-gray-900 mb-5">Nouvelle tournée</h3>

            {/* Lieu */}
            <div className="mb-4">
              <label className="block text-sm text-gray-600 mb-1">Lieu de livraison *</label>
              <select
                value={form.lieu_id}
                onChange={e => setForm(f => ({ ...f, lieu_id: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              >
                <option value="">— Choisir un lieu —</option>
                {lieux.map(l => (
                  <option key={l.id} value={l.id}>{l.nom_site} — {l.ville}</option>
                ))}
              </select>
            </div>

            {/* Camion + Date sur la même ligne */}
            <div className="flex gap-3 mb-4">
              <div className="flex-1">
                <label className="block text-sm text-gray-600 mb-1">Camion *</label>
                <select
                  value={form.camion_id}
                  onChange={e => setForm(f => ({ ...f, camion_id: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">— Camion —</option>
                  {camions.map(c => (
                    <option key={c.id} value={c.id}>{c.immatriculation} ({c.capacite_kg/1000}t)</option>
                  ))}
                </select>
              </div>
              <div className="flex-1">
                <label className="block text-sm text-gray-600 mb-1">Date *</label>
                <input
                  type="date"
                  value={form.date_tournee}
                  onChange={e => setForm(f => ({ ...f, date_tournee: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Chef de bord */}
            <div className="mb-4">
              <label className="block text-sm text-gray-600 mb-1">Chef de bord *</label>
              <select
                value={form.chef_bord_id}
                onChange={e => setForm(f => ({ ...f, chef_bord_id: e.target.value }))}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              >
                <option value="">— Choisir un chef —</option>
                {chefs.map(u => (
                  <option key={u.id} value={u.id}>{u.prenom} {u.nom}</option>
                ))}
              </select>
            </div>

            {/* Équipiers (sélection multiple) */}
            <div className="mb-6">
              <label className="block text-sm text-gray-600 mb-2">Équipiers</label>
              <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-36 overflow-y-auto">
                {equipiers.map(u => (
                  <label key={u.id} className="flex items-center gap-3 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.equipiers.includes(u.id)}
                      onChange={() => toggleEquipier(u.id)}
                      className="rounded"
                    />
                    <span className="text-sm">{u.prenom} {u.nom}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Boutons */}
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setModalOuvert(false)}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 border border-gray-200 rounded-lg"
              >
                Annuler
              </button>
              <button
                onClick={creerTournee}
                className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
              >
                Créer la tournée
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
