import { Router } from "express";
import { handleChat, getUserChats, getChatMessages, deleteChat } from "../controllers/chatController";
import { register, login, getOrCreateGuest } from "../controllers/authController";
import { getOrCreateChat } from "../middlewares/chatMiddleware";

const router = Router();

// Auth routes
router.post("/auth/register", register);
router.post("/auth/login", login);
router.post("/auth/guest", getOrCreateGuest);

// Chat list & message routes
router.get("/chats", getUserChats);
router.get("/chats/:id/messages", getChatMessages);
router.delete("/chats/:id", deleteChat);

// Post message to chat (utilizes chatMiddleware to auto-create chat if needed)
router.post("/chat", getOrCreateChat, handleChat);

export default router;
