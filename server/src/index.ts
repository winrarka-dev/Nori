import "dotenv/config"
import express from "express"
import http from "http"
import cors from "cors"
import { Server } from "socket.io"
import { connectDB, getDB } from "./config/db"
import authRoutes from "./routers/auth.routes"
import cookieParser from "cookie-parser"
import { getPostsByChannel, createPost, deletePostById } from "./services/post.service"
import { ObjectId } from "mongodb"
import jwt from "jsonwebtoken"
import type { Request, Response, NextFunction } from "express"
import multer from "multer"
import path from "path"
import fs from "fs"

interface AuthRequest extends Request {
  userId?: string
}

const JWT_SECRET = process.env.JWT_SECRET || "super_secret_key_2026"

const requireAuth = (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = req.cookies?.token || req.headers.authorization?.split(" ")[1]
  if (!token) {
    return res.status(401).json({ message: "Unauthorized" })
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: string }
    req.userId = payload.userId
    next()
  } catch {
    return res.status(401).json({ message: "Invalid token" })
  }
}


const uploadDir = path.join(__dirname, "../uploads")
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir)

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`
    cb(null, unique + path.extname(file.originalname))
  },
})

const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } })

const app = express()
const server = http.createServer(app)

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173'

app.set("trust proxy", 1)
app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  })
);

app.use(cookieParser())
app.use(express.json())
app.use(
  "/uploads",
  express.static(uploadDir, {
    etag: false,
    lastModified: false,
    setHeaders: (res) => {
      res.setHeader("Cache-Control", "no-store")
    },
  })
);


app.post("/api/upload", requireAuth, upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ message: "No file uploaded" })
  const baseUrl = process.env.SERVER_URL || `${req.protocol}://${req.get("host")}`
  res.json({
    url: `${baseUrl}/uploads/${req.file.filename}`,
    name: req.file.originalname,
    type: req.file.mimetype,
  })
})

const io = new Server(server, {
  cors: {
    origin: CLIENT_URL,
    credentials: true,
  },
});

app.use("/api/auth", authRoutes)

app.get("/api/users", async (_req, res) => {
  try {
    const users = await getDB()
      .collection("users")
      .find({}, { projection: { password: 0 } })
      .toArray();
    res.json({ users })
  } catch {
    res.status(500).json({ message: "Failed to load users" })
  }
});

app.patch("/api/users/avatar", requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!
    const { avatar } = req.body as { avatar: string | null };

    await getDB()
      .collection("users")
      .updateOne(
        { _id: new ObjectId(userId) },
        avatar ? { $set: { avatar } } : { $unset: { avatar: "" } }
      );

    io.emit("user_updated", { userId, avatar: avatar || null })
    res.json({ ok: true, avatar: avatar || null })
  } catch {
    res.status(500).json({ message: "Failed to update avatar" })
  }
})

app.get("/api/groups", requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const groups = await getDB()
      .collection("groups")
      .find({ members: userId })
      .sort({ createdAt: -1 })
      .toArray();
    res.json({ groups })
  } catch {
    res.status(500).json({ message: "Failed to load groups" })
  }
});

app.post("/api/groups", requireAuth, async (req: AuthRequest, res) => {
  try {
    const ownerId = req.userId!
    const { name, memberIds } = req.body as { name: string; memberIds: string[] }

    if (!name?.trim()) {
      return res.status(400).json({ message: "Group name is required" })
    }

    const members = Array.from(new Set([ownerId, ...(memberIds || [])]))
    const newGroup = {
      name: name.trim(),
      ownerId,
      members,
      createdAt: new Date(),
    };

    const result = await getDB().collection("groups").insertOne(newGroup)
    const created = { ...newGroup, _id: result.insertedId }

    for (const memberId of members) {
      const targetSocketId = onlineUsers.get(memberId)
      if (targetSocketId) {
        io.to(targetSocketId).emit("group_created", created)
      }
    }

    res.status(201).json({ group: created });
  } catch {
    res.status(500).json({ message: "Failed to create group" })
  }
});

