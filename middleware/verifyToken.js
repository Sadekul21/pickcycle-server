import { createRemoteJWKSet, jwtVerify } from 'jose'
import User from '../models/User.js'

const authUrl = process.env.BETTER_AUTH_URL || 'http://localhost:3000'
const jwks = createRemoteJWKSet(new URL('/api/auth/jwks', authUrl))

export const verifyToken = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) {
    return res.status(401).send({ message: 'Please log in first' })
  }

  let userId
  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: authUrl,
      audience: authUrl,
    })
    userId = payload.sub
  } catch {
    return res.status(401).send({ message: 'Your session has expired, please log in again' })
  }

  const user = await User.findById(userId)
  if (!user) {
    return res.status(401).send({ message: 'Account not found' })
  }
  if (!user.isActive) {
    return res.status(403).send({ message: 'This account has been deactivated' })
  }

  req.user = user
  next()
}

export const verifyRole = (role) => (req, res, next) => {
  if (req.user.role !== role) {
    return res.status(403).send({ message: 'You don’t have permission to do this' })
  }
  next()
}
