// Carte affichant un chiffre clé sur le dashboard
// Utilisation : <StatCard label="En cours" valeur={3} couleur="blue" />

const COULEURS = {
  blue:   'text-blue-600',
  green:  'text-green-600',
  yellow: 'text-yellow-600',
  red:    'text-red-600',
  gray:   'text-gray-600',
}

export default function StatCard({ label, valeur, couleur = 'gray' }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <p className="text-sm text-gray-500 mb-1">{label}</p>
      <p className={`text-3xl font-semibold ${COULEURS[couleur] ?? COULEURS.gray}`}>
        {valeur ?? '—'}
      </p>
    </div>
  )
}