app.post("/api/friends/request", requireAuth, async (req: AuthRequest, res) => {
  try {
    const fromUserId = req.userId!;
    const { toUserId } = req.body;
    if (!toUserId || fromUserId === toUserId) {
      return res.status(400).json({ message: "Invalid user ids" })
    }

    await getDB()
      .collection("users")
      .updateOne(
        { _id: new ObjectId(toUserId) },
        { $addToSet: { friendRequests: fromUserId } }
      );

    res.json({ ok: true });
  } catch {
    res.status(500).json({ message: "Failed to send request" })
  }
});

app.post("/api/friends/accept", requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const { requesterId } = req.body;
    if (!requesterId) {
      return res.status(400).json({ message: "Invalid requesterId" })
    }

    const users = getDB().collection("users")
    const me = await users.findOne({
      _id: new ObjectId(userId),
      friendRequests: requesterId,
    });
    if (!me) {
      return res.status(400).json({ message: "No pending request" })
    }

    await users.updateOne(
      { _id: new ObjectId(userId) },
      {
        $pull: { friendRequests: requesterId } as any,
        $addToSet: { friends: requesterId },
      }
    );

    await users.updateOne(
      { _id: new ObjectId(requesterId) },
      { $addToSet: { friends: userId } }
    );

    res.json({ ok: true })
  } catch {
    res.status(500).json({ message: "Failed to accept request" })
  }
});

app.post("/api/friends/decline", requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!
    const { requesterId } = req.body

    await getDB()
      .collection("users")
      .updateOne(
        { _id: new ObjectId(userId) },
        { $pull: { friendRequests: requesterId } as any }
      );

    res.json({ ok: true })
  } catch {
    res.status(500).json({ message: "Failed to decline request" })
  }
});

app.get("/api/posts/:channel", requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!
    const channel = decodeURIComponent(String(req.params.channel || ""));

    if (channel.startsWith("dm:")) {
      const participants = channel.replace("dm:", "").split("_")
      if (!participants.includes(userId)) {
        return res.status(403).json({ message: "Access denied" })
      }

      const otherUserId = participants.find((id) => id !== userId)
      if (otherUserId) {
        const me = await getDB()
          .collection("users")
          .findOne({ _id: new ObjectId(userId) })
        const myFriends: string[] = me?.friends || []
        if (!myFriends.includes(otherUserId)) {
          return res.status(403).json({ message: "Not in friends list" })
        }
      }
    }

    if (channel.startsWith("group:")) {
      const groupId = channel.replace("group:", "");
      if (!ObjectId.isValid(groupId)) {
        return res.status(400).json({ message: "Invalid group id" })
      }
      const group = await getDB()
        .collection("groups")
        .findOne({ _id: new ObjectId(groupId), members: userId })
      if (!group) {
        return res.status(403).json({ message: "Access denied" })
      }
    }

    const posts = await getPostsByChannel(channel);
    res.json({ posts });
  } catch {
    res.status(500).json({ message: "Failed to load posts" })
  }
})

const onlineUsers = new Map<string, string>()

const getDmChannel = (idA: string, idB: string) =>
  `dm:${[idA, idB].sort().join("_")}`;

const pendingCalls = new Map<
  string,
  { fromUserId: string; fromName: string; isVideo: boolean }
>()

app.get("/api/gifs", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim()
    const path = q ? "search" : "trending"
    const params = new URLSearchParams({
      api_key: process.env.GIPHY_API_KEY || "GlVGYHkr3WSBnllca54iNt0yFbjz7L65",
      limit: "24",
      rating: "pg-13",
    })
    if (q) params.set("q", q)

    const host = ["api", "giphy", "com"].join(".")
    const url = new URL(`/v1/gifs/${path}`, `https://${host}`)
    url.search = params.toString()

    const response = await fetch(url)
    const data = await response.json()
    res.json(data)
  } catch (err) {
    console.error("GIF proxy error:", err)
    res.status(500).json({ data: [] })
  }
})

