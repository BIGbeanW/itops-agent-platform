import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';

export interface ScopeServer {
  id: string;
  name: string;
  is_local?: boolean;
  group_ids?: string[];
}

export interface ScopeGroup {
  id: string;
  name: string;
  children?: ScopeGroup[];
}

interface ServerScopePickerProps {
  selectedId: string;
  onSelect: (id: string) => void;
  servers: ScopeServer[];
  groups: ScopeGroup[];
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

function collectIds(group: ScopeGroup): string[] {
  return [group.id, ...(group.children || []).flatMap(collectIds)];
}

function findGroup(groups: ScopeGroup[], id: string): ScopeGroup | undefined {
  for (const group of groups) {
    if (group.id === id) return group;
    const child = findGroup(group.children || [], id);
    if (child) return child;
  }
  return undefined;
}

function serversInGroup(groupId: string, servers: ScopeServer[]): ScopeServer[] {
  return servers.filter((server) => server.group_ids?.includes(groupId));
}

function groupServerCount(group: ScopeGroup, servers: ScopeServer[]): number {
  const ids = new Set(collectIds(group));
  return servers.filter((server) => server.group_ids?.some((id) => ids.has(id))).length;
}

function branchMatches(group: ScopeGroup, query: string, servers: ScopeServer[]): boolean {
  if (!query) return true;
  if (group.name.toLowerCase().includes(query)) return true;
  if (serversInGroup(group.id, servers).some((server) => server.name.toLowerCase().includes(query))) {
    return true;
  }
  return (group.children || []).some((child) => branchMatches(child, query, servers));
}

export default function ServerScopePicker({
  selectedId,
  onSelect,
  servers,
  groups,
  onOpenChange,
  className,
}: ServerScopePickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const rootRef = useRef<HTMLDivElement>(null);
  const seededRef = useRef(false);
  const local = servers.find((server) => server.is_local);
  const normalizedQuery = query.trim().toLowerCase();

  useEffect(() => {
    if (seededRef.current || groups.length === 0) return;
    seededRef.current = true;
    const ids: string[] = [];
    const walk = (nodes: ScopeGroup[]) => {
      nodes.forEach((node) => {
        ids.push(node.id);
        walk(node.children || []);
      });
    };
    walk(groups);
    setExpanded(new Set(ids));
  }, [groups]);

  useEffect(() => {
    onOpenChange?.(open);
  }, [onOpenChange, open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const ungrouped = useMemo(
    () => servers.filter((server) => !server.group_ids?.length),
    [servers],
  );

  const label = useMemo(() => {
    if (selectedId === '__all__') return '全部服务器';
    if (selectedId === 'auto' || (local && selectedId === local.id)) {
      return local ? `本机 · ${local.name}` : '本机';
    }
    if (selectedId.startsWith('group:')) {
      const group = findGroup(groups, selectedId.slice(6));
      if (!group) return '分组';
      return `${group.name}（${groupServerCount(group, servers)} 台）`;
    }
    const server = servers.find((item) => item.id === selectedId);
    if (!server) return '选择范围';
    const group = groups
      .flatMap(function walk(node: ScopeGroup): ScopeGroup[] {
        return [node, ...(node.children || []).flatMap(walk)];
      })
      .find((item) => server.group_ids?.includes(item.id));
    const name = server.is_local ? `${server.name} 本机` : server.name;
    return group ? `${group.name} / ${name}` : name;
  }, [groups, local, selectedId, servers]);

  const choose = (id: string) => {
    onSelect(id);
    setOpen(false);
    setQuery('');
  };

  const rowClass = (active: boolean) =>
    `flex w-full items-center gap-1 rounded-md px-2 py-1.5 text-left text-xs ${
      active ? 'bg-blue-500/20 text-blue-100' : 'text-slate-300 hover:bg-slate-800'
    }`;

  const renderGroup = (group: ScopeGroup, depth: number) => {
    if (!branchMatches(group, normalizedQuery, servers)) return null;
    const count = groupServerCount(group, servers);
    const isOpen = normalizedQuery ? true : expanded.has(group.id);
    const active = selectedId === `group:${group.id}`;
    const directServers = serversInGroup(group.id, servers).filter((server) => {
      if (!normalizedQuery) return true;
      if (group.name.toLowerCase().includes(normalizedQuery)) return true;
      return server.name.toLowerCase().includes(normalizedQuery);
    });

    return (
      <div key={group.id}>
        <div className="flex items-center" style={{ paddingLeft: depth * 12 }}>
          <button
            type="button"
            className="flex h-7 w-5 shrink-0 items-center justify-center text-slate-500"
            aria-label={isOpen ? '收起分组' : '展开分组'}
            onClick={() => {
              setExpanded((current) => {
                const next = new Set(current);
                if (next.has(group.id)) next.delete(group.id);
                else next.add(group.id);
                return next;
              });
            }}
          >
            {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            disabled={count === 0}
            className={`${rowClass(active)} ${count === 0 ? 'cursor-default opacity-50' : ''}`}
            onClick={() => {
              if (count > 0) choose(`group:${group.id}`);
            }}
          >
            <span className="truncate">{group.name}</span>
            <span className="ml-auto shrink-0 text-[10px] text-slate-500">{count} 台</span>
          </button>
        </div>
        {isOpen && (
          <div>
            {directServers.map((server) => (
              <button
                key={`${group.id}-${server.id}`}
                type="button"
                className={rowClass(selectedId === server.id || (selectedId === 'auto' && !!server.is_local))}
                style={{ paddingLeft: depth * 12 + 28 }}
                onClick={() => choose(server.id)}
              >
                <span className="truncate">{server.name}</span>
                {server.is_local && <span className="ml-1 shrink-0 text-[10px] text-sky-300">本机</span>}
              </button>
            ))}
            {(group.children || []).map((child) => renderGroup(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const visibleUngrouped = ungrouped.filter(
    (server) => !normalizedQuery || server.name.toLowerCase().includes(normalizedQuery),
  );

  return (
    <div ref={rootRef} className={className ?? `relative mb-4 ${open ? 'z-20' : ''}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        title={label}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/60 px-2.5 py-1.5 text-left text-xs text-slate-200 hover:border-blue-500/40"
      >
        <span className="truncate">{label}</span>
        <ChevronDown className="ml-auto h-3.5 w-3.5 shrink-0 text-slate-500" />
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-lg border border-slate-700 bg-slate-950 p-2 shadow-xl">
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索分组或服务器"
              className="w-full rounded-md border border-slate-700 bg-slate-900 py-1.5 pl-7 pr-2 text-xs text-slate-200 outline-none focus:border-blue-500/50"
            />
          </div>
          <button type="button" className={rowClass(selectedId === '__all__')} onClick={() => choose('__all__')}>
            全部服务器
          </button>
          {local && (
            <button
              type="button"
              className={rowClass(selectedId === 'auto' || selectedId === local.id)}
              onClick={() => choose('auto')}
            >
              <span className="truncate">本机 · {local.name}</span>
            </button>
          )}
          <div className="my-1 border-t border-slate-800" />
          {groups.map((group) => renderGroup(group, 0))}
          {visibleUngrouped.length > 0 && (
            <div className="mt-1">
              <div className="px-2 py-1 text-[10px] text-slate-500">未分组</div>
              {visibleUngrouped.map((server) => (
                <button
                  key={server.id}
                  type="button"
                  className={rowClass(selectedId === server.id)}
                  onClick={() => choose(server.id)}
                >
                  <span className="truncate">{server.name}</span>
                  {server.is_local && <span className="ml-1 text-[10px] text-sky-300">本机</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
