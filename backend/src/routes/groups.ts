import { Router, Response } from 'express';
import { authenticate, AuthRequest } from '../middlewares/auth';
import prisma from '../utils/prisma';

const router = Router();

// Get all groups
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const groups = await prisma.group.findMany();
        res.json(groups);
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Create a new group
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const { name, description } = req.body;
        if (!name) {
            res.status(400).json({ error: 'Group name is required' });
            return;
        }

        const userId = req.user!.id;

        const group = await prisma.group.create({
            data: {
                name,
                description,
                members: {
                    connect: { id: userId },
                },
            },
        });

        res.status(201).json(group);
    } catch (err) {
        console.error('Create group error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Join a group
router.post('/:groupId/join', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const groupId = req.params.groupId as string;
        const userId = req.user!.id;

        const group = await prisma.group.update({
            where: { id: groupId },
            data: {
                members: {
                    connect: { id: userId },
                },
            },
        });

        res.json(group);
    } catch (err) {
        console.error('Join group error:', err);
        res.status(500).json({ error: 'Failed to join group' });
    }
});

// Get group info with members
router.get('/:groupId', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const groupId = req.params.groupId as string;
        const group = await prisma.group.findUnique({
            where: { id: groupId },
            include: { members: { select: { id: true, username: true } } },
        });

        if (!group) {
            res.status(404).json({ error: 'Group not found' });
            return;
        }

        res.json(group);
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete a group
router.delete('/:groupId', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const groupId = req.params.groupId as string;

        await prisma.group.delete({
            where: { id: groupId }
        });

        res.json({ message: 'Group deleted successfully' });
    } catch (err) {
        console.error('Delete group error:', err);
        res.status(500).json({ error: 'Failed to delete group' });
    }
});

export default router;
