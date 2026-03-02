import { Router, Response } from 'express';
import { authenticate, AuthRequest } from '../middlewares/auth';
import prisma from '../utils/prisma';

const router = Router();

// Get note for a group
router.get('/:groupId', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const groupId = req.params.groupId as string;
        let note = await prisma.note.findUnique({
            where: { groupId }
        });

        if (!note) {
            note = await prisma.note.create({
                data: { groupId, content: '' }
            });
        }

        res.json(note);
    } catch (err) {
        console.error('Get note error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Update note content
router.put('/:groupId', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const groupId = req.params.groupId as string;
        const { content } = req.body;

        const note = await prisma.note.upsert({
            where: { groupId },
            update: { content },
            create: { groupId, content }
        });

        // Broadcast to sockets
        const io = req.app.get('io');
        if (io) {
            io.to(groupId).emit('noteUpdated', { content });
        }

        res.json(note);
    } catch (err) {
        console.error('Update note error:', err);
        res.status(500).json({ error: 'Failed to update note' });
    }
});

export default router;
