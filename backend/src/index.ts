import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';

import authRoutes from './routes/auth';
import groupRoutes from './routes/groups';
import messageRoutes from './routes/messages';
import notesRoutes from './routes/notes';
import prisma from './utils/prisma';
import jwt from 'jsonwebtoken';

const app = express();
const server = createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
app.set('io', io);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(path.join(__dirname, '../../uploads')));

app.use('/api/auth', authRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/notes', notesRoutes);

const JWT_SECRET = process.env.JWT_SECRET || 'supersecret';

io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
        return next(new Error('Authentication error'));
    }
    try {
        const decoded = jwt.verify(token, JWT_SECRET) as { id: string; username: string };
        socket.data.user = decoded;
        next();
    } catch (err) {
        return next(new Error('Authentication error'));
    }
});

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.data.user.username}`);

    socket.on('joinGroup', (groupId: string) => {
        socket.join(groupId);
        console.log(`User ${socket.data.user.username} joined group ${groupId}`);
    });

    socket.on('leaveGroup', (groupId: string) => {
        socket.leave(groupId);
        console.log(`User ${socket.data.user.username} left group ${groupId}`);
    });

    socket.on('updateNote', async (data: { groupId: string; content: string }) => {
        const { groupId, content } = data;
        try {
            await prisma.note.upsert({
                where: { groupId },
                update: { content },
                create: { groupId, content }
            });
            socket.to(groupId).emit('noteUpdated', { content });
        } catch (err) {
            console.error('Error updating note:', err);
        }
    });

    socket.on('sendMessage', async (data: { groupId: string; content: string; fileUrl?: string }) => {
        const { groupId, content, fileUrl } = data;
        try {
            const message = await prisma.message.create({
                data: {
                    content,
                    fileUrl,
                    senderId: socket.data.user.id,
                    groupId
                },
                include: { sender: { select: { id: true, username: true } } }
            });
            io.to(groupId).emit('newMessage', message);
        } catch (err) {
            console.error('Error sending message:', err);
        }
    });

    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.data.user.username}`);
    });
});

const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
