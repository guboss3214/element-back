import express from 'express'
import multer from 'multer'
import { understandImage } from '../controllers/imageUnderstanding'

const router = express.Router()

const storage = multer.memoryStorage()
const upload = multer({ storage: storage })

router.post('/understand-image', upload.single('image'), understandImage)

export default router
