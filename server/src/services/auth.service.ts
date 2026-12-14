import bcrypt from 'bcryptjs'
import { getDB } from '../config/db'

interface RegisterInput {
    email: string
    username: string
    password: string
}

export const registerUser = async ({ email, username, password }: RegisterInput) => {
    const users = getDB().collection('users')

    const existing = await users.findOne({ email })
    if (existing) {
        throw new Error('User with this email already exists')
        
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const result = await users.insertOne({
        email,
        username,
        password: hashedPassword,
        role: 'user',
        createdAt: new Date(),
    })

    return {
        id: result.insertedId,
        email,
        username,
        role: 'user'
    }
}

export const loginUser = async ({ email, password }: { email: string; password: string }) => {
    const users = getDB().collection('users')


    const user = await users.findOne({ email })
    if (!user) {
        throw new Error('Invalid email or password')
    }

    const isMatch = await bcrypt.compare(password, user.password)
    if (!isMatch) {
        throw new Error('Invalid email or password')
    }

    return {
        id: user._id,
        email: user.email,
        username: user.username,
        role: user.role || 'user',
    }
}
