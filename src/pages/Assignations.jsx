import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import TourneeCard from '../components/TourneeCard'

const FORM_VIDE = {
  lieu_id:      '',
  camions:      [], // tableau d'IDs (multi-camions)
  chef_bord_id: '',
  date_tournee: new Date().toISOString().slice(0, 10),
  equipiers:    [],
}

export default function Assignations() {
  const [tournees,     setTournees]     = useState([])
  const [lieux,        setLieux]        = useState([])
  const [camions,      setCamions]      = useState([])
  const [utilisateurs, setUtilisateurs] = useState([])
  const [loading,      setLoading]      = useState(true)
  const [erreur,       setErreur]       = useState(null)
  const [modal,        setModal]        = useState(null)
  const [form,         setForm]         = useState(FORM_VIDE)
  const [saving,       setSaving]       = useState(false)

  // ── Chargement ──────────────────────────────────────────────────────────────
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

  // ── Ouvrir modal CRÉER ──────────────────────────────────────────────────────
  function ouvrirCreer() {
    setForm(FORM_VIDE)
    setModal('creer')
  }

  // ── Ouvrir modal MODIFIER (pré-rempli) ─────────────────────────────────────
  async function ouvrirModifier(tournee) {
    const [{ data: eqs }, { data: cams }, { data: t }] = await Promise.all([
      supabase.from('equipiers_tournee').select('utilisateur_id').eq('tournee_id', tournee.id),
      supabase.from('tournee_camions').select('camion_id').eq('tournee_id', tournee.id),
      supabase.from('tournees').select('lieu_id, chef_bord_id, date_tournee').eq('id', tournee.id).single(),
    ])
    setForm({
      lieu_id:      t.lieu_id,
      camions:      (cams ?? []).map(c => c.camion_id),
      chef_bord_id: t.chef_bord_id,
      date_tournee: t.date_tournee,
      equipiers:    (eqs ?? []).map(e => e.utilisateur_id),
    })
    setModal(tournee)
  }

  // ── Vérification disponibilité camion ──────────────────────────────────────
  async function camionsDejaReserves(camionIds, date, excludeId = null) {
    const conflits = []
    for (const camionId of camionIds) {
      let q = supabase
        .from('tournee_camions')
        .select('tournee_id, tournees!inner(date_tournee, statut)')
        .eq('camion_id', camionId)
        .eq('tournees.date_tournee', date)
        .neq('tournees.statut', 'retour')
      if (excludeId) q = q.neq('tournee_id', excludeId)
      const { data } = await q
      if ((data ?? []).length > 0) {
        const cam = camions.find(c => c.id === camionId)
        conflits.push(cam?.immatriculation ?? camionId)
      }
    }
    return conflits
  }

  // ── Sauvegarde INSERT ou UPDATE ─────────────────────────────────────────────
  async function sauvegarder() {
    if (!form.lieu_id || form.camions.length === 0 || !form.chef_bord_id || !form.date_tournee) {
      alert('Remplis tous les champs obligatoires (au moins 1 camion).')
      return
    }
    setSaving(true)

    // Vérification disponibilité
    const excludeId = modal !== 'creer' ? modal.id : null
    const conflits  = await camionsDejaReserves(form.camions, form.date_tournee, excludeId)
    if (conflits.length > 0) {
      alert(`🚫 Ces camions sont déjà en mission le ${form.date_tournee} :\n${conflits.join(', ')}\n\nChoisis d'autres camions ou une autre date.`)
      setSaving(false)
      return
    }

    const payload = {
      lieu_id:      form.lieu_id,
      chef_bord_id: form.chef_bord_id,
      date_tournee: form.date_tournee,
    }

    let tourneeId

    if (modal === 'creer') {
      const { data: nouvelle, error } = await supabase
        .from('tournees')
        .insert({ ...payload, statut: 'en_attente' })
        .select().single()
      if (error) { alert('Erreur création : ' + error.message); setSaving(false); return }
      tourneeId = nouvelle.id
    } else {
      const { error } = await supabase.from('tournees').update(payload).eq('id', modal.id)
      if (error) { alert('Erreur modification : ' + error.message); setSaving(false); return }
      tourneeId = modal.id
      // Supprime les anciens camions et équipiers pour réinsérer
      await Promise.all([
        supabase.from('tournee_camions').delete().eq('tournee_id', tourneeId),
        supabase.from('equipiers_tournee').delete().eq('tournee_id', tourneeId),
      ])
    }

    // Insère les camions
    await supabase.from('tournee_camions').insert(
      form.camions.map(cid => ({ tournee_id: tourneeId, camion_id: cid }))
    )

    // Insère les équipiers
    if (form.equipiers.length > 0) {
      await supabase.from('equipiers_tournee').insert(
        form.equipiers.map(uid => ({ tournee_id: tourneeId, utilisateur_id: uid }))
      )
    }

    setSaving(false)
    setModal(null)
    setForm(FORM_VIDE)
    chargerDonnees()
  }

  function toggleItem(champ, id) {
    setForm(f => ({
      ...f,
      [champ]: f[champ].includes(id) ? f[champ].filter(x => x !== id) : [...f[champ], id]
    }))
  }

  const chefs     = utilisateurs.filter(u => u.role === 'chef_bord')
  const equipiers = utilisateurs.filter(u => u.role === 'equipier')
  const estModif  = modal && modal !== 'creer'

  if (loading) return <div className="text-center py-20 text-gray-400">Chargement...</div>
  if (erreur)  return <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">Erreur : {erreur}</div>

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-800">
          Assignations
          <span className="ml-2 text-sm font-normal text-gray-400">{tournees.length} tournée{tournees.length > 1 ? 's' : ''}</span>
        </h2>
        <button onClick={ouvrirCreer} className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
          + Nouvelle tournée
        </button>
      </div>

      {tournees.length === 0 ? (
        <p className="text-gray-400 text-sm py-12 text-center">Aucune tournée. Crée-en une avec le bouton ci-dessus !</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {tournees.map(t => (
            <TourneeCard key={t.id} tournee={t} onUpdate={chargerDonnees} onModifier={ouvrirModifier} />
          ))}
        </div>
      )}

      {/* ── MODAL ─────────────────────────────────────────────────────────── */}
      {modal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-semibold text-gray-900">
                {estModif ? '📝 Modifier la tournée' : '➕ Nouvelle tournée'}
              </h3>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
            </div>

            {estModif && (
              <div className="bg-blue-50 border border-blue-200 text-blue-700 text-xs rounded-lg px-3 py-2 mb-4">
                Modification de <strong>{modal.tous_les_camions} → {modal.nom_site}</strong>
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

            {/* Date */}
            <div className="mb-4">
              <label className="block text-sm text-gray-600 mb-1">Date *</label>
              <input type="date" value={form.date_tournee} onChange={e => setForm(f => ({ ...f, date_tournee: e.target.value }))} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
            </div>

            {/* Camions (multi-sélection) */}
            <div className="mb-4">
              <label className="block text-sm text-gray-600 mb-2">
                Camions * <span className="text-gray-400">({form.camions.length} sélectionné{form.camions.length > 1 ? 's' : ''})</span>
              </label>
              <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-36 overflow-y-auto">
                {camions.map(c => (
                  <label key={c.id} className="flex items-center gap-3 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                    <input type="checkbox" checked={form.camions.includes(c.id)} onChange={() => toggleItem('camions', c.id)} className="rounded" />
                    <span className="text-sm">{c.immatriculation}</span>
                    <span className="text-xs text-gray-400 ml-auto">{c.capacite_kg / 1000}t</span>
                  </label>
                ))}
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
              <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-36 overflow-y-auto">
                {equipiers.map(u => (
                  <label key={u.id} className="flex items-center gap-3 px-3 py-2 hover:bg-gray-50 cursor-pointer">
                    <input type="checkbox" checked={form.equipiers.includes(u.id)} onChange={() => toggleItem('equipiers', u.id)} className="rounded" />
                    <span className="text-sm">{u.prenom} {u.nom}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex gap-3 justify-end">
              <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">Annuler</button>
              <button onClick={sauvegarder} disabled={saving} className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-50">
                {saving ? 'Sauvegarde...' : estModif ? '💾 Sauvegarder' : '➕ Créer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
