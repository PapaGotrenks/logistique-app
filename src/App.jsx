import Admin from './pages/Admin'
import { useState } from 'react'
import Dashboard     from './pages/Dashboard'
import Assignations  from './pages/Assignations'
import Retours       from './pages/Retours'
import Flotte        from './pages/Flotte'
import Planning from './pages/Planning'   // ← en haut avec les imports

{ id: 'planning', label: '📅 Planning' }  // ← dans le tableau TABS

// Les onglets de navigation
const TABS = [
  { id: 'dashboard',    label: '📊 Dashboard'    },
  { id: 'assignations', label: '🚚 Assignations'  },
  { id: 'retours',      label: '↩️ Retours'       },
  { id: 'flotte',       label: '🔧 Flotte'        },
  { id: 'admin',        label: '⚙️ Admin'         },
]

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard')

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Barre de navigation en haut */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex items-center gap-2 py-3 border-b border-gray-100">
            <span className="text-xl">🚛</span>
            <h1 className="font-semibold text-gray-800">LogiTrack</h1>
          </div>
          <nav className="flex gap-1 overflow-x-auto">
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3 text-sm whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-600 font-medium'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Contenu de la page active */}
      <main className="max-w-6xl mx-auto px-4 py-6">
        {activeTab === 'dashboard'    && <Dashboard    />}
        {activeTab === 'assignations' && <Assignations />}
        {activeTab === 'retours'      && <Retours      />}
        {activeTab === 'flotte'       && <Flotte       />}
	{activeTab === 'admin' && <Admin />}
	{activeTab === 'planning' && <Planning />}
      </main>

    </div>
  )
}
