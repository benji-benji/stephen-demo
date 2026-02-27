'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useDataChannel, useSessionContext, useSessionMessages } from '@livekit/components-react';
import type { AppConfig } from '@/app-config';
import {
  AgentControlBar,
  type AgentControlBarControls,
} from '@/components/agents-ui/agent-control-bar';
import { ChatTranscript } from '@/components/app/chat-transcript';
import { TileLayout } from '@/components/app/tile-layout';
import { cn } from '@/lib/shadcn/utils';
import { Shimmer } from '../ai-elements/shimmer';

const MotionBottom = motion.create('div');

const MotionMessage = motion.create(Shimmer);

const BOTTOM_VIEW_MOTION_PROPS = {
  variants: {
    visible: {
      opacity: 1,
      translateY: '0%',
    },
    hidden: {
      opacity: 0,
      translateY: '100%',
    },
  },
  initial: 'hidden',
  animate: 'visible',
  exit: 'hidden',
  transition: {
    duration: 0.3,
    delay: 0.5,
    ease: 'easeOut',
  },
};

const SHIMMER_MOTION_PROPS = {
  variants: {
    visible: {
      opacity: 1,
      transition: {
        ease: 'easeIn',
        duration: 0.5,
        delay: 0.8,
      },
    },
    hidden: {
      opacity: 0,
      transition: {
        ease: 'easeIn',
        duration: 0.5,
        delay: 0,
      },
    },
  },
  initial: 'hidden',
  animate: 'visible',
  exit: 'hidden',
};

interface FadeProps {
  top?: boolean;
  bottom?: boolean;
  className?: string;
}

export function Fade({ top = false, bottom = false, className }: FadeProps) {
  return (
    <div
      className={cn(
        'from-background pointer-events-none h-4 bg-linear-to-b to-transparent',
        top && 'bg-linear-to-b',
        bottom && 'bg-linear-to-t',
        className
      )}
    />
  );
}

interface Report {
  type: 'report';
  overallRating: string;
  topicScores: Array<{ topic: string; score: number; feedback: string }>;
  strengths: string[];
  areasForImprovement: string[];
}

function ScoreDots({ score }: { score: number }) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className={cn(
            'h-2 w-2 rounded-full',
            i < score ? 'bg-neutral-800 dark:bg-neutral-100' : 'bg-neutral-200 dark:bg-neutral-700'
          )}
        />
      ))}
    </div>
  );
}

