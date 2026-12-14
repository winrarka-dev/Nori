import { Request, Response } from 'express' 
import jwt from 'jsonwebtoken'
import { registerUser, loginUser } from '../services/auth.service'
import { getDB } from '../config/db'
import { ObjectId } from 'mongodb'

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_key_2026';

const isProd = true

const setAuthCookier = (res: Response, userId: string) => {
  const token = jwt.sign({ userId }, JWT_SECRET, { expiresIn: "7d" });
  res.cookie("token", token, {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    partitioned: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return token;
};

export const register = async (req: Request, res: Response) => {
  try {
    const user = await registerUser(req.body);
    const token = setAuthCookier(res, String(user.id));
    res.status(201).json({ user, token });
  } catch (err: any) {
    res.status(400).json({ message: err.message || "Registation failed" });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const user = await loginUser(req.body);
    const token = setAuthCookier(res, String(user.id));
    res.status(200).json({ user, token });
  } catch (err: any) {
    res.status(400).json({ message: err.message || "Login failed" });
  }
};

export const getMe = async (req: Request, res: Response) => {
    try {
        const token = req.cookies?.token || req.headers.authorization?.split(" ")[1];

        if(!token) return res.json({ user: null })
        
        const decoded = jwt.verify(token, JWT_SECRET) as {userId: string}
        const user = await getDB().collection('users').findOne({ _id: new ObjectId(decoded.userId)})
        if(!user) return res.json({ message: 'User not found'})
        
        res.json({ user: { 
            id: user._id,
            email: user.email,
            username: user.username,
            role: user.role || 'user',
            }
        })
            
    } catch {
        res.json({ message: 'Invalid token'})
    }
}

export const logout = (_req: Request, res: Response) => {
  res.clearCookie("token", {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
  });
  res.json({ message: "Logged out" })
}