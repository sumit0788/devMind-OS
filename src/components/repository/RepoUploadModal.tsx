import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe, Lock, Search } from 'lucide-react';
import { API_BASE_URL, BACKEND_URL } from '../../config/apiConfig';
import { useAuth } from '../../context/AuthContext';
import { useRepositoryContext } from '../../context/RepositoryContext';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface GithubRepo {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  isPrivate: boolean;
  description?: string;
}

/** Reads owner and name from a link, a .git address or "owner/name". */
const parseGithubUrl = (input: string): { owner: string; repo: string } | null => {
  const match = /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/|git@github\.com:)?([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i.exec(input.trim());
  return match ? { owner: match[1], repo: match[2] } : null;
};

const INPUT = 'w-full rounded-lg border border-white/15 bg-void-950 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyber-cyan';

export const RepoUploadModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { selectRepository } = useRepositoryContext();
  const navigate = useNavigate();
  const [link, setLink] = useState('');
  const [search, setSearch] = useState('');
  const [repos, setRepos] = useState<GithubRepo[]>([]);
  const userId = user?.id;

  useEffect(() => {
    if (!isOpen || !userId) return;
    let cancelled = false;
    setRepos([]);
    fetch(`${API_BASE_URL}/github/repos`, { credentials: 'include' })
      .then((response) => response.json())
      .then((json) => !cancelled && Array.isArray(json.data) && setRepos(json.data))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, userId]);

  /** The overview shows the progress, and the result once it is there. */
  const scan = (owner: string, repo: string) => {
    onClose();
    setLink('');
    navigate('/app/overview');
    selectRepository(owner, repo);
  };

  const parsed = parseGithubUrl(link);
  const shown = repos.filter((repo) => repo.fullName.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Connect your project" maxWidth="lg">
      {!user ? (
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-slate-300">Sign in first, so your project is saved to your account and nobody else sees it.</p>
          <div className="flex flex-wrap gap-2.5">
            <a href={`${BACKEND_URL}/auth/github`} className="rounded-lg bg-cyber-cyan px-4 py-2.5 text-sm font-semibold text-void-950 outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white">
              Sign in with GitHub
            </a>
            <Link to="/login" onClick={onClose} className="rounded-lg border border-white/15 px-4 py-2.5 text-sm text-slate-200 outline-none hover:border-white/30 focus-visible:ring-2 focus-visible:ring-cyber-cyan">
              Other ways to sign in
            </Link>
          </div>
          <p className="text-xs text-slate-400">With GitHub you can also pick from your own repositories, including private ones.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (parsed) scan(parsed.owner, parsed.repo);
            }}
            className="space-y-2"
          >
            <label htmlFor="repository-link" className="block text-sm font-medium text-slate-200">
              GitHub link
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="repository-link"
                autoFocus
                value={link}
                onChange={(event) => setLink(event.target.value)}
                placeholder="https://github.com/owner/name"
                aria-describedby="repository-link-help"
                className={INPUT}
              />
              <Button type="submit" disabled={!parsed} className="shrink-0">
                Scan project
              </Button>
            </div>
            <p id="repository-link-help" className={`text-xs ${link.trim() && !parsed ? 'text-amber-300' : 'text-slate-400'}`}>
              {link.trim() && !parsed ? 'That is not a GitHub repository link. It should look like github.com/owner/name.' : 'The code is read, never run or changed.'}
            </p>
          </form>

          {repos.length > 0 ? (
            <div className="space-y-2">
              <label htmlFor="repository-search" className="block text-sm font-medium text-slate-200">
                Or pick one of yours
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-slate-500" aria-hidden="true" />
                <input id="repository-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your repositories" className={`${INPUT} pl-9`} />
              </div>
              <ul className="max-h-64 divide-y divide-white/5 overflow-y-auto rounded-lg border border-white/10">
                {shown.map((repo) => (
                  <li key={repo.id}>
                    <button
                      type="button"
                      onClick={() => scan(repo.owner, repo.name)}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left outline-none hover:bg-white/5 focus-visible:bg-white/10"
                    >
                      {repo.isPrivate ? <Lock className="h-4 w-4 shrink-0 text-slate-400" aria-label="Private" /> : <Globe className="h-4 w-4 shrink-0 text-slate-400" aria-label="Public" />}
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-slate-100">{repo.fullName}</span>
                        {repo.description && <span className="block truncate text-xs text-slate-400">{repo.description}</span>}
                      </span>
                    </button>
                  </li>
                ))}
                {shown.length === 0 && <li className="px-3 py-3 text-xs text-slate-400">No repository matches "{search}".</li>}
              </ul>
            </div>
          ) : (
            !user.githubConnected && <p className="text-xs leading-relaxed text-slate-400">Private repositories need your GitHub account. Sign in with GitHub to pick from a list of your own.</p>
          )}
        </div>
      )}
    </Modal>
  );
};
