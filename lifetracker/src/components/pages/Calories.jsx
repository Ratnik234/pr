import { useState, useEffect, useCallback } from 'react'
import { Plus, Flame, Beef, Droplet, Wheat, Search, Trash2, Camera, Loader2 } from 'lucide-react'
import {
  addEntry, deleteEntry, getCaloriesByDate, getDayTotals,
  getSettings, todayStr,
} from '../../utils/storage'
import { useTranslation } from 'react-i18next'


// Той самий бекенд, що й у utils/storage.js
const API_URL = 'https://pr-ten-rust.vercel.app'

// Стискаємо фото до 1024px, щоб запит був малим (ліміт Vercel ~4.5 МБ)
async function fileToBase64(file, maxSide = 1024) {
  const img = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]
}

// Helper for classes
function clsx(...args) { return args.filter(Boolean).join(' ') }

// ─── MacroCard ────────────────────────────────────────────────────────────────
function MacroCard({ label, value, target, unit, Icon, colorClass, gradientClass, delay }) {
  const pct = target > 0 ? Math.min(Math.round((value / target) * 100), 100) : 0
  return (
    <div className={clsx("glass-card p-5 flex flex-col gap-4 anim-up", delay)}>
      <div className="flex justify-between items-start">
        <div className={clsx("w-10 h-10 rounded-[12px] flex items-center justify-center text-white", gradientClass)} style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}>
          <Icon size={20} />
        </div>
        <span className="text-[12px] font-bold px-2 py-1 rounded-lg" style={{ background: `${colorClass}20`, color: colorClass }}>
          {pct}%
        </span>
      </div>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-widest mb-1" style={{ color: 'var(--t-3)' }}>{label}</p>
        <div className="flex items-end gap-1.5 mb-1">
          <span className="text-2xl font-bold leading-none tracking-tight" style={{ color: 'var(--t-1)' }}>{value}</span>
          <span className="text-[13px] font-medium mb-0.5" style={{ color: 'var(--t-3)' }}>/ {target} {unit}</span>
        </div>
        <div className="progress-track mt-4" style={{ height: 4 }}>
          <div className="progress-fill" style={{ width: `${pct}%`, height: '100%', background: colorClass }} />
        </div>
      </div>
    </div>
  )
}

