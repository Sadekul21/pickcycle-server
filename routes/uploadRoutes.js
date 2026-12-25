import express from 'express'
import { uploadImage } from '../middleware/uploadImage.js'
import { verifyToken } from '../middleware/verifyToken.js'
import { uploadToCloudinary } from '../utils/cloudinary.js'

const router = express.Router()

router.post('/', verifyToken, uploadImage, async (req, res) => {
  try {
    const url = await uploadToCloudinary(req.file.buffer)
    res.status(201).send({ url })
  } catch (error) {
    console.error('Cloudinary upload failed:', error.message)

    if (error.http_code === 400) {
      return res.status(400).send({ message: 'This image could not be read, please try another one' })
    }
    res.status(502).send({ message: 'The image could not be uploaded, please try again' })
  }
})

export default router
