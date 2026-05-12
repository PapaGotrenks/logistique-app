// Pastille colorée qui affiche le statut d'une tournée ou d'un colis
// Utilisation : <Badge statut="en_cours" />

const STYLES = {
  en_attente: 'bg-yellow-100 text-yellow-800',
  charge:     'bg-blue-100   text-blue-800',
  en_cours:   'bg-indigo-100 text-indigo-800',
  livre:      'bg-green-100  text-green-800',
  retour:     'bg-red-100    text-red-800',
  // Pour les camions
  disponible:  'bg-green-100  text-green-800',
  en_route:    'bg-indigo-100 text-indigo-800',
  maintenance: 'bg-red-100    text-red-800',
  // Pour les colis
  a_livrer:   'bg-yellow-100 text-yellow-800',
}

const LABELS = {
  en_attente:  'En attente',
  charge:      'Chargé',
  en_cours:    'En cours',
  livre:       'Livré',
  retour:      'Retour',
  disponible:  'Disponible',
  en_route:    'En route',
  maintenance: 'Maintenance',
  a_livrer:    'À livrer',
}

export default function Badge({ statut }) {
  const style = STYLES[statut] ?? 'bg-gray-100 text-gray-800'
  const label = LABELS[statut] ?? statut

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${style}`}>
      {label}
    </span>
  )
}
