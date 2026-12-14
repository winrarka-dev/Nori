import { ObjectId } from "mongodb";
import { getDB } from "../config/db";

export interface CreatePostInput {
  channel: string;
  authorId: string;
  authorName: string;
  title?: string;
  text: string;
  attachment?: { url: string; name: string; type: string; waveform?: number[] } | null;
}

export const getPostsByChannel = async (channel: string) => {
  const posts = getDB().collection("posts");
  return posts.find({ channel }).sort({ createdAt: 1 }).toArray();
};

export const createPost = async ({
  channel,
  authorId,
  authorName,
  title,
  text,
  attachment,
}: CreatePostInput) => {
  const posts = getDB().collection("posts");

  const newPost = {
    channel,
    authorId,
    authorName,
    title: title || "",
    text,
    attachment: attachment || null,
    createdAt: new Date(),
  };

  const result = await posts.insertOne(newPost);

  return {
    _id: result.insertedId,
    ...newPost,
  };
};

export const deletePostById = async (postId: string) => {
  const posts = getDB().collection("posts");
  await posts.deleteOne({ _id: new ObjectId(postId) });
};