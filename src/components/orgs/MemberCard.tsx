import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import type { TeamMember } from '../../types';
import { Mail, FolderGit2 } from 'lucide-react';

interface MemberCardProps {
  member: TeamMember;
  onRoleChange?: (memberId: string, role: 'Owner' | 'Admin' | 'Developer' | 'Viewer') => void;
}

export const MemberCard: React.FC<MemberCardProps> = ({ member, onRoleChange }) => {
  return (
    <Card interactive glowColor="indigo" className="p-5 flex flex-col justify-between space-y-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyber-cyan/30 to-purple-500/30 border border-cyber-cyan/40 flex items-center justify-center text-sm font-bold text-cyber-cyan shrink-0">
            {member.name ? member.name[0].toUpperCase() : 'M'}
          </div>
          <div>
            <h4 className="text-sm font-bold text-white font-mono leading-tight">{member.name}</h4>
            <div className="flex items-center gap-1 text-xs text-slate-400 font-sans mt-0.5">
              <Mail className="w-3 h-3" />
              <span>{member.email}</span>
            </div>
          </div>
        </div>

        <Badge variant={member.status === 'active' ? 'healthy' : 'warning'} size="sm">
          {member.status}
        </Badge>
      </div>

      <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono">
        <div className="flex items-center gap-1.5 text-slate-400">
          <FolderGit2 className="w-3.5 h-3.5 text-cyber-cyan" />
          <span>{member.projectsCount} Projects</span>
        </div>

        {/* Role Selector Dropdown */}
        <select
          value={member.role}
          onChange={(e) =>
            onRoleChange &&
            onRoleChange(member.id, e.target.value as 'Owner' | 'Admin' | 'Developer' | 'Viewer')
          }
          className="bg-void-900 border border-white/10 text-cyber-cyan text-xs font-mono font-bold rounded-lg px-2.5 py-1 outline-none focus:border-cyber-cyan cursor-pointer"
        >
          <option value="Owner">Owner</option>
          <option value="Admin">Admin</option>
          <option value="Developer">Developer</option>
          <option value="Viewer">Viewer</option>
        </select>
      </div>
    </Card>
  );
};