function ReportCard({ report }: { report: Report }) {
  const ratingConfig: Record<string, { color: string; bg: string }> = {
    Excellent: { color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/40' },
    Good: { color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950/40' },
    Developing: { color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/40' },
    'Needs Work': { color: 'text-red-600 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-950/40' },
  };
  const rating = ratingConfig[report.overallRating] ?? { color: 'text-neutral-600', bg: 'bg-neutral-50' };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-4 pb-0 backdrop-blur-sm sm:items-center sm:pb-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950 sm:rounded-3xl">
        {/* Header */}
        <div className={cn('px-6 pt-6 pb-4 rounded-t-3xl', rating.bg)}>
          <p className="font-mono text-xs font-semibold tracking-widest text-neutral-500 dark:text-neutral-400 uppercase">Session Report</p>
          <p className={cn('mt-1 text-4xl font-bold tracking-tight', rating.color)}>
            {report.overallRating}
          </p>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-neutral-800/60 px-6 pb-6">
          {/* Topic Scores */}
          {report.topicScores.length > 0 && (
            <div className="py-4">
              <p className="mb-3 font-mono text-xs font-semibold tracking-widest text-neutral-400 dark:text-neutral-500 uppercase">Topics</p>
              <div className="space-y-3">
                {report.topicScores.map((ts, i) => (
                  <div key={i} className="rounded-xl bg-neutral-50 px-4 py-3 dark:bg-neutral-900">
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 leading-snug">{ts.topic}</span>
                      <div className="flex-shrink-0 flex items-center gap-2 pt-0.5">
                        <ScoreDots score={ts.score} />
                        <span className="font-mono text-xs font-bold text-neutral-500 dark:text-neutral-400">{ts.score}/5</span>
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{ts.feedback}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Strengths */}
          {report.strengths.length > 0 && (
            <div className="py-4">
              <p className="mb-3 font-mono text-xs font-semibold tracking-widest text-emerald-600 dark:text-emerald-400 uppercase">Strengths</p>
              <ul className="space-y-1.5">
                {report.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                    <span className="mt-0.5 text-emerald-500 flex-shrink-0">+</span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Areas for Improvement */}
          {report.areasForImprovement.length > 0 && (
            <div className="py-4">
              <p className="mb-3 font-mono text-xs font-semibold tracking-widest text-amber-600 dark:text-amber-400 uppercase">To improve</p>
              <ul className="space-y-1.5">
                {report.areasForImprovement.map((a, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                    <span className="mt-0.5 text-amber-500 flex-shrink-0">→</span>
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

interface SessionViewProps {
  appConfig: AppConfig;
}

export const SessionView = ({
  appConfig,
  ...props
}: React.ComponentProps<'section'> & SessionViewProps) => {
  const session = useSessionContext();
  const { messages } = useSessionMessages(session);
  const [chatOpen, setChatOpen] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const onReportMessage = useCallback(
    (msg: { payload: Uint8Array }) => {
      try {
        const decoded = new TextDecoder().decode(msg.payload);
        const data = JSON.parse(decoded);
        if (data.type === 'report') {
          setReport(data as Report);
        }
      } catch {
        // ignore non-JSON messages
      }
    },
    []
  );

  useDataChannel('report', onReportMessage);

  const controls: AgentControlBarControls = {
    leave: true,
    microphone: true,
    chat: appConfig.supportsChatInput,
    camera: appConfig.supportsVideoInput,
    screenShare: appConfig.supportsScreenShare,
  };

  useEffect(() => {
    const lastMessage = messages.at(-1);
    const lastMessageIsLocal = lastMessage?.from?.isLocal === true;

    if (scrollAreaRef.current && lastMessageIsLocal) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <section className="bg-background relative z-10 h-svh w-svw overflow-hidden" {...props}>
      <Fade top className="absolute inset-x-4 top-0 z-10 h-40" />
      {/* transcript */}
      <ChatTranscript
        hidden={!chatOpen}
        messages={messages}
        className="space-y-3 transition-opacity duration-300 ease-out"
      />
      {/* Tile layout */}
      <TileLayout chatOpen={chatOpen} />
      {/* Report overlay */}
      <AnimatePresence>{report && <ReportCard report={report} />}</AnimatePresence>
      {/* Bottom */}
      <MotionBottom
        {...BOTTOM_VIEW_MOTION_PROPS}
        className="fixed inset-x-3 bottom-0 z-50 md:inset-x-12"
      >
        {/* Pre-connect message */}
        {appConfig.isPreConnectBufferEnabled && (
          <AnimatePresence>
            {messages.length === 0 && (
              <MotionMessage
                key="pre-connect-message"
                duration={2}
                aria-hidden={messages.length > 0}
                {...SHIMMER_MOTION_PROPS}
                className="pointer-events-none mx-auto block w-full max-w-2xl pb-4 text-center text-sm font-semibold"
              >
                Agent is listening, ask it a question
              </MotionMessage>
            )}
          </AnimatePresence>
        )}
        <div className="bg-background relative mx-auto max-w-2xl pb-3 md:pb-12">
          <Fade bottom className="absolute inset-x-0 top-0 h-4 -translate-y-full" />
          <AgentControlBar
            variant="livekit"
            controls={controls}
            isChatOpen={chatOpen}
            isConnected={session.isConnected}
            onDisconnect={session.end}
            onIsChatOpenChange={setChatOpen}
          />
        </div>
      </MotionBottom>
    </section>
  );
};
