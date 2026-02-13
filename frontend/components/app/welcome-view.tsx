import { PhoneCall } from 'lucide-react';

interface WelcomeViewProps {
  startButtonText: string;
  onStartCall: () => void;
  mode: string | null;
  link: string;
  onLinkChange: (value: string) => void;
}

export const WelcomeView = ({
  onStartCall,
  link,
  onLinkChange,
  ref,
}: React.ComponentProps<'div'> & WelcomeViewProps) => {
  return (
    <div ref={ref} className="relative h-full overflow-hidden">
      {/* Mesh Gradient Background */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-20 -left-20 h-[400px] w-[400px] rounded-full bg-[#F9E8A0] opacity-40 blur-[120px]" />
        <div className="absolute -top-10 -right-20 h-[350px] w-[350px] rounded-full bg-[#F5C6C6] opacity-40 blur-[120px]" />
        <div className="absolute -bottom-20 -left-10 h-[300px] w-[300px] rounded-full bg-[#B8E6C8] opacity-40 blur-[120px]" />
        <div className="absolute -right-10 bottom-10 h-[500px] w-[500px] rounded-full bg-[#B8D4F0] opacity-30 blur-[120px]" />
      </div>

      {/* Content Layer */}
      <div className="relative z-10 flex h-full flex-col px-6 py-6">
        {/* Header */}
        <div className="text-foreground font-sans text-lg font-bold">.Stephen</div>

        {/* Center Content */}
        <div className="flex flex-1 flex-col items-center justify-center gap-6">
          <p className="text-foreground max-w-[500px] text-center font-serif text-[28px] leading-[1.6]">
            Hello. I&rsquo;m Stephen. Paste something in. I&rsquo;ll give you a call and ask you
            questions to help you find the gaps in your understanding.
          </p>

          <input
            type="text"
            value={link}
            onChange={(e) => onLinkChange(e.target.value)}
            placeholder="Paste a Link Here"
            className="text-foreground w-full max-w-[400px] rounded-2xl border border-dashed border-neutral-300 bg-[#FDF9F3]/80 px-6 py-3 text-center font-mono text-sm placeholder:text-neutral-400 focus:ring-2 focus:ring-neutral-300 focus:outline-none"
          />

          <button
            onClick={onStartCall}
            disabled={!link.trim()}
            className="flex items-center gap-2 rounded-full px-8 py-3 font-mono text-sm text-white transition-all enabled:cursor-pointer enabled:bg-[#1a1025] enabled:hover:scale-[1.02] disabled:cursor-not-allowed disabled:bg-[#1a1025]/40"
          >
            Start Call
            <PhoneCall className="size-4" />
          </button>
        </div>

        {/* Footer Navigation */}
        <div className="flex items-center justify-between">
          <div className="text-foreground/60 flex gap-4 font-mono text-xs tracking-[0.2em] uppercase">
            <span>MY CALLS</span>
            <span>&middot;</span>
            <span>LIBRARY</span>
          </div>
          <div className="text-foreground/60 font-mono text-xs tracking-[0.2em] uppercase">
            SETTINGS
          </div>
        </div>
      </div>
    </div>
  );
};
