import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { RefreshCw } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { regenerateImage } from '@/lib/voice/regenerate'
import { ARCHIVE_KEY, useArchiveImages } from '@/lib/voice/useArchive'
import { todayISO } from '@/lib/utils'

function mensaje(e: unknown): string {
  const status = (e as { response?: { status?: number } } | null)?.response?.status
  if (status === 402) return 'El servicio de imágenes se quedó sin crédito'
  if (status === 403) return 'Este hilo no genera imágenes'
  if (status === 429) return 'Demasiadas imágenes, intenta más tarde'
  if (status === 422) return 'No hay nada que dibujar en estas respuestas'
  if (status) return `No se pudo dibujar la imagen (error ${status})`
  return e instanceof Error ? e.message : 'No se pudo dibujar la imagen'
}

/** Imagen de hoy de un (momento, hilo) con el botón para (re)generarla. No aparece en hilos sin imágenes. */
export default function HiloImagen({ moment, hiloId, answers, enabled }: {
  moment: string
  hiloId: string
  answers: { questionId: string; body: string }[]
  /** false = el hilo no genera imágenes; sin el dato se muestra y el servidor decide */
  enabled?: boolean
}) {
  const { current } = useAuth()
  const userId = current?.id
  const qc = useQueryClient()
  const images = useArchiveImages(userId)
  const dibujar = useMutation({
    mutationFn: () => regenerateImage({ userId: userId!, moment, hiloId, answers }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: [ARCHIVE_KEY, userId] })
      toast.success('Imagen actualizada')
    },
    onError: e => toast.error(mensaje(e)),
  })

  if (enabled === false || !userId) return null

  const today = todayISO()
  const actual = images.find(i => i.day === today && i.moment === moment.toUpperCase() && i.hiloId === hiloId)

  return (
    <div className="mt-4 space-y-2">
      {actual && <img src={actual.url} alt={actual.description} className="w-full rounded-2xl border border-[#5588AA]/30" />}
      <button
        type="button"
        onClick={() => dibujar.mutate()}
        disabled={answers.length === 0 || dibujar.isPending}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#F0C030] py-3 text-[9px] font-bold uppercase tracking-[0.2em] text-[#F0C030] disabled:opacity-40 active:scale-95 transition-transform"
      >
        <RefreshCw size={13} className={dibujar.isPending ? 'animate-spin' : ''} />
        {dibujar.isPending ? 'Dibujando…' : actual ? 'Regenerar imagen' : 'Generar imagen'}
      </button>
    </div>
  )
}
