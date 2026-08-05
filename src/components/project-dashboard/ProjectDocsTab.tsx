import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { BookOpen, FileText, ChevronRight } from 'lucide-react';

export const ProjectDocsTab: React.FC = () => {
  const [selectedDoc, setSelectedDoc] = useState('Architecture Overview');

  const docs = [
    { title: 'Architecture Overview', category: 'Core' },
    { title: 'Passkey WebAuthn Integration', category: 'Security' },
    { title: 'eBPF Telemetry Pipeline', category: 'Infrastructure' },
    { title: 'Deployment Runbooks', category: 'DevOps' },
  ];

  return (
    <Card interactive={false} className="p-0 overflow-hidden text-xs font-sans">
      <div className="grid grid-cols-1 md:grid-cols-4 min-h-[420px]">
        {/* Sidebar */}
        <div className="md:col-span-1 border-r border-white/10 bg-void-900/90 p-4 space-y-3">
          <div className="flex items-center gap-2 font-mono text-xs font-bold text-white pb-2 border-b border-white/10">
            <BookOpen className="w-4 h-4 text-cyber-cyan" />
            <span>PROJECT DOCS</span>
          </div>

          <div className="space-y-1">
            {docs.map((doc) => (
              <button
                type="button"
                key={doc.title}
                onClick={() => setSelectedDoc(doc.title)}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left font-medium transition-all ${
                  selectedDoc === doc.title
                    ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/30 font-bold'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5" />
                  <span>{doc.title}</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="md:col-span-3 p-6 bg-void-950 space-y-4">
          <div className="border-b border-white/10 pb-3">
            <h2 className="text-xl font-bold font-mono text-white">{selectedDoc}</h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">Last updated 2 days ago by Alex Rivera</p>
          </div>

          <div className="text-slate-300 space-y-3 leading-relaxed text-sm">
            <p>
              This document specifies the core technical architecture for <strong>{selectedDoc}</strong> within DevMind OS.
            </p>
            <h3 className="text-base font-bold font-mono text-white pt-2">Key Specifications</h3>
            <ul className="list-disc pl-5 space-y-1 text-xs text-slate-400 font-mono">
              <li>Zero-trust token rotation with ED25519 signatures.</li>
              <li>eBPF kernel event tracking at 100k events/sec throughput.</li>
              <li>Distributed telemetry mesh synced across 4 AWS/GCP regions.</li>
            </ul>
          </div>
        </div>
      </div>
    </Card>
  );
};
