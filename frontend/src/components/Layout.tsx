import React, { useEffect, useState } from 'react';
import { Outlet, useNavigate, useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Bot, LogOut, Plus, Hash } from 'lucide-react';
import { cn } from '../lib/utils';

interface Group {
    id: string;
    name: string;
    description: string | null;
}

export default function Layout() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const { groupId } = useParams();
    const [groups, setGroups] = useState<Group[]>([]);
    const [isCreating, setIsCreating] = useState(false);
    const [newGroupName, setNewGroupName] = useState('');
    const [newGroupDesc, setNewGroupDesc] = useState('');

    const fetchGroups = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/groups');
            setGroups(res.data);
        } catch (err) {
            console.error('Failed to load groups');
        }
    };

    useEffect(() => {
        fetchGroups();
    }, []);

    const handleCreateGroup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newGroupName) return;
        try {
            const res = await axios.post('http://localhost:5001/api/groups', {
                name: newGroupName,
                description: newGroupDesc
            });
            // navigate will trigger Layout's useEffect on the new group id context if relevant, 
            // but the sidebar fetch is global. To avoid duplicates appearing before a fresh fetch,
            // we remove the manual local state update here since fetchGroups handles it on Mount/Refresh.
            await fetchGroups();
            setIsCreating(false);
            setNewGroupName('');
            setNewGroupDesc('');
            navigate(`/c/${res.data.id}`);
        } catch (err) {
            console.error('Failed to create group');
        }
    };

    return (
        <div className="flex h-screen bg-slate-950 text-slate-200 overflow-hidden font-sans">
            {/* Sidebar */}
            <div className="w-72 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 flex-none relative z-10 transition-transform shadow-2xl overflow-y-auto">
                {/* Header */}
                <div className="p-4 border-b border-slate-800/50 bg-slate-900/90 sticky top-0 backdrop-blur-md z-10">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-500/10 flex items-center justify-center rounded-xl shadow-[0_0_15px_rgba(59,130,246,0.15)] ring-1 ring-blue-500/30">
                            <Bot className="w-6 h-6 text-blue-400" />
                        </div>
                        <div>
                            <h1 className="font-semibold text-slate-100 tracking-tight leading-none">Study Groups</h1>
                            <p className="text-xs text-slate-400 mt-1 font-medium">{user?.username}</p>
                        </div>
                    </div>
                </div>

                {/* Groups List */}
                <div className="flex-1 overflow-y-auto p-3 space-y-1">
                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-2 mt-2">
                        Channels
                    </div>

                    {groups.map((g) => {
                        const isActive = groupId === g.id;
                        return (
                            <Link
                                key={g.id}
                                to={`/c/${g.id}`}
                                className={cn(
                                    "flex items-center gap-3 px-3 py-2 rounded-lg transition-all group",
                                    isActive
                                        ? "bg-slate-800 text-slate-100 font-medium shadow-sm"
                                        : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                                )}
                            >
                                <Hash className={cn("w-4 h-4", isActive ? "text-slate-300" : "text-slate-500 group-hover:text-slate-400")} />
                                <span className="truncate">{g.name}</span>
                            </Link>
                        )
                    })}
                </div>

                {/* Create Group Form or Button */}
                <div className="p-4 border-t border-slate-800/50 bg-slate-900/50 sticky bottom-0">
                    {isCreating ? (
                        <form onSubmit={handleCreateGroup} className="space-y-3 bg-slate-800/80 p-4 rounded-xl ring-1 ring-slate-700 shadow-xl">
                            <h3 className="text-sm font-medium text-slate-200 mb-2">Create New Server</h3>
                            <input
                                type="text"
                                placeholder="Group Name"
                                className="w-full bg-slate-950/50 border border-slate-700/50 rounded-lg py-2 px-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all placeholder:text-slate-500"
                                value={newGroupName}
                                onChange={(e) => setNewGroupName(e.target.value)}
                                autoFocus
                                required
                            />
                            <input
                                type="text"
                                placeholder="Description (Optional)"
                                className="w-full bg-slate-950/50 border border-slate-700/50 rounded-lg py-2 px-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all placeholder:text-slate-500"
                                value={newGroupDesc}
                                onChange={(e) => setNewGroupDesc(e.target.value)}
                            />
                            <div className="flex gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setIsCreating(false)}
                                    className="flex-1 py-2 text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-700/50 rounded-lg transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg shadow-md shadow-blue-500/20 transition-all"
                                >
                                    Create
                                </button>
                            </div>
                        </form>
                    ) : (
                        <div className="space-y-2">
                            <button
                                onClick={() => setIsCreating(true)}
                                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-slate-700 text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 hover:border-slate-600 transition-all text-sm font-medium"
                            >
                                <Plus className="w-4 h-4" />
                                New Group
                            </button>
                            <button
                                onClick={() => {
                                    logout();
                                    navigate('/login');
                                }}
                                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-950/30 transition-all text-sm font-medium"
                            >
                                <LogOut className="w-4 h-4" />
                                Logout
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 bg-slate-950 relative shadow-[-10px_0_30px_rgba(0,0,0,0.5)] z-0">
                <Outlet />
            </div>
        </div>
    );
}
