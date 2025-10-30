import { GoogleGenerativeAI, GenerationConfig } from '@google/generative-ai'
import { Request, Response } from 'express'

export const understandImage = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const ai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')
    const { text } = req.body
    const file = req.file

    if (!file && !text) {
      res.status(400).json({ error: 'Missing image or text input' })
      return
    }

    let prompt: string
    let modelName: string
    const contentParts: any[] = []
    let generationConfig: GenerationConfig = {}

    if (file) {
      modelName = 'gemini-2.5-flash'
      generationConfig = {
        responseMimeType: 'application/json',
      }

      prompt = `
Ти — найкращий у світі вчитель фізики, який пояснює складні електричні схеми простими словами, як для школяра, не використовуй складних слів, говори максимально по простому.
**Структура JSON-масиву:**
Кожен об'єкт = 1 "сторінка".
Кожен об'єкт має ключі:
1. \`title\`: Короткий заголовок (string).
2. \`text\`: Основне пояснення (string).
3. \`analogy\`: Аналогія (string або \`null\`).
**Важливо:** Не пиши нічого, крім JSON. Твоя відповідь має починатися з \`[\` і закінчуватися \`] \`.
`
      if (text) {
        prompt += `\n\nОсь запит користувача: "${text}". Проаналізуй **і текст, і зображення**.`
      } else {
        prompt += `\n\nПроаналізуй **це зображення**.`
      }

      contentParts.push(prompt)

      const mimeType = file.mimetype
      const imageBuffer = file.buffer
      const imageData = imageBuffer.toString('base64')
      contentParts.push({
        inlineData: {
          mimeType: mimeType,
          data: imageData,
        },
      })
    } else {
      modelName = 'gemini-2.5-pro'

      prompt = `
Проаналізуй це текстове завдання: "${text}"

Твоє завдання — пояснити все просто, з аналогіями.

**Твоя відповідь має бути ТІЛЬКИ JSON-масивом \`(Array)\` об'єктів.**
**НЕ** пиши ніякого вступного тексту, привітань, або \`\`\`json\` маркерів.
Твоя відповідь **ПОВИННА** починатися з \`[\` і закінчуватися \`] \`.

**Структура JSON-масиву:**
Кожен об'єкт = 1 "сторінка".
Кожен об'єкт має ключі:
1. \`title\`: Короткий заголовок (string).
2. \`text\`: Основне пояснення (string).
3. \`analogy\`: Аналогія (string або \`null\`).

ЗАВДАННЯ: "${text}"
`
      contentParts.push(prompt)
    }

    const attemptModels = [modelName]
    if (modelName !== 'gemini-2.5-flash') attemptModels.push('gemini-2.5-flash')

    let result: any | null = null
    let lastError: any = null

    for (let i = 0; i < attemptModels.length; i++) {
      const tryModel = attemptModels[i]
      try {
        const genConfig = {
          ...generationConfig,
          responseMimeType: 'application/json',
        }

        const model = ai.getGenerativeModel({
          model: tryModel,
          generationConfig: genConfig,
        })

        result = await model.generateContent(contentParts)
        break
      } catch (err) {
        lastError = err
        console.error(`Generative model ${tryModel} failed:`, err)
        if (i < attemptModels.length - 1) {
          const backoffMs = 800 * (i + 1)
          await new Promise((res) => setTimeout(res, backoffMs))
        }
      }
    }

    if (!result) {
      throw lastError || new Error('No response from generative model')
    }

    const responseText = result.response.text()
    let jsonString = responseText

    const jsonMatch = responseText.match(/```json\s*([\sS]*?)\s*```/)
    if (jsonMatch && jsonMatch[1]) {
      jsonString = jsonMatch[1]
    }

    try {
      const jsonResponse = JSON.parse(jsonString)
      res.status(200).json({ pages: jsonResponse })
    } catch (parseError) {
      console.error('Failed to parse JSON from AI:', parseError)
      console.error('String that failed parsing:', jsonString)
      res.status(500).json({ error: 'AI returned malformed JSON' })
    }
  } catch (error) {
    console.error('Error understanding image:', error)
    res.status(500).json({ error: 'Failed to understand image' })
  }
}
