import { Router, Response } from 'express';
import multer from 'multer';
import { authenticate, AuthRequest } from '../middlewares/auth';
import prisma from '../utils/prisma';
import fs from 'fs';
import path from 'path';
import { Mistral } from '@mistralai/mistralai';
const pdf = require('pdf-parse');
import { v4 as uuidv4 } from 'uuid';

const router = Router();
const uploadDir = path.join(__dirname, '../../uploads');

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});
const upload = multer({ storage });

const mistral = new Mistral({ apiKey: process.env.MISTRAL_API_KEY || '' });

router.get('/:groupId', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const groupId = req.params.groupId as string;
        const messages = await prisma.message.findMany({
            where: { groupId },
            orderBy: { createdAt: 'asc' },
            include: { sender: { select: { id: true, username: true } } },
        });
        res.json(messages);
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get all files for a group
router.get('/:groupId/files', authenticate, async (req: AuthRequest, res: Response) => {
    try {
        const groupId = req.params.groupId as string;
        const files = await prisma.message.findMany({
            where: {
                groupId,
                fileUrl: { not: null }
            },
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                fileUrl: true,
                content: true,
                createdAt: true,
                sender: { select: { username: true } }
            }
        });
        res.json(files);
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});


function chunkText(text: string, chunkSize = 1000): string[] {
    const chunks = [];
    let currentChunk = '';
    const sentences = text.split(/(?<=[.?!])\s+/);
    for (const sentence of sentences) {
        if ((currentChunk + sentence).length > chunkSize && currentChunk.length > 0) {
            chunks.push(currentChunk.trim());
            currentChunk = '';
        }
        currentChunk += sentence + ' ';
    }
    if (currentChunk.trim().length > 0) {
        chunks.push(currentChunk.trim());
    }
    return chunks;
}

// Post a new message
router.post('/:groupId', authenticate, upload.single('file'), async (req: AuthRequest, res: Response) => {
    try {
        const groupId = req.params.groupId as string;
        const { content, askBot } = req.body;
        const userId = req.user!.id;
        const fileUrl = req.file ? `/uploads/${req.file.filename}` : null;

        if (!content && !fileUrl) {
            res.status(400).json({ error: 'Message content or file required' });
            return;
        }

        const isAskBot = askBot === 'true';

        // Save the user's message
        const userMessage = await prisma.message.create({
            data: {
                content: content || '',
                fileUrl,
                senderId: userId,
                groupId,
            },
            include: { sender: { select: { id: true, username: true } } },
        });

        // Broadcast to sockets
        const io = req.app.get('io');
        if (io) {
            io.to(groupId).emit('newMessage', userMessage);
        }

        const processFileRAG = async () => {
            const filePath = path.join(__dirname, '../..', fileUrl as string);
            let text = '';
            try {
                if (filePath.endsWith('.pdf')) {
                    const dataBuffer = fs.readFileSync(filePath);
                    const data = await pdf(dataBuffer);
                    text = data.text;
                } else if (filePath.match(/\.(txt|md|csv)$/)) {
                    text = fs.readFileSync(filePath, 'utf-8');
                }

                if (text && process.env.MISTRAL_API_KEY) {
                    const chunks = chunkText(text);
                    // Batch embeddings processing
                    for (let i = 0; i < chunks.length; i += 50) {
                        const batch = chunks.slice(i, i + 50);
                        const embeddingsResponse = await mistral.embeddings.create({
                            model: 'mistral-embed',
                            inputs: batch
                        });

                        for (let j = 0; j < batch.length; j++) {
                            const embedding = embeddingsResponse.data[j].embedding;
                            if (embedding) {
                                const vectorStr = `[${embedding.join(',')}]`;
                                await prisma.$executeRawUnsafe(
                                    `INSERT INTO "DocumentChunk" (id, content, embedding, "fileUrl", "groupId", "createdAt")
                                     VALUES ($1, $2, $3::vector, $4, $5, NOW())`,
                                    uuidv4(), batch[j], vectorStr, fileUrl, groupId
                                );
                            }
                        }
                    }
                }
            } catch (e) {
                console.error('Error processing file for RAG:', e);
            }
        };

        // Background Processing for RAG if file exists
        if (fileUrl) {
            if (isAskBot) {
                // Determine whether to await based on bot request so bot has the chunks mapping
                await processFileRAG();
            } else {
                processFileRAG().catch(console.error);
            }
        }

        if (isAskBot && content) {
            let ragContext = '';
            if (process.env.MISTRAL_API_KEY) {
                try {
                    // Generate embedding for the question
                    const qEmbedResponse = await mistral.embeddings.create({
                        model: 'mistral-embed',
                        inputs: [content]
                    });

                    const qEmbedding = qEmbedResponse.data[0].embedding;
                    if (qEmbedding) {
                        const qVectorStr = `[${qEmbedding.join(',')}]`;

                        // Vector similarity search in pgvector 
                        const relevantChunks: any[] = await prisma.$queryRawUnsafe(
                            `SELECT content, "fileUrl"
                             FROM "DocumentChunk"
                             WHERE "groupId" = $1
                             ORDER BY embedding <=> $2::vector
                             LIMIT 5;`,
                            groupId, qVectorStr
                        );

                        if (relevantChunks.length > 0) {
                            ragContext = relevantChunks.map(c => `[Context from document ${c.fileUrl}]:\n${c.content}`).join('\n\n');
                        }
                    }
                } catch (e) {
                    console.error("Vector search error (make sure pgvector extension is enabled):", e);
                }
            }

            // Fetch context (previous messages in the group)
            const previousMessages = await prisma.message.findMany({
                where: { groupId },
                orderBy: { createdAt: 'desc' },
                take: 20,
                include: { sender: { select: { username: true } } }
            });

            // Chat History string
            const chatHistoryStr = previousMessages.reverse().map(m => {
                const senderName = m.isBot ? 'Bot' : ((m as any).sender?.username || 'Unknown');
                return `${senderName} [${m.fileUrl ? `Attached file: ${m.fileUrl}` : ''}]: ${m.content}`;
            }).join('\n');

            const prompt = `You are a helpful study group AI bot.
        
Chat context (last 20 messages):
${chatHistoryStr}

${ragContext ? `\nRelated Document Information (RAG Context):\n${ragContext}\n` : ''}

User Question: ${content}`;

            let botResponse = 'Sorry, the bot is currently not configured or MISTRAL_API_KEY is missing.';

            if (process.env.MISTRAL_API_KEY) {
                try {
                    const chatResponse = await mistral.chat.complete({
                        model: 'mistral-large-latest',
                        messages: [{ role: 'user', content: prompt }],
                    });

                    const responseContent = chatResponse.choices && chatResponse.choices[0] && chatResponse.choices[0].message.content;
                    botResponse = typeof responseContent === 'string' ? responseContent : 'Sorry, the AI bot returned an unknown format.';
                } catch (aiError) {
                    console.error('AI Error:', aiError);
                    botResponse = 'Sorry, the AI bot encountered an error.';
                }
            }

            const botMessage = await prisma.message.create({
                data: {
                    content: botResponse,
                    isBot: true,
                    groupId,
                },
            });

            if (io) {
                io.to(groupId).emit('newMessage', botMessage);
            }

            res.status(201).json({ userMessage, botMessage });
            return;
        }

        res.status(201).json(userMessage);
    } catch (err) {
        console.error('Post message error:', err);
        res.status(500).json({ error: 'Failed to send message' });
    }
});

export default router;
