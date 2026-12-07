import { voiceApi } from '@/services/api'
import { todayISO } from '@/lib/utils'
import { deleteImage, listImages, saveImage } from './archive'

// Respuestas sin nada que dibujar ("no", "nada", un peso): no entran a la descripción de la imagen
const SIN_DIBUJO = /^(no|nada|ninguno|ninguna|[\d\s.,]+(kg|kilos?)?)\.?$/i
/** Máximo que acepta el servidor en la descripción de una imagen. */
const MAX_DESCRIPCION = 500

/**
 * Vuelve a dibujar la imagen de un (momento, hilo) de HOY con las respuestas tal como están escritas, y la guarda
 * en el archivo local: de ahí la leen el Asistente, Progreso y el Diario.
 */
export async function regenerateImage(p: {
  userId: string
  moment: string
  hiloId: string
  answers: { questionId: string; body: string }[]
}): Promise<void> {
  const usable = p.answers.filter(a => !SIN_DIBUJO.test(a.body.trim()))
  if (usable.length === 0) throw new Error('No hay nada que dibujar en estas respuestas')

  const description = usable.map(a => a.body.trim()).join(', ').slice(0, MAX_DESCRIPCION)
  const questionIds = usable.map(a => a.questionId)
  const image = await voiceApi.image(questionIds[questionIds.length - 1], description)

  const day = todayISO()
  const moment = p.moment.toUpperCase()
  const saved = await saveImage({ userId: p.userId, day, moment, hiloId: p.hiloId, description, questionIds, image })
  if (!saved) throw new Error('No se pudo guardar la imagen en este dispositivo')

  // Una imagen antigua sin hilo de estas mismas preguntas queda reemplazada por la nueva
  const vieja = (await listImages(p.userId)).some(
    i => i.day === day && i.moment === moment && !i.hiloId && i.questionIds.some(id => questionIds.includes(id)),
  )
  if (vieja) await deleteImage(p.userId, day, moment)
}

/** Quita las imágenes de hoy que salieron de estas preguntas (cuando ya no queda ninguna respuesta que las sostenga). */
export async function removeImagesOf(userId: string, moment: string, questionIds: string[]): Promise<void> {
  const day = todayISO()
  const all = await listImages(userId)
  await Promise.all(
    all
      .filter(i => i.day === day && i.moment === moment.toUpperCase() && i.questionIds.some(id => questionIds.includes(id)))
      .map(i => deleteImage(userId, day, i.moment, i.hiloId)),
  )
}
