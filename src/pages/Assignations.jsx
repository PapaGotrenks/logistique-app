import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import TourneeCard from '../components/TourneeCard'

// Formulaire vide par défaut
const FORM_VIDE = {
  lieu_id:      '',
  camion_id:    '',
  chef_bord_id: '',
  date_tournee: new Date().toISOString().slice(0, 10),
  equipiers:    [],
}

export default function Assignations() {
  const [tournees,      setTournees]      = useState([])
  const [lieux,         setLieux]         = useState([])
  const [camions,       setCamions]       = useState([])
  const [utilisateurs,  setUtilisateurs]  = useState([])
  const [loading,       setLoading]       = useState(true)
  const [erreur,        setErreur]        = useState(null)

  // modal : null = fermé | 'creer' = nouveau | objet tournée = modification
  const [modal,  setModal]  = useState(null)
  const [form,   setForm]   = useState(FORM_VIDE)
  const [saving, setSaving] = useState(false)

  // ── Chargement des données ──────────────────────────────────────────────────
  async function chargerDonnees() {
    setLoading(true)
    const [resTournees, resLieux, resCamions, resUtilisateurs] = await Promise.all([
      supabase.from('vue_tournees_completes').select('*'),
      supabase.from('lieux').select('*').eq('statut', 'actif').order('nom_site'),
      supabase.from('camions').select('*').neq('etat', 'maintenance').order('immatriculation'),
      supabase.from('utilisateurs').select('*').eq('actif', true).order('nom'),
    ])
    if (resTournees.error) { setErreur(resTournees.error.message); setLoading(false); return }
    setTournees(resTournees.data ?? [])
    setLieux(resLieux.data ?? [])
    setCamions(resCamions.data ?? [])
    setUtilisateurs(resUtilisateurs.data ?? [])
    setLoading(false)
  }

  useEffect(() => { chargerDonnees() }, [])

  // ── Ouvrir le modal CRÉER ───────────────────────────────────────────────────
  function ouvrirCreer() {
    setForm(FORM_VIDE)
    setModal('creer')
  }

  // ── Ouvrir le modal MODIFIER (pré-rempli avec les données de la tournée) ────
  async function ouvrirModifier(tournee) {
    // On récupère les équipiers actuels de cette tournée
    const { data: eqs } = await supabase
      .from('equipiers_tournee')
      .select('utilisateur_id')
      .eq('tournee_id', tournee.id)

    // On récupère les IDs du camion et du lieu depuis la vue
    const { data: t } = await supabase
      .from('tournees')
      .select('lieu_id, camion_id, chef_bord_id, date_tournee')
      .eq('id', tournee.id)
      .single()

    setForm({
      lieu_id:      t.lieu_id,
      camion_id:    t.camion_id,
      chef_bord_id: t.chef_bord_id,
      date_tournee: t.date_tournee,
      equipiers:    (eqs ?? []).map(e => e.utilisateur_id),
    })
    // On stocke l'objet tournée complet pour avoir son id lors de la sauvegarde
    setModal(tournee)
  }

  // ── Vérification de disponibilité ──────────────────────────────────────────
  // Retourne true si le camion est déjà réservé ce jour-là (sur une autre tournée)
  async function camionDejaReserve(camionId, date, tourneeIdExclure = null) {
    let query = supabase
      .from('tournees')
      .select('id')
      .eq('camion_id', camionId)
      .eq('date_tournee', date)
      .not('statut', 'eq', 'retour') // les tournées terminées ne bloquent pas

    // En mode modification, on exclut la tournée actuelle de la vérification
    if (tourneeIdExclure) query = query.neq('id', tourneeIdExclure)

    const { data } = await query
    return (data ?? []).length > 0
  }

  // ── Sauvegarde (INSERT ou UPDATE selon le mode) ─────────────────────────────
  async function sauvegarder() {
    if (!form.lieu_id || !form.camion_id || !form.chef_bord_id || !form.date_tournee) {
      alert('Remplis tous les champs obligatoires.')
      return
    }

    setSaving(true)

    // Vérification de disponibilité du camion
    const tourneeIdExclure = modal !== 'creer' ? modal.id : null
    const dejaReserve = await camionDejaReserve(form.camion_id, form.date_tournee, tourneeIdExclure)

    if (dejaReserve) {
      const camion = camions.find(c => c.id === form.camion_id)
      alert(`🚫 Ce camion (${camion?.immatriculation}) est déjà en mission le ${form.date_tournee} !\nChoisis un autre camion ou une autre date.`)
      setSaving(false)
      return
    }

    const payload = {
      lieu_id:      form.lieu_id,
      camion_id:    form.camion_id,
      chef_bord_id: form.chef_bord_id,
      date_tournee: form.date_tournee,
    }

    let tourneeId

    if (modal === 'creer') {
      // ── MODE CRÉATION : INSERT ──────────────────────────────────────────────
      const { data: nouvelle, error } = await supabase
        .from('tournees')
        .insert({ ...payload, statut: 'en_attente' })
        .select()
        .single()

      if (error) { alert('Erreur création : ' + error.message); setSaving(false); return }
      tourneeId = nouvelle.id

    } else {
      // ── MODE MODIFICATION : UPDATE ──────────────────────────────────────────
      const { error } = await supabase
        .from('tournees')
        .update(payload)
        .eq('id', modal.id)

      if (error) { alert('Erreur modification : ' + error.message); setSaving(false); return }
      tourneeId = modal.id

      // Supprime les anciens équipiers avant de réinsérer les nouveaux
      await supabase.from('equipiers_tournee').delete().eq('tournee_id', tourneeId)
    }

    // Insère les équipiers sélectionnés
    if (form.equipiers.length > 0) {
      const lignes = form.equipiers.map(uid => ({
        tournee_id:     tourneeId,
        utilisateur_id: uid,
      }))
      const { error: errEq } = await supabase.from('equipiers_tournee').insert(lignes)
      if (errEq) alert('Tournée sauvegardée mais erreur équipiers : ' + errEq.message)
    }

    setSaving(false)
    setModal(null)
    setForm(FORM_VIDE)
    chargerDonnees()
  }

  function toggleEquipier(id) {
    setForm(f => ({
      ...f,
      equipiers: f.equipiers.includes(id)
        ? f.equipiers.filter(e => e !== id)
        : [...f.equipiers, id]
    }))
  }

  const chefs    = utilisateurs.filter(u => u.role === 'chef_bord')
  const equipiers = utilisateurs.filter(u => u.role === 'equipier')
  const estModification = modal && modal !== 'creer'

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement...</div>
  if (erreur)  return <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">Erreur : {erreur}</div>

  return (
    <div>
      {/* En-tête */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-800">
          Assignations
          <span className="ml-2 text-sm font-normal text-gray-400">{tournees.length} tournée{tournees.length > 1 ? 's' : ''}</span>
        </h2>
        <button
          onClick={ouvrirCreer}
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
        >
          + Nouvelle tournée
        </button>
      </div>

      {/* Grille de cartes */}
      {tournees.length === 0 ? (
        <p className="text-gray-400 text-sm py-12 text-center">Aucune tournée. Crée-en une avec le bouton ci-dessus !</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {tournees.map(t => (
            <TourneeCard
              key={t.id}
              tournee={t}
              onUpdate={chargerDonnees}
              onModifier={ouvrirModifier}  // ← on passe la fonction au composant enfant
            />
          ))}
        </div>
      )}

      {/* ── MODAL CRÉER / MODIFIER ─────────────────────────────────────────── */}
      {modal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl max-h-[90vh] overflow-y-auto">

            {/* Titre du modal */}
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-semibold text-gray-900">
                {estModification ? '📝 Modifier la tournée' : '➕ Nouvelle tournée'}
              </h3>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
            </div>

            {/* Bannière info en mode modification */}
            {estModification && (
              <div className="bg-blue-50 border border-blue-200 text-blue-700 text-xs rounded-lg px-3 py-2 mb-4">
                Tu modifies la tournée <strong>{modal.immatriculation} → {modal.nom_site}</strong>.
                Les champs sont pré-remplis avec les valeurs actuelles.
              </div>
            )}

            {/* Lieu */}
            <div className="mb-4">
              <label className="block text-sm text-gray-600 mb-1">Lieu de livraison *</label>
              <select value={form.lieu_id} onChange={e => setForm(f => ({ ...f, lieu_id: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm">
                <option value="">— Choisir un lieu —</option>
                {lieux.map(l => <option key={l.id} value={l.id}>{l.nom_site} — {l.ville}</option>)}
              </select>
            </div>

            {/* Camion + Date */}
            <div className="flex gap-3 mb-4">
              <div className="flex-1">
                <label className="block text-sm text-gray-600 mb-1">Camion *</label>
                <select value={form.camion_id} onChange={e => setForm(f => ({ ...f, camion_id: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm">
                  <option value="">— Camion —</option>
                  {camions.map(c => <option key={c.id} value={c.id}>{c.immatriculation} ({c.capacite_kg / 1000}t)</option>)}
                </select>
              </div>
              <div className="flex-1">
                <label className="block text-sm text-gray-600 mb-1">Date *</label>
                <input type="date" value={form.date_tournee} onChange={e => setForm(f => ({ ...f, date_tournee: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>

            {/* Chef de bord */}
            <div className="mb-4">
              <label className="block text-sm text-gray-600 mb-1">Chef de bord *</label>
              <select value={form.chef_bord_id} onChange={e => setForm(f => ({ ...f, chef_bord_id: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm">
                <option value="">— Choisir un chef —</option>
                {chefs.map(u => <option key={u.id} value={u.id}>{u.prenom} {u.nom}</option>)}
              </select>
            </div>

            {/* Équipiers */}
            <div className="mb-6">
              <label className="block text-sm text-gray-600 mb-2">
                Équipiers <span className="text-gray-400">({form.equipiers.length} sélectionné{form.equipiers.length > 1 ? 's' : ''})</span>
              </label>
              <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-40 overflow-y-auto">
                {equipiers.map(u => (
                  <label key={u.id} className="flex items-center gap-3 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                    <input type="checkbox" checked={form.equipiers.includes(u.id)} onChange={() => toggleEquipier(u.id)} className="rounded" />
                    <span className="text-sm">{u.prenom} {u.nom}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Boutons */}
            <div className="flex gap-3 justify-end">
              <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 border border-gray-200 rounded-lg hover:bg-gray-50">
                Annuler
              </button>
              <button
                onClick={sauvegarder}
                disabled={saving}
                className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50"
              >
                {saving ? 'Sauvegarde...' : estModification ? '💾 Sauvegarder les modifications' : '➕ Créer la tournée'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
