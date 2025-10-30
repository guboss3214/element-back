import express, { Request, Response } from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import imageUnderstandingRouter from './routes/imageUnderstandingRoutes'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3000

app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  })
)

app.use(express.json({ limit: '50mb' }))

app.use('/api', imageUnderstandingRouter)

app.get('/', (req: Request, res: Response) => {
  res.send('Server is running')
})

app.listen(PORT, () => {
  console.log(`Server started on http://localhost:${PORT}`)
})
