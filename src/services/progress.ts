import { httpClient } from '@/services/api'
import type { FocusLists, ProgressDay, WhatIfResult } from '@/types/progress'

/** Imagen de un alimento (la genera el servidor una vez y la reutiliza). Devuelve una URL local para <img>. */
const foodImage = (item: string): Promise<string> =>
  httpClient
    .get<Blob>(`/progress/food-image/${encodeURIComponent(item)}`, { responseType: 'blob' })
    .then(r => URL.createObjectURL(r.data))

/** "Sigue así" y "evita" del día elegido */
const focus = (date: string): Promise<FocusLists> =>
  httpClient
    .get<FocusLists>('/progress/focus', { params: { date, tz: Intl.DateTimeFormat().resolvedOptions().timeZone } })
    .then(r => {
      if (!r.data || !Array.isArray(r.data.keep) || !Array.isArray(r.data.avoid)) throw new Error('Respuesta de focus inválida')
      return r.data
    })

export const progressApi = {
  focus,
  /** Vuelve a procesar respuestas propias ya guardadas (recalcula las métricas en segundo plano) */
  reingest: (answerIds: string[]) => httpClient.post('/progress/reingest', { answerIds }).then(r => r.data),
  foodImage,
  /** Indicadores del día (calorías, macros, verdura), por comida y alimento en foco. Los calcula AgnoRag; Node solo los pasa. */
  daily: (date: string): Promise<ProgressDay> =>
    httpClient
      .get<ProgressDay>('/progress/daily', {
        params: { date, tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
      })
      .then(r => {
        // Si algo intermedio devuelve otra cosa (p. ej. el HTML de la app), es un error, no una pantalla en blanco
        if (!r.data || !Array.isArray(r.data.indicators)) throw new Error('Respuesta de progreso inválida')
        return r.data
      }),
  /** Hipotético de Mu ("se me antoja una dona"): no guarda nada, solo proyecta el impacto en los indicadores de hoy */
  whatIf: (text: string): Promise<WhatIfResult> =>
    httpClient.post<WhatIfResult>('/progress/what-if', { text }).then(r => {
      if (!r.data || !Array.isArray(r.data.indicators)) throw new Error('Respuesta de Mu inválida')
      return r.data
    }),
}

export interface GoalBody {
  direction: 'max' | 'min' | 'range'
  target_min: number | null
  target_max: number | null
}

export const goalsApi = {
  /** Crea o reemplaza la meta diaria del usuario (kcal, protein_g, carbs_g, fat_g, veg_g…) */
  put: (metric: string, body: GoalBody) => httpClient.put(`/goals/${metric}`, body).then(r => r.data),
}

export interface KeyInfo {
  configured: boolean
  /** Últimos 4 caracteres; la llave completa nunca vuelve del servidor */
  last4?: string
}

export interface KeyApi {
  get: () => Promise<KeyInfo>
  set: (key: string) => Promise<KeyInfo>
  remove: () => Promise<KeyInfo>
}

const keyApi = (path: string): KeyApi => ({
  get: () => httpClient.get<KeyInfo>(path).then(r => r.data),
  set: key => httpClient.put<KeyInfo>(path, { key }).then(r => r.data),
  remove: () => httpClient.delete<KeyInfo>(path).then(r => r.data),
})

/** Llave de AgnoRag del usuario: con ella ve sus analíticas y se procesan sus respuestas */
export const analyticsKeyApi = keyApi('/analytics-key')
/** Llave de AgnoRag del host (permiso admin): asigna pipelines a sus hilos */
export const enricherKeyApi = keyApi('/enricher-key')

/** ¿El error es "las analíticas no están activadas para esta cuenta"? (falta la llave de analytics) */
export function analyticsNotConfigured(error: unknown): boolean {
  const e = error as { response?: { status?: number; data?: { code?: string } } } | null
  return e?.response?.status === 404 && e.response.data?.code === 'ANALYTICS_NOT_CONFIGURED'
}
