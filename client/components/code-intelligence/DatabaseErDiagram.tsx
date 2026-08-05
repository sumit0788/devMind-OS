import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { mockDbTables } from '../../data/mockPhase3Data';
import { Database, Key, Table, Hash } from 'lucide-react';

export const DatabaseErDiagram: React.FC = () => {
  const [selectedTableName, setSelectedTableName] = useState<string>('users');

  const selectedTable = mockDbTables.find((t) => t.name === selectedTableName) || mockDbTables[0];

  return (
    <div className="space-y-6 font-sans select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/10 pb-4 gap-3">
        <div>
          <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-cyber-cyan" />
            <span>Database ER Diagram & Relational Schema</span>
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            POSTGRESQL 16 • 4 TABLES • PK / FK CONSTRAINTS & INDEXES
          </p>
        </div>

        <Badge variant="healthy" size="md">
          PostgreSQL Synced
        </Badge>
      </div>

      {/* Interactive ER Diagram Map */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {mockDbTables.map((t) => {
          const isSelected = t.name === selectedTableName;
          return (
            <Card
              key={t.name}
              interactive
              onClick={() => setSelectedTableName(t.name)}
              className={`p-4 space-y-3 border transition-all ${
                isSelected ? 'bg-void-850 border-cyber-cyan shadow-glow-cyan scale-[1.02]' : 'border-white/10'
              }`}
            >
              <div className="flex items-center justify-between font-mono">
                <div className="flex items-center gap-2">
                  <Table className="w-4 h-4 text-cyber-cyan" />
                  <span className="font-bold text-white text-sm">{t.name}</span>
                </div>
                <span className="text-[10px] text-slate-400">{t.rowCount}</span>
              </div>

              <p className="text-xs text-slate-400 font-sans line-clamp-2">{t.description}</p>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span>{t.columns.length} columns</span>
                <span>{t.indexes.length} indexes</span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Selected Table Detailed Schema View */}
      <Card interactive={false} className="p-5 space-y-4 font-mono text-xs">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Table className="w-4 h-4 text-cyber-cyan" />
            <h4 className="text-base font-bold text-white">{selectedTable.name} Schema Table</h4>
          </div>
          <span className="text-slate-400 text-xs">{selectedTable.rowCount}</span>
        </div>

        {/* Columns Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-slate-400 text-[11px] uppercase">
                <th className="py-2.5 px-3">Column Name</th>
                <th className="py-2.5 px-3">Data Type</th>
                <th className="py-2.5 px-3">Key Constraints</th>
                <th className="py-2.5 px-3">Nullable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {selectedTable.columns.map((col) => (
                <tr key={col.name} className="hover:bg-white/5">
                  <td className="py-2.5 px-3 font-bold text-white flex items-center gap-2">
                    {col.isPk && (
                      <span title="Primary Key">
                        <Key className="w-3.5 h-3.5 text-cyber-amber" />
                      </span>
                    )}
                    {col.isFk && (
                      <span title="Foreign Key">
                        <Key className="w-3.5 h-3.5 text-cyber-indigo" />
                      </span>
                    )}
                    <span>{col.name}</span>
                  </td>
                  <td className="py-2.5 px-3 text-cyber-cyan">{col.type}</td>
                  <td className="py-2.5 px-3">
                    {col.isPk && <span className="px-2 py-0.5 rounded bg-cyber-amber/10 text-cyber-amber border border-cyber-amber/30 text-[10px]">PRIMARY KEY</span>}
                    {col.isFk && <span className="px-2 py-0.5 rounded bg-cyber-indigo/10 text-cyber-indigo border border-cyber-indigo/30 text-[10px]">FOREIGN KEY</span>}
                    {!col.isPk && !col.isFk && <span className="text-slate-500">-</span>}
                  </td>
                  <td className="py-2.5 px-3 text-slate-400">{col.nullable ? 'YES' : 'NO (NOT NULL)'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Table Indexes */}
        <div className="pt-3 border-t border-white/10 space-y-2">
          <div className="text-[11px] font-bold text-slate-400 uppercase flex items-center gap-1.5">
            <Hash className="w-3.5 h-3.5 text-cyber-cyan" />
            <span>Configured Indexes ({selectedTable.indexes.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {selectedTable.indexes.map((idx) => (
              <span key={idx} className="px-2.5 py-1 rounded-lg bg-void-900 border border-white/10 text-slate-300 text-[11px]">
                {idx}
              </span>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
};