// ─── AddFoodModal ─────────────────────────────────────────────────────────────
function AddFoodModal({ onClose, onAdd, t }) {
  const [form, setForm] = useState({ name: '', calories: '', protein: '', fat: '', carbs: '' })
  const [error, setError] = useState('')
  const [scanning, setScanning] = useState(false)

  async function handlePhoto(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setScanning(true)
    setError('')
    try {
      const image = await fileToBase64(file)
      const res = await fetch(`${API_URL}/api/analyze-food`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image, mediaType: 'image/jpeg' }),
      })
      const data = await res.json()
      if (data.error === 'not_food') {
        setError(t('calories.notFood', 'No food found in the photo'))
        return
      }
      if (!res.ok || data.error) throw new Error(data.detail ? `${data.error}: ${data.detail}` : `${data.error || 'fail'} (${res.status})`)
      setForm({
        name: data.name || '',
        calories: String(Math.round(Number(data.calories) || 0)),
        protein: String(Math.round(Number(data.protein) || 0)),
        fat: String(Math.round(Number(data.fat) || 0)),
        carbs: String(Math.round(Number(data.carbs) || 0)),
      })
    } catch (err) {
      setError(`${t('calories.scanFailed', 'Could not recognize the food')} [${err.message}]`)
    } finally {
      setScanning(false)
      e.target.value = ''
    }
  }

  function handle(field, val) {
    setForm(f => ({ ...f, [field]: val }))
    setError('')
  }

  function submit() {
    if (!form.name.trim()) { setError(t('calories.enterMealName', 'Enter meal name')); return }
    onAdd({
      name: form.name.trim(),
      calories: Number(form.calories) || 0,
      protein: Number(form.protein) || 0,
      fat: Number(form.fat) || 0,
      carbs: Number(form.carbs) || 0,
    })
    onClose()
  }

  const fields = [
    { id: 'name', labelKey: 'calories.foodName', type: 'text', placeholderKey: 'calories.foodNamePlaceholder' },
    { id: 'calories', labelKey: 'calories.calories', type: 'number', placeholder: 'kcal' },
    { id: 'protein', labelKey: 'calories.protein', type: 'number', placeholder: 'g' },
    { id: 'fat', labelKey: 'calories.fat', type: 'number', placeholder: 'g' },
    { id: 'carbs', labelKey: 'calories.carbs', type: 'number', placeholder: 'g' },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}>
      <div className="glass-card p-6 w-full max-w-md anim-up" style={{ border: '1px solid var(--border)' }}>
        <h3 className="text-lg font-bold mb-5" style={{ color: 'var(--t-1)' }}>{t('calories.addFoodEntry', 'Add Food Entry')}</h3>

        <label
          className="flex items-center justify-center gap-2 w-full py-3 mb-4 rounded-xl text-[13px] font-semibold btn-primary cursor-pointer"
          style={{ opacity: scanning ? 0.7 : 1 }}
        >
          {scanning ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
          {scanning ? t('calories.scanning', 'Analyzing...') : t('calories.scanPhoto', 'Take a photo of food')}
          <input type="file" accept="image/*" capture="environment" hidden onChange={handlePhoto} disabled={scanning} />
        </label>

        <div className="space-y-3">
          {fields.map(({ id, labelKey, type, placeholder, placeholderKey }) => (
            <div key={id}>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--t-3)' }}>
                {t(labelKey)}
              </label>
              <input
                id={`food-input-${id}`}
                type={type}
                placeholder={placeholderKey ? t(placeholderKey) : placeholder}
                value={form[id]}
                onChange={e => handle(id, e.target.value)}
                onKeyDown={e => e.key === 'Enter' && submit()}
                className="w-full rounded-xl px-3 py-2.5 text-[14px] outline-none transition-colors focus:ring-1"
                style={{
                  background: 'var(--bg-raised)',
                  border: '1px solid var(--border)',
                  color: 'var(--t-1)',
                  '--tw-ring-color': 'rgba(124,58,237,0.45)',
                }}
              />
            </div>
          ))}
        </div>

        {error && <p className="text-red-400 text-[12px] mt-3">{error}</p>}

        <div className="flex gap-3 mt-6">
          <button
            id="add-food-cancel"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-[13px] font-semibold transition-colors"
            style={{ background: 'var(--bg-hover)', color: 'var(--t-2)', border: '1px solid var(--border)' }}
          >
            {t('calories.cancel', 'Cancel')}
          </button>
          <button
            id="add-food-submit"
            onClick={submit}
            className="flex-1 py-2.5 rounded-xl text-[13px] font-semibold btn-primary"
          >
            {t('calories.addFood', 'Add Food')}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── CaloriesPage ─────────────────────────────────────────────────────────────
