import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { io, Socket } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { Bot, Send, Paperclip, Loader2, ArrowLeft, FileText, Share2, Check, Library, X, Download, Edit3, Zap } from 'lucide-react';
import { cn } from '../lib/utils';

interface Message {
    id: string;
    content: string;
    fileUrl: string | null;
    isBot: boolean;
    createdAt: string;
    senderId: string | null;
    sender: { username: string; id: string } | null;
}

interface GroupInfo {
    id: string;
    name: string;
    description: string;
}

export default function Chat() {
    const { groupId } = useParams<{ groupId: string }>();
    const { user, token } = useAuth();
    const [messages, setMessages] = useState<Message[]>([]);
    const [groupInfo, setGroupInfo] = useState<GroupInfo | null>(null);
    const [input, setInput] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [isAskingBot, setIsAskingBot] = useState(false);
    const [copied, setCopied] = useState(false);
    const [showLibrary, setShowLibrary] = useState(false);
    const [materials, setMaterials] = useState<Message[]>([]);
    const [showNotes, setShowNotes] = useState(false);
    const [noteContent, setNoteContent] = useState('');
    const [isSavingNote, setIsSavingNote] = useState(false);
    const [aiSuggesting, setAiSuggesting] = useState(false);
    const [socket, setSocket] = useState<Socket | null>(null);

    const endRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    useEffect(() => {
        if (!groupId || !token) return;

        // Fetch Group Info, Messages, Materials & Notes
        axios.get(`http://localhost:5001/api/groups/${groupId}`).then(res => setGroupInfo(res.data));
        axios.get(`http://localhost:5001/api/messages/${groupId}`).then(res => setMessages(res.data));
        axios.get(`http://localhost:5001/api/messages/${groupId}/files`).then(res => setMaterials(res.data));
        axios.get(`http://localhost:5001/api/notes/${groupId}`).then(res => setNoteContent(res.data.content));

        // Connect Socket
        const newSocket = io('http://localhost:5001', {
            auth: { token }
        });
        setSocket(newSocket);
        newSocket.emit('joinGroup', groupId);

        newSocket.on('noteUpdated', ({ content }: { content: string }) => {
            setNoteContent(content);
        });

        newSocket.on('newMessage', (m: Message) => {
            setMessages(prev => {
                if (prev.find(x => x.id === m.id)) return prev;
                if (m.fileUrl) {
                    setMaterials(prevMat => [m, ...prevMat]);
                }
                return [...prev, m];
            });
        });

        return () => {
            newSocket.emit('leaveGroup', groupId);
            newSocket.disconnect();
        };
    }, [groupId, token]);

    const handleAskBot = async () => {
        setIsAskingBot(true);
        await handleSend(undefined, true);
        setIsAskingBot(false);
    };

    const handleSend = async (e?: React.FormEvent, isAskBot = false) => {
        e?.preventDefault();
        if (!input.trim() && !file) return;

        const data = new FormData();
        if (input.trim()) data.append('content', input.trim());
        if (file) data.append('file', file);
        if (isAskBot) data.append('askBot', 'true');

        const currentInput = input;
        setInput('');
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';

        try {
            await axios.post(`http://localhost:5001/api/messages/${groupId}`, data, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
        } catch (err) {
            console.error('Send message error:', err);
            setInput(currentInput);
        }
    };

    const getFileIcon = () => <FileText className="w-8 h-8 text-blue-400" />;

    return (
        <div className="flex flex-col h-full bg-slate-950/50 backdrop-blur-3xl relative overflow-hidden">
            <div className="absolute inset-0 bg-slate-950/20 -z-10" />

            {/* Header */}
            <div className="flex items-center gap-4 px-6 py-4 bg-slate-900/40 border-b border-slate-800/60 sticky top-0 backdrop-blur-xl z-20">
                <Link to="/" className="lg:hidden p-2 -ml-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors">
                    <ArrowLeft className="w-5 h-5" />
                </Link>
                <div className="flex-1 min-w-0">
                    <h2 className="text-xl font-bold text-white truncate">{groupInfo?.name || 'Loading...'}</h2>
                    {groupInfo?.description && (
                        <p className="text-sm text-slate-400 truncate mt-0.5">{groupInfo.description}</p>
                    )}
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={() => {
                            setShowNotes(!showNotes);
                            setShowLibrary(false);
                        }}
                        className={cn(
                            "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border",
                            showNotes
                                ? "bg-indigo-600 border-indigo-500 text-white shadow-[0_0_10px_rgba(79,70,229,0.3)]"
                                : "bg-slate-800/50 border-slate-700 text-slate-300 hover:text-slate-100 hover:bg-slate-800"
                        )}
                        title="Group Notes"
                    >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Collaborative Notes</span>
                    </button>
                    <button
                        onClick={() => {
                            setShowLibrary(!showLibrary);
                            setShowNotes(false);
                        }}
                        className={cn(
                            "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border",
                            showLibrary
                                ? "bg-blue-600 border-blue-500 text-white shadow-[0_0_10px_rgba(37,99,235,0.3)]"
                                : "bg-slate-800/50 border-slate-700 text-slate-300 hover:text-slate-100 hover:bg-slate-800"
                        )}
                        title="Open Material Bank"
                    >
                        <Library className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Material Bank</span>
                    </button>
                    <button
                        onClick={() => {
                            const inviteLink = `${window.location.origin}/login?invite=${groupId}`;
                            navigator.clipboard.writeText(inviteLink);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                        }}
                        className={cn(
                            "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border",
                            copied
                                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                                : "bg-blue-500/10 border-blue-500/30 text-blue-400 hover:bg-blue-500/20"
                        )}
                    >
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                        {copied ? 'Copied' : 'Invite Friend'}
                    </button>
                </div>
            </div>

            <div className="flex-1 flex overflow-hidden relative">
                {/* Main Content Area */}
                <div className="flex-1 flex flex-col min-w-0 relative">
                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto px-6 py-6 scroll-smooth z-10" id="scroll-container">
                        <div className="space-y-6 flex flex-col justify-end min-h-full">
                            {messages.map((m) => {
                                const isMe = m.senderId === user?.id && !m.isBot;

                                return (
                                    <div key={m.id} className={cn("flex gap-4 max-w-[85%]", isMe ? "self-end flex-row-reverse" : "self-start")}>
                                        <div className={cn(
                                            "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm outline outline-1 outline-white/5",
                                            m.isBot ? "bg-blue-500/10 outline-blue-500/20" : isMe ? "bg-indigo-500/10" : "bg-slate-800"
                                        )}>
                                            {m.isBot ? (
                                                <Bot className="w-6 h-6 text-blue-400 shadow-blue-500/50 drop-shadow-md" />
                                            ) : (
                                                <span className="text-sm font-semibold text-slate-300">
                                                    {m.sender?.username?.charAt(0).toUpperCase() || '?'}
                                                </span>
                                            )}
                                        </div>

                                        <div className={cn("flex flex-col gap-1", isMe ? "items-end" : "items-start")}>
                                            <div className="flex items-center gap-2 px-1">
                                                <span className={cn("text-xs font-semibold tracking-wide", m.isBot ? "text-blue-400" : "text-slate-400")}>
                                                    {m.isBot ? 'Study Bot AI' : m.sender?.username}
                                                </span>
                                                <span className="text-[10px] text-slate-600 font-medium">
                                                    {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>

                                            <div className={cn(
                                                "px-4 py-3 rounded-2xl shadow-sm text-sm leading-relaxed whitespace-pre-wrap max-w-full overflow-hidden break-words",
                                                m.isBot
                                                    ? "bg-slate-800/80 border border-slate-700/50 text-slate-200 rounded-tl-none font-medium"
                                                    : isMe
                                                        ? "bg-blue-600 border border-blue-500/30 text-white rounded-tr-none shadow-[0_0_15px_rgba(37,99,235,0.15)]"
                                                        : "bg-slate-800 border border-slate-700/50 text-slate-200 rounded-tl-none"
                                            )}>
                                                {m.fileUrl && (
                                                    <a href={`http://localhost:5001${m.fileUrl}`} target="_blank" rel="noopener noreferrer"
                                                        className="flex items-center gap-3 p-3 bg-black/20 rounded-xl border border-white/10 hover:bg-black/30 transition-colors mb-2 w-max">
                                                        {getFileIcon()}
                                                        <span className="text-sm font-medium hover:underline truncate max-w-[200px]">
                                                            {m.fileUrl.split('/').pop()}
                                                        </span>
                                                    </a>
                                                )}
                                                {m.content}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}

                            {isAskingBot && (
                                <div className="flex gap-4 max-w-[85%] self-start">
                                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0 border border-blue-500/20">
                                        <Bot className="w-6 h-6 text-blue-400 animate-pulse" />
                                    </div>
                                    <div className="flex flex-col items-start gap-1">
                                        <span className="text-xs font-semibold tracking-wide text-blue-400 px-1">Study Bot AI</span>
                                        <div className="px-5 py-4 bg-slate-800/80 border border-slate-700/50 rounded-2xl rounded-tl-none flex items-center gap-2">
                                            <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
                                            <span className="text-blue-400/80 text-sm font-medium animate-pulse">Analyzing context...</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                            <div ref={endRef} />
                        </div>
                    </div>

                    {/* Input Area */}
                    <div className="p-4 bg-slate-900/40 border-t border-slate-800/60 backdrop-blur-xl z-20">
                        {file && (
                            <div className="mb-3 flex items-center gap-2 px-4 py-2 bg-slate-800 rounded-lg w-max border border-slate-700">
                                <Paperclip className="w-4 h-4 text-blue-400" />
                                <span className="text-xs text-slate-300 font-medium truncate max-w-[200px]">{file.name}</span>
                                <button onClick={() => setFile(null)} className="text-slate-500 hover:text-red-400 ml-2">×</button>
                            </div>
                        )}
                        <form onSubmit={handleSend} className="flex items-end gap-2 max-w-7xl mx-auto">
                            <input
                                type="file"
                                className="hidden"
                                ref={fileInputRef}
                                onChange={(e) => setFile(e.target.files?.[0] || null)}
                            />
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="p-3.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-xl transition-all focus:outline-none"
                                title="Attach Material"
                            >
                                <Paperclip className="w-5 h-5" />
                            </button>

                            <div className="flex-1 relative bg-slate-950/50 border border-slate-700/50 focus-within:border-blue-500/50 focus-within:ring-1 focus-within:ring-blue-500/50 rounded-2xl flex items-end transition-all shadow-inner">
                                <textarea
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    placeholder="Message group or ask bot..."
                                    className="w-full max-h-32 bg-transparent py-3.5 px-4 text-white placeholder:text-slate-500 focus:outline-none resize-none overflow-y-auto text-sm"
                                    rows={1}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            handleSend();
                                        }
                                    }}
                                />
                            </div>

                            <div className="flex gap-2 shrink-0">
                                <button
                                    type="button"
                                    disabled={isAskingBot || (!input.trim() && !file)}
                                    onClick={() => handleAskBot()}
                                    className="px-4 py-3.5 bg-slate-800 hover:bg-slate-700 text-blue-400 font-medium rounded-xl transition-all border border-slate-700 hover:border-blue-500/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-sm"
                                    title="Ask AI Bot"
                                >
                                    <Bot className="w-5 h-5" />
                                    <span className="hidden sm:inline">Ask AI</span>
                                </button>
                                <button
                                    type="submit"
                                    disabled={isAskingBot || (!input.trim() && !file)}
                                    className="p-3.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-all shadow-[0_0_15px_rgba(37,99,235,0.25)] hover:shadow-[0_0_20px_rgba(37,99,235,0.4)] disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none"
                                >
                                    <Send className="w-5 h-5 ml-0.5" />
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

                {/* Collaborative Notes */}
                <div className={cn(
                    "w-[450px] border-l border-slate-800/60 bg-slate-900/60 backdrop-blur-3xl flex flex-col transition-all duration-300 absolute right-0 top-0 bottom-0 z-30 lg:relative lg:translate-x-0",
                    showNotes ? "translate-x-0" : "translate-x-full hidden lg:hidden"
                )}>
                    <div className="p-4 border-b border-slate-800/60 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Edit3 className="w-4 h-4 text-indigo-400" />
                            <h3 className="font-bold text-slate-100 uppercase tracking-wider text-xs">Collaborative Notes</h3>
                        </div>
                        <div className="flex items-center gap-2">
                            {isSavingNote && <Loader2 className="w-3 h-3 text-slate-500 animate-spin" />}
                            <button onClick={() => setShowNotes(false)} className="p-1 hover:bg-slate-800 rounded-md transition-colors">
                                <X className="w-4 h-4 text-slate-500" />
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 flex flex-col p-4 space-y-4 overflow-hidden">
                        <div className="flex-1 relative overflow-hidden">
                            <textarea
                                value={noteContent}
                                onChange={(e) => {
                                    setNoteContent(e.target.value);
                                    if (socket) {
                                        socket.emit('updateNote', { groupId, content: e.target.value });
                                    }
                                }}
                                onBlur={async () => {
                                    setIsSavingNote(true);
                                    try {
                                        await axios.put(`http://localhost:5001/api/notes/${groupId}`, { content: noteContent });
                                    } catch (err) {
                                        console.error('Note save error:', err);
                                    } finally {
                                        setIsSavingNote(false);
                                    }
                                }}
                                placeholder="Start taking notes together..."
                                className="w-full h-full bg-slate-950/30 border border-slate-800 rounded-xl p-4 text-slate-200 text-sm focus:outline-none focus:border-indigo-500/50 transition-all resize-none font-mono"
                            />

                            <button
                                onClick={async () => {
                                    setAiSuggesting(true);
                                    try {
                                        await axios.post(`http://localhost:5001/api/messages/${groupId}`, {
                                            content: `Review these notes and suggest improvements or add 3 interesting facts related to them:\n\n${noteContent}`,
                                            askBot: 'true'
                                        });
                                    } catch (err) {
                                        console.error('AI Suggestion error:', err);
                                    } finally {
                                        setAiSuggesting(false);
                                    }
                                }}
                                disabled={aiSuggesting || !noteContent.trim()}
                                className="absolute bottom-4 right-4 p-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg shadow-lg shadow-indigo-500/20 transition-all disabled:opacity-50 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider"
                            >
                                {aiSuggesting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                                AI Peer Review
                            </button>
                        </div>

                        <div className="bg-indigo-500/5 border border-indigo-500/10 rounded-xl p-3 shrink-0">
                            <p className="text-[10px] text-indigo-400 font-bold uppercase tracking-widest mb-1 text-center">Real-time Collaboration</p>
                            <p className="text-[11px] text-slate-400 leading-relaxed text-center">
                                Changes are synced instantly. Click **AI Peer Review** to get insights on your shared notes.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Material Bank */}
                <div className={cn(
                    "w-80 border-l border-slate-800/60 bg-slate-900/60 backdrop-blur-3xl flex flex-col transition-all duration-300 absolute right-0 top-0 bottom-0 z-30 lg:relative lg:translate-x-0",
                    showLibrary ? "translate-x-0" : "translate-x-full hidden lg:hidden"
                )}>
                    <div className="p-4 border-b border-slate-800/60 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Library className="w-4 h-4 text-blue-400" />
                            <h3 className="font-bold text-slate-100 uppercase tracking-wider text-xs">Material Bank</h3>
                        </div>
                        <button onClick={() => setShowLibrary(false)} className="p-1 hover:bg-slate-800 rounded-md transition-colors">
                            <X className="w-4 h-4 text-slate-500" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                        {materials.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center opacity-50">
                                <Library className="w-12 h-12 mb-2 text-slate-700" />
                                <p className="text-xs font-medium text-slate-500">No materials uploaded yet</p>
                            </div>
                        ) : (
                            materials.map((mat) => (
                                <div key={mat.id} className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3 hover:border-blue-500/30 transition-all group">
                                    <div className="flex items-start gap-3">
                                        <div className="p-2 bg-blue-500/10 rounded-lg shrink-0">
                                            <FileText className="w-5 h-5 text-blue-400" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-semibold text-slate-200 truncate leading-tight mb-1" title={mat.fileUrl?.split('/').pop()}>
                                                {mat.fileUrl?.split('/').pop() || 'Untitled'}
                                            </p>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] text-slate-500 font-medium">
                                                    {new Date(mat.createdAt).toLocaleDateString()}
                                                </span>
                                                <a
                                                    href={`http://localhost:5001${mat.fileUrl}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="p-1 text-slate-500 hover:text-blue-400 transition-colors"
                                                >
                                                    <Download className="w-3.5 h-3.5" />
                                                </a>
                                            </div>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setInput(`Summarize the file: ${mat.fileUrl?.split('/').pop()}`)}
                                        className="mt-2 w-full py-1.5 bg-blue-500/5 hover:bg-blue-500/10 border border-blue-500/10 hover:border-blue-500/20 rounded-lg text-blue-400/80 text-[10px] font-bold uppercase tracking-widest transition-all"
                                    >
                                        Ask AI About This
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
