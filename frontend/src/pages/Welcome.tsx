import { Bot } from 'lucide-react';

export default function Welcome() {
    return (
        <div className="flex-1 flex items-center justify-center p-8 bg-slate-950/50 backdrop-blur-2xl relative overflow-hidden">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-blue-500/5 rounded-full blur-[150px] pointer-events-none" />
            <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none" />

            <div className="flex flex-col items-center text-center max-w-lg z-10 p-10 bg-slate-900/30 backdrop-blur-3xl border border-slate-800/60 rounded-[2rem] shadow-2xl">
                <div className="w-24 h-24 mb-6 rounded-3xl bg-blue-500/10 flex items-center justify-center shadow-[0_0_30px_rgba(59,130,246,0.2)] border border-blue-500/20 group">
                    <Bot className="w-12 h-12 text-blue-400 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500" />
                </div>
                <h2 className="text-3xl font-bold text-white mb-3">Welcome to Study Sync Chat!</h2>
                <p className="text-slate-400 text-base leading-relaxed mb-8">
                    Select a study group from the sidebar to start chatting, or create a new one to invite your friends.
                    Upload study materials to power the AI bot with context!
                </p>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-blue-400/80">
                    <span className="w-8 h-[1px] bg-blue-500/30"></span>
                    Ready to Learn
                    <span className="w-8 h-[1px] bg-blue-500/30"></span>
                </div>
            </div>
        </div>
    );
}