export default function CaloriesPage() {
  const { t } = useTranslation()
  const today = todayStr()
  const [foods, setFoods] = useState([])
  const [totals, setTotals] = useState({ calories: 0, protein: 0, fat: 0, carbs: 0 })
  const [goals, setGoals] = useState({ calories: 2200, protein: 140, fat: 65, carbs: 250 })
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)

  // ─── Load from SQLite ───────────────────────────────────────────────────────
  const reload = useCallback(async () => {
    const [entries, dayTotals, s] = await Promise.all([
      getCaloriesByDate(today),
      getDayTotals(today),
      getSettings(),
    ])
    setFoods(entries)
    setTotals(dayTotals)
    if (s?.goals) setGoals(s.goals)
  }, [today])

  useEffect(() => { reload() }, [reload])

  // ─── Add food ───────────────────────────────────────────────────────────────
  async function handleAdd(entry) {
    await addEntry('calories', entry)
    reload()
  }

  // ─── Delete food ─────────────────────────────────────────────────────────────
  async function handleDelete(id) {
    await deleteEntry('calories', id)
    reload()
  }

  // ─── Filtered list ───────────────────────────────────────────────────────────
  const filtered = search
    ? foods.filter(f => f.name.toLowerCase().includes(search.toLowerCase()))
    : foods

  return (
    <main
      id="main-content"
      aria-label={t('calories.title', "Today's Calories")}
      className="flex-1 overflow-y-auto"
      style={{ minHeight: 0 }}
    >
      <div className="w-full px-6 lg:px-8 xl:px-10 2xl:px-12 py-8 space-y-8" style={{ paddingBottom: 'calc(6rem + 24px)' }}>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 anim-down">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-1" style={{ color: 'var(--t-1)' }}>{t('calories.title', "Today's Calories")}</h1>
            <p className="text-[14px]" style={{ color: 'var(--t-3)' }}>{t('calories.subtitle', 'Track your nutrition and macro goals.')}</p>
          </div>
          <button
            id="add-food-btn"
            onClick={() => setShowModal(true)}
            className="btn-primary flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-[13px] transition-transform hover:scale-105"
          >
            <Plus size={16} />
            {t('calories.addFood', 'Add Food')}
          </button>
        </div>

        {/* 4 Macro Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <MacroCard label={t('calories.calories', 'Calories')} value={totals.calories} target={goals.calories} unit={t('calories.kcal', 'kcal')} Icon={Flame} colorClass="#f97316" gradientClass="bg-gradient-to-br from-orange-400 to-pink-500" delay="anim-delay-1" />
          <MacroCard label={t('calories.protein', 'Protein')} value={totals.protein} target={goals.protein} unit="g" Icon={Beef} colorClass="#a78bfa" gradientClass="bg-gradient-to-br from-violet-500 to-indigo-600" delay="anim-delay-2" />
          <MacroCard label={t('calories.fat', 'Fat')} value={totals.fat} target={goals.fat} unit="g" Icon={Droplet} colorClass="#38bdf8" gradientClass="bg-gradient-to-br from-sky-400 to-blue-600" delay="anim-delay-3" />
          <MacroCard label={t('calories.carbs', 'Carbs')} value={totals.carbs} target={goals.carbs} unit="g" Icon={Wheat} colorClass="#34d399" gradientClass="bg-gradient-to-br from-emerald-400 to-teal-500" delay="anim-delay-4" />
        </div>

        {/* Food Log Table */}
        <div className="glass-card overflow-hidden anim-up anim-delay-5" style={{ padding: 0 }}>

          <div className="p-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
            <h2 className="text-lg font-bold tracking-tight" style={{ color: 'var(--t-1)' }}>{t('calories.foodLog', 'Food Log')}</h2>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--t-3)' }} />
              <input
                id="food-search"
                type="text"
                placeholder={t('calories.searchFood', 'Search food...')}
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full sm:w-64 border rounded-xl py-2 pl-9 pr-3 text-[13px] transition-colors"
                style={{ background: 'var(--bg-raised)', borderColor: 'var(--border)', color: 'var(--t-1)' }}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            {filtered.length === 0 ? (
              <div className="p-10 text-center" style={{ color: 'var(--t-3)' }}>
                <p className="text-[14px] font-medium">{t('calories.noFoods', 'No foods logged yet')}</p>
                <p className="text-[12px] mt-1">{t('calories.noFoodsHint', 'Click «Add Food» to log your first meal.')}</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="border-b" style={{ background: 'var(--bg-raised)', borderColor: 'var(--border)' }}>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--t-3)' }}>{t('calories.food', 'Food')}</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--t-3)' }}>{t('calories.calories', 'Calories')}</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-violet-400">{t('calories.protein', 'Protein')}</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-sky-400">{t('calories.fat', 'Fat')}</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-emerald-400">{t('calories.carbs', 'Carbs')}</th>
                    <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--t-3)' }}></th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {filtered.map(food => (
                    <tr key={food.id} className="transition-colors hover:bg-white/[0.03] group cursor-default">
                      <td className="px-5 py-4">
                        <p className="text-[14px] font-semibold transition-colors" style={{ color: 'var(--t-1)' }}>{food.name}</p>
                        <p className="text-[11px] mt-0.5 font-mono" style={{ color: 'var(--t-3)' }}>{food.date}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1 text-[13px] font-bold text-orange-400 bg-orange-400/10 px-2.5 py-1 rounded-md border border-orange-400/20">
                          {food.calories} {t('calories.kcal', 'kcal')}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-[13px] font-semibold" style={{ color: 'var(--t-2)' }}>{food.protein}g</td>
                      <td className="px-5 py-4 text-[13px] font-semibold" style={{ color: 'var(--t-2)' }}>{food.fat}g</td>
                      <td className="px-5 py-4 text-[13px] font-semibold" style={{ color: 'var(--t-2)' }}>{food.carbs}g</td>
                      <td className="px-5 py-4">
                        <button
                          id={`delete-food-${food.id}`}
                          onClick={() => handleDelete(food.id)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg hover:bg-red-500/10 text-red-400"
                          aria-label={`Delete ${food.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t flex justify-end" style={{ borderColor: 'var(--border)', background: 'var(--bg-raised)' }}>
            <div className="flex items-center gap-4 text-sm font-bold">
              <span style={{ color: 'var(--t-3)' }}>{t('calories.total', 'Total')}:</span>
              <span className="text-orange-400 text-base">{totals.calories} {t('calories.kcal', 'kcal')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <AddFoodModal
          t={t}
          onClose={() => setShowModal(false)}
          onAdd={handleAdd}
        />
      )}
    </main>
  )
}