io.on("connection", (socket) => {
  socket.on("user_online", (userId: string) => {
    onlineUsers.set(userId, socket.id)
    io.emit("online_users", Array.from(onlineUsers.keys()))
  })

  socket.on("disconnect", () => {
    for (const [uid, sid] of onlineUsers.entries()) {
      if (sid === socket.id) {
        onlineUsers.delete(uid)
        break
      }
    }
    io.emit("online_users", Array.from(onlineUsers.keys()))
  })

  socket.on("typing", ({ channel, userId, username, isTyping }) => {
    socket.broadcast.emit("user_typing", {
      channel,
      userId,
      username,
      isTyping,
    })
  })

  socket.on("send_post", async ({ channel, authorId, authorName, title, text, attachment, replyTo }) => {
    try {
      const post = {
        channel,
        authorId,
        authorName,
        title: title || "",
        text: text || "",
        attachment: attachment || null,
        replyTo: replyTo || null,
        edited: false,
        createdAt: new Date().toISOString(),
      };
      const result = await getDB().collection("posts").insertOne(post);
      io.emit("new_post", { ...post, _id: result.insertedId.toString() });
    } catch (err) {
      console.error("Failed to save post:", err);
    }
  })

  socket.on("edit_post", async ({ postId, userId, text }) => {
    try {
      if (!ObjectId.isValid(postId) || !text?.trim()) return;
      const cleanText = text.trim();
      const res = await getDB()
        .collection("posts")
        .updateOne(
          { _id: new ObjectId(postId), authorId: userId },
          { $set: { text: cleanText, edited: true } }
        );
      if (res.modifiedCount > 0) {
        io.emit("post_edited", { postId, text: cleanText });
      }
    } catch (err) {
      console.error("Failed to edit post:", err);
    }
  })

  socket.on("delete_post", async (postId: string) => {
    await deletePostById(postId)
    io.emit("post_deleted", postId)
  })

  socket.on("call_user", ({ toUserId, fromUserId, fromName, offer, isVideo }) => {
    pendingCalls.set(toUserId, { fromUserId, fromName, isVideo })
    const targetSocketId = onlineUsers.get(toUserId);
    if (targetSocketId) {
      io.to(targetSocketId).emit("incoming_call", {
        fromUserId,
        fromName,
        offer,
        isVideo,
      })
    }
  })

  socket.on("answer_call", ({ toUserId, answer }) => {
    for (const [calleeId, call] of pendingCalls.entries()) {
      if (call.fromUserId === toUserId) {
        pendingCalls.delete(calleeId)
        break
      }
    }
    const targetSocketId = onlineUsers.get(toUserId);
    if (targetSocketId) {
      io.to(targetSocketId).emit("call_answered", { answer })
    }
  })

  socket.on("ice_candidate", ({ toUserId, candidate }) => {
    const targetSocketId = onlineUsers.get(toUserId);
    if (targetSocketId) {
      io.to(targetSocketId).emit("ice_candidate", { candidate })
    }
  })

  socket.on("call_media_state", ({ toUserId, micMuted, deafened }) => {
    const targetSocketId = onlineUsers.get(toUserId);
    if (targetSocketId) {
      io.to(targetSocketId).emit("peer_media_state", { micMuted, deafened });
    }
  })

  socket.on("end_call", async ({ toUserId, fromUserId }) => {
    const missed =
      pendingCalls.get(toUserId) ||
      (fromUserId ? pendingCalls.get(fromUserId) : undefined)

    if (missed) {
      pendingCalls.delete(toUserId)
      if (fromUserId) pendingCalls.delete(fromUserId)

      const channel = getDmChannel(missed.fromUserId, toUserId)
      const savedPost = await createPost({
        channel,
        authorId: missed.fromUserId,
        authorName: missed.fromName,
        text: missed.isVideo
          ? "📹 Пропущенный видеозвонок"
          : "📞 Пропущенный звонок",
        attachment: null,
      })
      io.emit("new_post", savedPost)
    }

    const targetSocketId = onlineUsers.get(toUserId)
    if (targetSocketId) {
      io.to(targetSocketId).emit("call_ended")
    }
  })
})

const PORT = process.env.PORT || 5000

connectDB()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`)
    })
  })
  .catch((err) => {
    console.log("Failed to connect to MongoDB:", err)
  })
