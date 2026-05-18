import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

// ─── Composant Modal réutilisable ────────────────────────────────────────────
function Modal({ titre, onClose, children }) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold text-gray-900">{titre}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

// ─── Composant bouton d'action ────────────────────────────────────────────────
function BtnAction({ onClick, couleur = 'gray', children }) {
  const styles = {
    gray:  'text-gray-600 hover:text-gray-800 border-gray-200 hover:border-gray-400',
    blue:  'text-blue-600 hover:text-blue-800 border-blue-200 hover:border-blue-400',
    red:   'text-red-600  hover:text-red-800  border-red-200  hover:border-red-400',
    green: 'text-green-600 hover:text-green-800 border-green-200 hover:border-green-400',
  }
  return (
    <button
      onClick={onClick}
      className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${styles[couleur]}`}
    >
      {children}
    </button>
  )
}

// ─── Champ de formulaire réutilisable ─────────────────────────────────────────
function Champ({ label, children }) {
  return (
    <div className="mb-4">
      <label className="block text-sm text-gray-600 mb-1">{label}</label>
      {children}
    </div>
  )
}

const inputCls = "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400"

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION UTILISATEURS
// ═══════════════════════════════════════════════════════════════════════════════
function SectionUtilisateurs() {
  const [liste,   setListe]   = useState([])
  const [loading, setLoading] = useState(true)
  const [modal,   setModal]   = useState(null) // null | 'creer' | {id, ...}
  const [form,    setForm]    = useState({ nom:'', prenom:'', email:'', telephone:'', role:'equipier', actif:true })

  async function charger() {
    setLoading(true)
    const { data } = await supabase.from('utilisateurs').select('*').order('nom')
    setListe(data ?? [])
    setLoading(false)
  }

  useEffect(() => { charger() }, [])

  function ouvrirCreer() {
    setForm({ nom:'', prenom:'', email:'', telephone:'', role:'equipier', actif:true })
    setModal('creer')
  }

  function ouvrirModifier(u) {
    setForm({ nom:u.nom, prenom:u.prenom, email:u.email, telephone:u.telephone??'', role:u.role, actif:u.actif })
    setModal(u)
  }

  async function sauvegarder() {
    if (!form.nom || !form.prenom || !form.email) { alert('Nom, prénom et email sont obligatoires.'); return }

    if (modal === 'creer') {
      const { error } = await supabase.from('utilisateurs').insert(form)
      if (error) { alert('Erreur : ' + error.message); return }
    } else {
      const { error } = await supabase.from('utilisateurs').update(form).eq('id', modal.id)
      if (error) { alert('Erreur : ' + error.message); return }
    }
    setModal(null)
    charger()
  }

  async function supprimer(id) {
    if (!confirm('Supprimer cet utilisateur ? Cette action est irréversible.')) return
    const { error } = await supabase.from('utilisateurs').delete().eq('id', id)
    if (error) alert('Impossible de supprimer : ' + error.message)
    else charger()
  }

  async function toggleActif(u) {
    await supabase.from('utilisateurs').update({ actif: !u.actif }).eq('id', u.id)
    charger()
  }

  const ROLE_STYLES = {
    chef_bord: 'bg-blue-100 text-blue-800',
    equipier:  'bg-gray-100 text-gray-700',
    admin:     'bg-purple-100 text-purple-800',
  }
  const ROLE_LABELS = { chef_bord:'Chef de bord', equipier:'Équipier', admin:'Admin' }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-medium text-gray-800">👥 Utilisateurs ({liste.length})</h3>
        <button onClick={ouvrirCreer} className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-3 py-1.5 rounded-lg transition-colors">
          + Ajouter
        </button>
      </div>

      {loading ? (
        <p className="text-gray-400 text-sm py-6 text-center">Chargement...</p>
      ) : (
        <div className="flex flex-col gap-2">
          {liste.map(u => (
            <div key={u.id} className={`bg-white rounded-xl border p-3 flex items-center gap-3 ${!u.actif ? 'opacity-50' : 'border-gray-200'}`}>
              {/* Avatar initiales */}
              <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center text-xs font-semibold shrink-0">
                {u.prenom?.[0]}{u.nom?.[0]}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{u.prenom} {u.nom}</p>
                <p className="text-xs text-gray-400 truncate">{u.email}</p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${ROLE_STYLES[u.role]}`}>
                {ROLE_LABELS[u.role]}
              </span>
              <div className="flex gap-1.5 shrink-0">
                <BtnAction onClick={() => ouvrirModifier(u)} couleur="blue">✏️</BtnAction>
                <BtnAction onClick={() => toggleActif(u)} couleur={u.actif ? 'gray' : 'green'}>
                  {u.actif ? 'Désactiver' : 'Réactiver'}
                </BtnAction>
                <BtnAction onClick={() => supprimer(u.id)} couleur="red">🗑️</BtnAction>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal créer / modifier */}
      {modal && (
        <Modal titre={modal === 'creer' ? 'Nouvel utilisateur' : 'Modifier l\'utilisateur'} onClose={() => setModal(null)}>
          <div className="flex gap-3">
            <Champ label="Prénom *">
              <input className={inputCls} value={form.prenom} onChange={e => setForm(f=>({...f, prenom:e.target.value}))} placeholder="Martin" />
            </Champ>
            <Champ label="Nom *">
              <input className={inputCls} value={form.nom} onChange={e => setForm(f=>({...f, nom:e.target.value}))} placeholder="Dupont" />
            </Champ>
          </div>
          <Champ label="Email *">
            <input className={inputCls} type="email" value={form.email} onChange={e => setForm(f=>({...f, email:e.target.value}))} placeholder="martin.dupont@société.fr" />
          </Champ>
          <Champ label="Téléphone">
            <input className={inputCls} value={form.telephone} onChange={e => setForm(f=>({...f, telephone:e.target.value}))} placeholder="06 12 34 56 78" />
          </Champ>
          <Champ label="Rôle">
            <select className={inputCls} value={form.role} onChange={e => setForm(f=>({...f, role:e.target.value}))}>
              <option value="equipier">Équipier</option>
              <option value="chef_bord">Chef de bord</option>
              <option value="admin">Admin</option>
            </select>
          </Champ>
          <Champ label="Statut">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.actif} onChange={e => setForm(f=>({...f, actif:e.target.checked}))} />
              <span className="text-sm text-gray-700">Compte actif</span>
            </label>
          </Champ>
          <div className="flex gap-3 justify-end mt-2">
            <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">Annuler</button>
            <button onClick={sauvegarder} className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg">Sauvegarder</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION CAMIONS
// ═══════════════════════════════════════════════════════════════════════════════
function SectionCamions() {
  const [liste,   setListe]   = useState([])
  const [loading, setLoading] = useState(true)
  const [modal,   setModal]   = useState(null)
  const [form,    setForm]    = useState({ immatriculation:'', capacite_kg:'', marque:'', modele:'', annee:'', etat:'disponible', notes:'' })

  async function charger() {
    setLoading(true)
    const { data } = await supabase.from('camions').select('*').order('immatriculation')
    setListe(data ?? [])
    setLoading(false)
  }

  useEffect(() => { charger() }, [])

  function ouvrirCreer() {
    setForm({ immatriculation:'', capacite_kg:'', marque:'', modele:'', annee:'', etat:'disponible', notes:'' })
    setModal('creer')
  }

  function ouvrirModifier(c) {
    setForm({ immatriculation:c.immatriculation, capacite_kg:c.capacite_kg, marque:c.marque??'', modele:c.modele??'', annee:c.annee??'', etat:c.etat, notes:c.notes??'' })
    setModal(c)
  }

  async function sauvegarder() {
    if (!form.immatriculation || !form.capacite_kg) { alert('Immatriculation et capacité sont obligatoires.'); return }
    const payload = { ...form, capacite_kg: parseInt(form.capacite_kg), annee: form.annee ? parseInt(form.annee) : null }

    if (modal === 'creer') {
      const { error } = await supabase.from('camions').insert(payload)
      if (error) { alert('Erreur : ' + error.message); return }
    } else {
      const { error } = await supabase.from('camions').update(payload).eq('id', modal.id)
      if (error) { alert('Erreur : ' + error.message); return }
    }
    setModal(null)
    charger()
  }

  async function supprimer(id) {
    if (!confirm('Supprimer ce camion ?')) return
    const { error } = await supabase.from('camions').delete().eq('id', id)
    if (error) alert('Impossible de supprimer : ' + error.message)
    else charger()
  }

  const ETAT_STYLES = {
    disponible:  'bg-green-100 text-green-800',
    charge:      'bg-blue-100  text-blue-800',
    en_route:    'bg-indigo-100 text-indigo-800',
    maintenance: 'bg-red-100   text-red-800',
  }
  const ETAT_LABELS = { disponible:'Disponible', charge:'Chargé', en_route:'En route', maintenance:'Maintenance' }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-medium text-gray-800">🚛 Camions ({liste.length})</h3>
        <button onClick={ouvrirCreer} className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-3 py-1.5 rounded-lg transition-colors">
          + Ajouter
        </button>
      </div>

      {loading ? (
        <p className="text-gray-400 text-sm py-6 text-center">Chargement...</p>
      ) : (
        <div className="flex flex-col gap-2">
          {liste.map(c => (
            <div key={c.id} className="bg-white rounded-xl border border-gray-200 p-3 flex items-center gap-3">
              <span className="text-2xl shrink-0">🚚</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900">{c.immatriculation}</p>
                <p className="text-xs text-gray-400">{c.marque} {c.modele} · {c.capacite_kg / 1000}t{c.annee ? ` · ${c.annee}` : ''}</p>
                {c.notes && <p className="text-xs text-amber-600 mt-0.5 truncate">⚠️ {c.notes}</p>}
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${ETAT_STYLES[c.etat]}`}>
                {ETAT_LABELS[c.etat]}
              </span>
              <div className="flex gap-1.5 shrink-0">
                <BtnAction onClick={() => ouvrirModifier(c)} couleur="blue">✏️</BtnAction>
                <BtnAction onClick={() => supprimer(c.id)} couleur="red">🗑️</BtnAction>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <Modal titre={modal === 'creer' ? 'Nouveau camion' : 'Modifier le camion'} onClose={() => setModal(null)}>
          <Champ label="Immatriculation *">
            <input className={inputCls} value={form.immatriculation} onChange={e => setForm(f=>({...f, immatriculation:e.target.value.toUpperCase()}))} placeholder="AA-123-BB" />
          </Champ>
          <div className="flex gap-3">
            <Champ label="Capacité (kg) *">
              <input className={inputCls} type="number" value={form.capacite_kg} onChange={e => setForm(f=>({...f, capacite_kg:e.target.value}))} placeholder="8000" />
            </Champ>
            <Champ label="Année">
              <input className={inputCls} type="number" value={form.annee} onChange={e => setForm(f=>({...f, annee:e.target.value}))} placeholder="2022" />
            </Champ>
          </div>
          <div className="flex gap-3">
            <Champ label="Marque">
              <input className={inputCls} value={form.marque} onChange={e => setForm(f=>({...f, marque:e.target.value}))} placeholder="Renault" />
            </Champ>
            <Champ label="Modèle">
              <input className={inputCls} value={form.modele} onChange={e => setForm(f=>({...f, modele:e.target.value}))} placeholder="T High" />
            </Champ>
          </div>
          <Champ label="État">
            <select className={inputCls} value={form.etat} onChange={e => setForm(f=>({...f, etat:e.target.value}))}>
              <option value="disponible">Disponible</option>
              <option value="charge">Chargé</option>
              <option value="en_route">En route</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </Champ>
          <Champ label="Notes (pannes, remarques...)">
            <textarea className={inputCls} rows={2} value={form.notes} onChange={e => setForm(f=>({...f, notes:e.target.value}))} placeholder="Ex: Hayon arrière à vérifier" />
          </Champ>
          <div className="flex gap-3 justify-end mt-2">
            <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">Annuler</button>
            <button onClick={sauvegarder} className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg">Sauvegarder</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION LIEUX
// ═══════════════════════════════════════════════════════════════════════════════
function SectionLieux() {
  const [liste,   setListe]   = useState([])
  const [loading, setLoading] = useState(true)
  const [modal,   setModal]   = useState(null)
  const [form,    setForm]    = useState({ nom_site:'', adresse:'', ville:'', code_postal:'', contact_nom:'', contact_telephone:'', statut:'actif', notes:'' })

  async function charger() {
    setLoading(true)
    const { data } = await supabase.from('lieux').select('*').order('nom_site')
    setListe(data ?? [])
    setLoading(false)
  }

  useEffect(() => { charger() }, [])

  function ouvrirCreer() {
    setForm({ nom_site:'', adresse:'', ville:'', code_postal:'', contact_nom:'', contact_telephone:'', statut:'actif', notes:'' })
    setModal('creer')
  }

  function ouvrirModifier(l) {
    setForm({ nom_site:l.nom_site, adresse:l.adresse, ville:l.ville, code_postal:l.code_postal??'', contact_nom:l.contact_nom??'', contact_telephone:l.contact_telephone??'', statut:l.statut, notes:l.notes??'' })
    setModal(l)
  }

  async function sauvegarder() {
    if (!form.nom_site || !form.adresse || !form.ville) { alert('Nom, adresse et ville sont obligatoires.'); return }

    if (modal === 'creer') {
      const { error } = await supabase.from('lieux').insert(form)
      if (error) { alert('Erreur : ' + error.message); return }
    } else {
      const { error } = await supabase.from('lieux').update(form).eq('id', modal.id)
      if (error) { alert('Erreur : ' + error.message); return }
    }
    setModal(null)
    charger()
  }

  async function supprimer(id) {
    if (!confirm('Supprimer ce lieu ? Attention si des tournées y sont liées.')) return
    const { error } = await supabase.from('lieux').delete().eq('id', id)
    if (error) alert('Impossible de supprimer (des tournées utilisent ce lieu) : ' + error.message)
    else charger()
  }

  const STATUT_STYLES = { actif:'bg-green-100 text-green-800', inactif:'bg-gray-100 text-gray-600', temporaire:'bg-yellow-100 text-yellow-800' }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-medium text-gray-800">📍 Lieux de livraison ({liste.length})</h3>
        <button onClick={ouvrirCreer} className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-3 py-1.5 rounded-lg transition-colors">
          + Ajouter
        </button>
      </div>

      {loading ? (
        <p className="text-gray-400 text-sm py-6 text-center">Chargement...</p>
      ) : (
        <div className="flex flex-col gap-2">
          {liste.map(l => (
            <div key={l.id} className="bg-white rounded-xl border border-gray-200 p-3 flex items-center gap-3">
              <span className="text-2xl shrink-0">🏭</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{l.nom_site}</p>
                <p className="text-xs text-gray-400 truncate">{l.adresse}, {l.ville} {l.code_postal}</p>
                {l.contact_nom && <p className="text-xs text-gray-400">Contact : {l.contact_nom} {l.contact_telephone}</p>}
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${STATUT_STYLES[l.statut]}`}>
                {l.statut}
              </span>
              <div className="flex gap-1.5 shrink-0">
                <BtnAction onClick={() => ouvrirModifier(l)} couleur="blue">✏️</BtnAction>
                <BtnAction onClick={() => supprimer(l.id)} couleur="red">🗑️</BtnAction>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <Modal titre={modal === 'creer' ? 'Nouveau lieu' : 'Modifier le lieu'} onClose={() => setModal(null)}>
          <Champ label="Nom du site *">
            <input className={inputCls} value={form.nom_site} onChange={e => setForm(f=>({...f, nom_site:e.target.value}))} placeholder="Entrepôt Central Marseille" />
          </Champ>
          <Champ label="Adresse *">
            <input className={inputCls} value={form.adresse} onChange={e => setForm(f=>({...f, adresse:e.target.value}))} placeholder="14 Rue des Dockers" />
          </Champ>
          <div className="flex gap-3">
            <Champ label="Ville *">
              <input className={inputCls} value={form.ville} onChange={e => setForm(f=>({...f, ville:e.target.value}))} placeholder="Marseille" />
            </Champ>
            <Champ label="Code postal">
              <input className={inputCls} value={form.code_postal} onChange={e => setForm(f=>({...f, code_postal:e.target.value}))} placeholder="13002" />
            </Champ>
          </div>
          <div className="flex gap-3">
            <Champ label="Contact sur place">
              <input className={inputCls} value={form.contact_nom} onChange={e => setForm(f=>({...f, contact_nom:e.target.value}))} placeholder="Jean Dupont" />
            </Champ>
            <Champ label="Téléphone contact">
              <input className={inputCls} value={form.contact_telephone} onChange={e => setForm(f=>({...f, contact_telephone:e.target.value}))} placeholder="06 12 34 56 78" />
            </Champ>
          </div>
          <Champ label="Statut">
            <select className={inputCls} value={form.statut} onChange={e => setForm(f=>({...f, statut:e.target.value}))}>
              <option value="actif">Actif</option>
              <option value="inactif">Inactif</option>
              <option value="temporaire">Temporaire</option>
            </select>
          </Champ>
          <Champ label="Notes (accès, codes, remarques...)">
            <textarea className={inputCls} rows={2} value={form.notes} onChange={e => setForm(f=>({...f, notes:e.target.value}))} placeholder="Ex: Portail B, code 1234, livraison avant 12h" />
          </Champ>
          <div className="flex gap-3 justify-end mt-2">
            <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50">Annuler</button>
            <button onClick={sauvegarder} className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg">Sauvegarder</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// PAGE ADMIN PRINCIPALE
// ═══════════════════════════════════════════════════════════════════════════════
export default function Admin() {
  const [section, setSection] = useState('utilisateurs')

  const SECTIONS = [
    { id: 'utilisateurs', label: '👥 Utilisateurs' },
    { id: 'camions',      label: '🚛 Camions'      },
    { id: 'lieux',        label: '📍 Lieux'         },
  ]

  return (
    <div>
      <div className="flex items-center gap-2 mb-6">
        <span className="text-2xl">⚙️</span>
        <h2 className="text-lg font-semibold text-gray-800">Administration</h2>
      </div>

      {/* Sous-navigation */}
      <div className="flex gap-2 mb-6 border-b border-gray-200">
        {SECTIONS.map(s => (
          <button
            key={s.id}
            onClick={() => setSection(s.id)}
            className={`px-4 py-2.5 text-sm transition-colors border-b-2 -mb-px ${
              section === s.id
                ? 'border-blue-600 text-blue-600 font-medium'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Contenu de la section active */}
      {section === 'utilisateurs' && <SectionUtilisateurs />}
      {section === 'camions'      && <SectionCamions />}
      {section === 'lieux'        && <SectionLieux />}
    </div>
  )
}
