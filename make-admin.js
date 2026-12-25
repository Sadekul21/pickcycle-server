import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDB } from './db.js'
import User from './models/User.js'

const email = process.argv[2]?.trim().toLowerCase()

if (!email) {
  console.log('Usage: npm run make-admin your@email.com')
  process.exit(1)
}

try {
  await connectDB()
  const user = await User.findOneAndUpdate({ email }, { role: 'admin' })

  if (user) {
    console.log(`${user.name} (${email}) is now an admin`)
  } else {
    console.log(`No account found for ${email}, register on the website first`)
  }
} catch (error) {
  console.error('Could not update the account:', error.message)
} finally {
  await mongoose.disconnect()
}
