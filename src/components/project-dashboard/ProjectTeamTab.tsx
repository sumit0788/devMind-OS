import React from 'react';
import { mockTeamMembers } from '../../data/mockPhase2Data';
import { MemberCard } from '../orgs/MemberCard';

export const ProjectTeamTab: React.FC = () => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold font-mono text-white">Project Contributors & RBAC Roles</h3>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {mockTeamMembers.slice(0, 4).map((m) => (
          <MemberCard key={m.id} member={m} />
        ))}
      </div>
    </div>
  );
};
