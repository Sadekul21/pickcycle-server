import multer from 'multer'

const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    if (allowedTypes.includes(file.mimetype)) return callback(null, true)
    callback(new Error('Use a JPG, PNG or WebP image'))
  },
}).single('image')

export const uploadImage = (req, res, next) => {
  upload(req, res, (error) => {
    if (error) {
      const message =
        error.code === 'LIMIT_FILE_SIZE' ? 'The image must be 4 MB or smaller' : error.message
      return res.status(400).send({ message })
    }
    if (!req.file) {
      return res.status(400).send({ message: 'Choose an image first' })
    }
    next()
  })
}
