import React, { useState } from 'react';
import { MemberCard } from '../components/orgs/MemberCard';
import { InviteMemberModal } from '../components/orgs/InviteMemberModal';
import { CreateOrgModal } from '../components/orgs/CreateOrgModal';
import { Button } from '../components/ui/Button';
import { mockTeamMembers, mockOrganizations } from '../data/mockPhase2Data';
import type { TeamMember } from '../types';
import { Users, UserPlus, Building2 } from 'lucide-react';

export const TeamPage: React.FC = () => {
  const [members, setMembers] = useState<TeamMember[]>(mockTeamMembers);
  const [orgs, setOrgs] = useState(mockOrganizations);
  const [activeOrg, setActiveOrg] = useState(mockOrganizations[0]);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isCreateOrgModalOpen, setIsCreateOrgModalOpen] = useState(false);

  const handleRoleChange = (memberId: string, role: 'Owner' | 'Admin' | 'Developer' | 'Viewer') => {
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role } : m))
    );
  };

  const handleInvite = (email: string, role: 'Owner' | 'Admin' | 'Developer' | 'Viewer') => {
    const newMember: TeamMember = {
      id: `mem_${Date.now()}`,
      name: email.split('@')[0],
      email,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      role,
      status: 'invited',
      projectsCount: 1,
      lastActive: 'Invited just now',
    };
    setMembers((prev) => [newMember, ...prev]);
  };

  const handleCreateOrg = (name: string) => {
    const newOrg = {
      id: `org_${Date.now()}`,
      name,
      slug: name.toLowerCase().replace(/\s+/g, '-'),
      logo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80',
      plan: 'Enterprise OS',
      membersCount: 1,
      owner: 'You',
    };
    setOrgs((prev) => [...prev, newOrg]);
    setActiveOrg(newOrg);
  };

  return (
    <div className="space-y-8 font-sans select-none pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/10 pb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold font-mono tracking-tight text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-cyber-cyan" />
            <span>Organization & Team Management</span>
          </h1>
          <p className="text-xs text-slate-400 font-mono mt-1">
            RBAC ROLES: OWNER • ADMIN • DEVELOPER • VIEWER
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsCreateOrgModalOpen(true)}
            leftIcon={<Building2 className="w-4 h-4" />}
          >
            New Org
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsInviteModalOpen(true)}
            leftIcon={<UserPlus className="w-4 h-4" />}
          >
            Invite Member
          </Button>
        </div>
      </div>

      {/* Org Selector Switcher Tabs */}
      <div className="flex items-center gap-3 overflow-x-auto pb-2 border-b border-white/10">
        {orgs.map((org) => (
          <button
            key={org.id}
            type="button"
            onClick={() => setActiveOrg(org)}
            className={`flex items-center gap-2.5 px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all border ${
              activeOrg.id === org.id
                ? 'bg-cyber-cyan/20 border-cyber-cyan text-white shadow-glow-cyan'
                : 'bg-void-900 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            <Building2 className="w-4 h-4 text-cyber-cyan" />
            <span>{org.name}</span>
            <span className="text-[10px] text-slate-500 font-normal">({org.membersCount} members)</span>
          </button>
        ))}
      </div>

      {/* Members Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {members.map((m) => (
          <MemberCard key={m.id} member={m} onRoleChange={handleRoleChange} />
        ))}
      </div>

      <InviteMemberModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        onInvite={handleInvite}
      />

      <CreateOrgModal
        isOpen={isCreateOrgModalOpen}
        onClose={() => setIsCreateOrgModalOpen(false)}
        onCreate={handleCreateOrg}
      />
    </div>
  );
};
