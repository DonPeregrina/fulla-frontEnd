import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Calculator } from 'lucide-react'
import { progressApi } from '@/services/progress'

function mensaje(e: unknown): string {
  const res = (e as { response?: { status?: number; data?: { message?: string } } } | null)?.response
  if (res?.data?.message) return res.data.message
  return res?.status ? `No se pudo recalcular (error ${res.status})` : 'No se pudo recalcular, revisa tu conexión'
}

/**
 * Pide volver a procesar las respuestas de hoy de un hilo. Guardar, editar y borrar ya recalculan solos; esto es para
 * cuando ese aviso falló en silencio o las cifras no cuadran.
 */
export default function RecalcularMetricas({ answerIds }: { answerIds: string[] }) {
  const qc = useQueryClient()
  const recalcular = useMutation({
    mutationFn: () => progressApi.reingest(answerIds),
    onSuccess: () => {
      toast.success('Recalculando, en un momento se actualiza Progreso')
      // El servidor lo hace en segundo plano: se vuelve a pedir un par de veces
      for (const ms of [0, 8000, 25000]) setTimeout(() => qc.invalidateQueries({ queryKey: ['progress'] }), ms)
    },
    onError: e => toast.error(mensaje(e)),
  })

  if (answerIds.length === 0) return null

  return (
    <button
      type="button"
      onClick={() => recalcular.mutate()}
      disabled={recalcular.isPending}
      className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-[#5588AA]/60 py-3 text-[9px] font-bold uppercase tracking-[0.2em] text-[#AADDFF] disabled:opacity-40 active:scale-95 transition-transform"
    >
      <Calculator size={13} />
      {recalcular.isPending ? 'Enviando…' : 'Recalcular métricas'}
    </button>
  )
}
