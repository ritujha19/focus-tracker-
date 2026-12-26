import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useStore } from '../store'
import { Button, field } from './ui'

const swatch = 'h-11 w-11 shrink-0 cursor-pointer rounded-xl border border-line bg-bg p-1'

export default function CategoryManager() {
  const { categories, tasks, addCategory, updateCategory, deleteCategory } = useStore()
  const [name, setName] = useState('')
  const [color, setColor] = useState('#2F5BEA')

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {categories.map((c) => {
          const used = tasks.filter((t) => t.categoryId === c.id).length
          return (
            <li key={c.id} className="flex items-center gap-2">
              <input type="color" value={c.color} onChange={(e) => updateCategory(c.id, { color: e.target.value })} aria-label={`Colour for ${c.name}`} className={swatch} />
              <input value={c.name} onChange={(e) => updateCategory(c.id, { name: e.target.value })} aria-label="Category name" className={field} />
              {c.id === 'other'
                ? <span className="w-11 shrink-0" />
                : <button onClick={() => window.confirm(`Delete "${c.name}"? ${used} task${used === 1 ? '' : 's'} will move to Other.`) && deleteCategory(c.id)} aria-label={`Delete ${c.name}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-bg"><Trash2 size={16} /></button>}
            </li>
          )
        })}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); addCategory(name, color); setName('') }} className="flex items-center gap-2 border-t border-line pt-4">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="New category colour" className={swatch} />
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category" aria-label="New category name" className={field} />
        <Button type="submit">Add</Button>
      </form>
    </div>
  )
}
